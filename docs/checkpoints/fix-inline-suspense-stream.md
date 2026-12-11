# Fix — inline `<Suspense>` never streams

**Status:** Implemented (1 + 2, the +89 B shape check). Approved under the standing goal set on 2026-12-11: "keep going until you finish our plan for benos merge whenever needed and after finishing do a final release". Rebased onto `main` at `fc3d7c1` (0.8.1). Worktree `benos-fix-suspense-stream`, branch `fix/inline-suspense-stream` from `origin/main` at `ae2802a` (0.7.3), no upstream.

## The bug

With `@benosjs/server` 0.7.3, a `<Suspense>` written inline in compiled JSX (`optimization: 'safe'` or `'none'`) whose content creates a resource with an `ssr` codec does not stream. The shell carries a plain `<!--b:0-->` fallback with no ID, no `<template>` patch or payload follows, and the browser loads the data itself. Hoisting the element into a const works around it in `safe` mode. Found by the Phase 9 streaming benchmark, whose Benos page (`benchmarks/js-framework-benchmark/stream/benos/app.jsx` on `bench/current-versions`) carries the hoisting workaround.

## The failing test

[`packages/server/tests/compiled-stream.test.ts`](../../packages/server/tests/compiled-stream.test.ts) compiles its sources with the real compiler (`transformJsx` from `packages/compiler/src`), evaluates them against the DOM runtime as the compiler's own tests do, and streams them through `renderToStream` with each load held until the shell is out. Each case runs in `none` and `safe` modes (12 tests):

- **Inline and hoisted boundary.** One mount and one load; the shell holds `<!--b:0:0--><p>loading</p><!--/b-->` and not the data; a `<template id="b:0:0">` patch with the content follows; the payload carries `["user","7",{"name":"Ada 7"}]`; `__benos_s.p("0","0")` runs it.
- **Two inline boundaries.** The second is bound while the first one's data is already pending. Both stream with their own IDs and data, and each mounts and loads once.
- **A mapped list after a boundary.** `{[1, 2].map((n) => <Item n={n} />)}` is bound while data is pending; each item is set up once.
- **No false late-write warning.** In development, a page with a boundary and a list, and a page with no data at all, log no "fast path" warning.

Against 0.7.3: 11 of 12 fail in development and 7 of 12 in production (the warning tests pass trivially in production, which never warns). The only passing case in development is the hoisted boundary in `safe` mode, as the benchmark found. Mount counts: a `none` page mounts the inline boundary 4 times; two boundaries mount 8 times in `none` and 4 in `safe`.

## Cause (confirmed)

The binding code is `bind` in [`packages/server/src/host.ts`](../../packages/server/src/host.ts) (the `x()` of the minified build). It reads the getter once, untracked, applies the value, and only then decides whether the binding needs a render effect: `settled = !needsEffect()`, true when the request has no pending resource. The effect's first run, at the next flush, reads the getter again and re-applies unless `Object.is(value, initial)`.

1. **Confirmed.** Applying the binding that holds the `<Suspense>` mounts the boundary, whose content starts the resource. The pending count is then above zero, so the binding is not settled, even though its getter read nothing pending.
2. **Confirmed, and wider than the analysis said.** The effect's first run reads the getter again. Inline JSX returns a new descriptor on every call, `Object.is` fails, and `updateSlot` disposes the boundary and mounts it a second time: its setup runs twice and the data is loaded twice. This applies to **every binding created while anything is pending**, not only the one holding the boundary: the second boundary in the test, a mapped list, and in `none` mode every static child template (`none` emits `scope.child(n, () => instantiate(…))` for plain elements too). That is why `none` fails even when hoisted: the `<section>` around `{boundary}` is itself a remounted binding.
3. **Confirmed.** The stage target is the boundary's parent container, so the disposed first mount's pair comes first in that target's records. `findStreamed` takes the first `index === 0` record, sees it disposed, skips the target, and nothing streams.
4. **New: false warnings in development.** Development gives every settled binding an effect to detect a late write, and the same `Object.is` check fires on any new descriptor. Every compiled page with a component child or a mapped list logs the "re-evaluated after a signal it read was written during setup" warning, with or without data. A small page logged 4 warnings in `none` mode and 2 in `safe`. Production HTML is unaffected, because development refuses the value and keeps the first one.

The existing stream tests build with uncompiled `jsx()` children that are not getters, and the dashboard's streamed boundary reads a query created outside the boundary, so neither path re-mounted.

## Ruled out

- **Fix `findStreamed` alone** (pair the live records). The boundary would stream, but its setup and its load still run twice on the server, and nothing else changes for lists, later boundaries, or the warnings.
- **Back the binding with a `computed`**, so the first run gets the cached value unless something it read changed. Tried: reading a resource calls `onCleanup`, which throws inside a computed evaluation, so getters on the pending path cannot run inside one.
- **Run the binding's effect first, as the client does** (defer the first apply to the effect, or add a core seam that runs a render effect synchronously). Suspense content is mounted under a gated owner, and gated effects wait for the gate to open. The content's bindings would not mount or read before the data settles, so the boundary could not tell it is pending. It would also need a core change.
- **Only move `settled` before `apply`.** Tried: fixes one boundary (and saves 9 B), but a second boundary, and anything else bound while data is pending, still mounts twice (5 mounts instead of 2 in `none`, 3 instead of 2 in `safe`).

## The fix (proposed)

Server only, in `bind` (`packages/server/src/host.ts`). No change to core, DOM, async, the compiler, or any public API.

1. **Decide `settled` from what the getter read, before applying its value.** Move `const settled = !needsEffect()` between `untrack(get)` and `apply(initial)`. This is the rule streaming plan S1 decision 5 states: a binding takes the effect path only if it read pending data. A binding whose value merely starts a resource could not have read that resource, because the resource did not exist yet. Production creates fewer effects as a result.
2. **On the effect's first run, a new element with the same shape is the same value.** Replace `Object.is(value, initial)` in the first-run check with `same(value, initial)`. `same` is true for `Object.is`, for two descriptors of the same `kind` with the same tag, component, template plan, or direct-template definition, and for arrays of the same length whose items are `same`. Inline JSX gives a descriptor of the same shape on every call. Its dynamic parts are getters with bindings of their own, so remounting would only repeat the setup. Later runs, which happen only when something the getter read was written, are unchanged.

The prototype of 1 + 2 passed all 12 new tests in both builds, and the whole suite: `pnpm test`, 57 files, 601 tests. It was then reverted.

### What changes in behaviour

- A `<Suspense>` written inline streams, and each boundary, list, and component on the server mounts and loads once.
- Development stops warning about inline elements. It still warns, as before, for a late write that changes a primitive (text, an attribute) or switches the element (`cond() ? <A /> : <B />`).
- **Trade-off.** At the first run only, a late write that changes only a non-getter prop of the same element is no longer applied on the pending path, and no longer warned about in development. An example is uncompiled `jsx(Card, { n: count() })` with `count` written later in setup. Production already keeps the first value for that write on the settled path, so both paths now agree. Compiled JSX turns dynamic props into getters, which have their own bindings and their own late-write check.

### Byte cost

Server cap 8,448 B gzip; 0.7.3 is at 7,696 B (`pnpm size`, measured in this worktree).

| Variant                                                       | Server |   Δ |
| ------------------------------------------------------------- | -----: | --: |
| 0.7.3                                                         |  7,696 |   — |
| 1 only (`settled` before `apply`): does not fix the bug       |  7,687 |  −9 |
| **1 + 2, as proposed**                                        |  7,787 | +91 |
| 1 + 2 without the array clause (a mapped list still remounts) |  7,757 | +61 |
| 1 + "the first run keeps any object" (no shape check)         |  7,701 |  +5 |

The +5 B variant also fixes every test. It never applies or warns about a late write that switches one element for another (`cond() ? <A /> : <B />`), so development loses that warning entirely. I recommend the shape check (+91 B, leaving 661 B of headroom) and list the +5 B variant in case Phase 10's byte budget matters more than that warning.

### Not proposed

`findStreamed` could pair the live stage records instead of the first ones, so a boundary still streams after a genuine remount before the shell. After this fix, that remount needs a late write that switches the element on the pending path. That is a bug the development warning reports, so I left it out. It is a few bytes if you want it.

## After approval

1. Implement 1 + 2 in `bind`, with a comment, and keep the test file.
2. Run `pnpm test`, `pnpm lint`, `pnpm size`, the dashboard build and `build:ssr`, then `pnpm test:browser` (the SSR and streaming suites).
3. Add the CHANGELOG entry below, under a new `## [Unreleased]` section.
4. Update this checkpoint with the results and your words, then stop. No commit, push, or pull request without your approval.

Draft entry:

> ### Fixed
>
> - Stream a `<Suspense>` written inline in compiled JSX. The server mounted a binding a second time when its value was a new element and any data was pending, so an inline boundary mounted twice, loaded its data twice, and went out without its patch; the browser then loaded the data again. Lists and components bound while data was pending were also set up twice. A binding now becomes reactive only when its own read finds data pending, and a new element of the same shape no longer replaces the one already mounted. Development also stops logging a false "late write" warning for every component child and mapped list in compiled pages.

## Notes for other tracks

- **Phase 9** (`benos-measure`): once this ships, the benchmark page can inline its boundary and drop the workaround comment.
- **Phase 10** (`benos-server-speed`): its note `server-double-mount` (SR-10a) found the same cause and proposed change 1. This fix touches the same `bind`, so Phase 10 should rebase on it.

## Results (2026-12-11, on 0.8.1)

- `pnpm test`: 63 files, 751 tests passed, including the 12 in `compiled-stream.test.ts`.
- `pnpm lint`: clean. `pnpm size`: `@benosjs/server` 7,785 / 8,448 B (+89 B).
- Gallery, dashboard `build` and `build:ssr`: built.
- `playwright test`, Chromium, Firefox and WebKit: 534 passed.

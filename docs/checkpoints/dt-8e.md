# DT-8e — Module panels

**Status:** built under the user's authorization of 2026-12-11 to finish the plan without further stops: "keep going until you finish our plan for benos merge whenever needed and after finishing do a final release". No separate review of [DT-8d](./dt-8d.md) took place. Nothing is pushed yet.

## Delivered

- **The module contract** in the hook (`packages/devtools/src/hook.ts`): `hook.module(adapter)` returns `{ instance(object), changed() }`; the adapter's `describe(instance)` returns a tree of nodes (`title`, `badge`, `key`, `fields`, `children`, `actions`) with raw values, and an optional `act(instance, key, action)` runs explicit actions. The hook keeps instances weakly, per module.
- **Agent requests**: `module.list`, `module.snapshot {name}`, `module.watch {names}` (which modules emit `module.changed` after a flush or a `changed()`), and the explicit `module.action {name, instance, key, action}`. A field holding a Benos accessor goes to the panel as the node's cached value, never evaluated, with a link to the node.
- **Adapters**, all development-only, each added as a build-time `devtoolsBuild` constant, the registration, and standalone `if (devtoolsBuild && devtools)` statements:
  - **Router**: navigation state as the badge, location and path, the committed match chain (pattern, params, search, loader status, data or error, lazy component state), the pending navigation's routes while loading, blockers, and the history object with the router's committed position.
  - **Query**: per cache (the default cache too), entries grouped by query definition, each with status, fetching, stale, age, failure count, holders, garbage-collection timer, in flight, data, error, and optimistic layers; mutations with their state. **Refetch** and **Invalidate** are explicit actions using the cache's own operations.
  - **Forms**: each `formModel` with a state badge, values (a link to the values computed), dirty, remote changed, submitting, validating, issues, and error; per field its value, dirty, and issues. The adapter computes these from the form's internal signals through the core adapter's cached values, so describing runs no validator, `from`, or save.
  - **Async**: one registry holding resources, Suspense boundaries, and transitions weakly; resources with state and value or error, boundaries with their pending count and whether the fallback or the content shows, pending transitions. Boundary and transition changes call `changed()`.
  - **Server** (`@benosjs/dom/hydrate`): a record per `hydrate()` root with start, end, duration, snapshot keys consumed, and warnings (mismatches, missing or wrong-version root markers, leftover server nodes); each boundary streamed or inline, when its patch arrived, and when it hydrated. Every change calls `changed()`.
- **The panel**: tabs **Router**, **Query**, **Forms**, **Async**, and **Server**, one component for all five. Each shows the module's instances as trees (instances and their first level open), re-pulls after flushes and changes while shown, says plainly when the page has nothing for the module, and sends an action only on its button. Every answer is shape-checked; a node link opens the Inspector.

## Production bytes: unchanged

`pnpm build`, then `node scripts/check-production-unchanged.mjs 0510817`: **all 25 runtime production bundles are byte-identical**, including async, query, forms, router, and `dom/hydrate`. `pnpm size` is unchanged (async 2,084, query 3,744, forms 2,888, router 6,899, hydrate 3,962). Each adapter was also checked on its own while it was written, by building that package's production bundle before and after with the repository's build settings.

**Development bundle growth** (unminified, then gzip), the only bytes these adapters add:

| Bundle      | Before (`0510817`) |  After | Growth | gzip before → after |
| ----------- | -----------------: | -----: | -----: | ------------------- |
| async       |             10,205 | 15,099 | +4,894 | 2,874 → 4,112       |
| query       |             16,830 | 22,101 | +5,271 | 5,486 → 7,030       |
| forms       |             13,126 | 16,259 | +3,133 | 4,595 → 5,629       |
| router      |             33,299 | 37,091 | +3,792 | 9,228 → 10,257      |
| dom/hydrate |             20,896 | 26,012 | +5,116 | 6,152 → 7,435       |

## Tests

- **Agent and adapters** (27 new, Vitest with happy-dom, one file per module under `packages/devtools/tests/module-*.test.ts`):
  - Router (5): listed; the committed chain with patterns and params; loading while a loader is pending, then idle; blockers and a blocked navigation; describing calls no loader and starts no navigation.
  - Query (6): listed per cache; pending and in flight, then success with data; stale after invalidate with its garbage-collection timer; an error with its failure count; optimistic layers and a mutation's state; **Refetch** calls the fetcher once more, **Invalidate** works, an unknown key throws, and snapshots fetch nothing.
  - Forms (6): listed; values and a clean state; an edited field dirty with its value; validation issues on the field and the form; submitting while the save runs; snapshots run no validator.
  - Async (5): one registry; a pending resource under a boundary with its pending count and fallback, then ready content; a pending transition until it settles; disposed resources and boundaries dropped; `module.changed` reaches a watching panel.
  - Server (5): a hydrated page with start, end, and duration; an inline boundary and the snapshot keys consumed; a streamed boundary waiting, then its patch arriving and hydrating; a mismatch warning; `module.changed` reaches a watching panel.
- **Panel** (5, `packages/devtools-extension/tests/modules.test.tsx`): a module's tree with values and badges, an action only on click followed by a re-pull, re-pulls only for its own module, the empty message and the watch released on leaving, and malformed data dropped.
- **Extension, end to end in Chromium** (2 new in `tests/browser/devtools-extension.spec.ts`): on the dashboard's dev server, the Router panel shows `/projects/signals` and its params, the Query panel the project's entry, the Forms panel the project form with its fields, the Async panel its boundaries, and a navigation in the app updates the open Router panel; on the hydration fixture, the Server panel shows the hydrated root.

**A bug the end-to-end test found**: switching between module tabs, the next tab's view mounted before the previous one was cleaned up, so the previous view's "stop watching" arrived last and the open panel stopped updating. The newest view now owns the watch.

## Checks run

- `pnpm build`; the production-bytes proof (25 bundles identical to `0510817`); `pnpm size` unchanged.
- `pnpm test`: **1,112 tests in 95 files pass** (before the end-to-end fix above, which changed only the panel).
- ESLint, Prettier, the extension's typecheck, and `tsc` for each touched package.
- The devtools browser specs: **27 passed** (18 skipped are the extension tests in Firefox and WebKit).

The full set runs again on the final branch at [DT-8f](./dt-8f.md).

## Deviations and limits

- **Forms**: `formModel`'s returned object literal is now assigned to a `const` before it is returned, so it can be reported. That is the one statement in the five packages that is not purely added; production output is still byte-identical.
- **Server, snapshot keys**: the hydrate entry only fills the snapshot maps; async and query read them in their own packages. In development, with the hook present, those two map instances get a `delete` wrapper that counts each deletion as a read, since every consumer deletes the key it reads. A consumer that reads without deleting would not be counted.
- **Router**: history entries are not listed (calling a user-supplied history's methods would run user code, and telling `memoryHistory` apart would need a change in `history.ts`); blockers have no names, so they are numbered; for a failed load the router keeps the boundary's index, not the failing route, so the boundary match shows the error. A single loader settling (no signal write) shows at the next commit or write.
- **Query**: one-shot `mutation.run(input, cache)` calls have no state object and are not listed (their optimistic layers are); "holders" counts every hold on an entry (observers, route loaders, optimistic layers); a scheduled retry shows as in flight with its failure count.
- **Async**: a resource's owner is not shown (core exposes no current-owner read to other packages; the linked state signal's node shows its creating owner in the Inspector); a refetch shows as `pending`, not `refreshing`; failures use async's own word, `failed`.
- **Server**: a streamed boundary whose patch never arrives (client-rendered at stream end) stays `waiting`; an inline boundary's hydration time is the end of the hydration that claimed it. The dashboard's server-rendered build is a production build, so the Server panel's end-to-end test uses the development hydration fixture instead.
- **Inside real DevTools** (as before): the tabs are tested as the extension's panel page, not inside DevTools.

## Next

DT-8f: validation on the dashboard, documentation, CHANGELOG, the store packages, and the pull request.

# SR-10a — Baseline and attribution

**Status:** SR-0 was approved on 2026-11-30. The user's words: "Approve, start SR-10a". This step measures and attributes; it adds no optimization code and changes no package source. Nothing is committed or pushed; the branch is `perf/server-render` in `benos-server-speed`, on `ae2802a` (0.7.3). Stopped for approval.

## Summary

- **Baseline (quiet machine, protocol).** `renderToString` of the `bench:ssr` page is **3.96 ms at 1,000 rows (25.5× the hand-lowered Solid 1.9 page)** and **24.9 ms at 5,000 rows (30.4×)**. The earlier 17–23× and 25–30× came from a busy machine; Solid's side gained more from the quiet run than Benos did.
- **The node tree is the gap.** The same page lowered by hand to strings, with today's v1 markers and today's escaping, renders in 0.295 ms at 1,000 rows (1.90× Solid) and 1.68 ms at 5,000 (2.05×). Everything between that and Benos, **92–93% of Benos's time**, is the request-local node tree, its slots, owners, cleanups, and the garbage they leave.
- **Escaping is the next largest cost, and markers barely cost time.** In the string page, switching to Solid's escaping strategy (numbers pass through, `indexOf` before any replace) cuts 54–55% of the time and lands at **0.83× Solid** at both sizes. Dropping the v2 candidate markers cuts only 5% (1k) and 10% (5k).
- **HTML size is all markers, confirmed by counting.** At 1,000 rows Benos writes 85,085 B of markers (68,085 B slot pairs, 17,000 B item pairs, 31 B root) and 81,731 B of content, against Solid's 81,737 B. With the v2 candidate markers the page is 81,830 B, **1.001× Solid**.
- **Garbage collection is back in the profile:** 26.5% (1k) and 39.6% (5k) of a sustained render loop. Benos allocates 11.5–11.7 KB per row per render, **21× Solid's table body** (551–571 B).
- **A request holds 99 heap objects and 6.1 KB per row** while its tree is mounted (5,000-row diff), including 7 closures and 12 closure contexts.
- **Two findings outside the plan:** teardown unlinks every node of a tree that is already serialized (up to 14% of the 1k profile), and a pre-existing double-mount bug that stops inline Suspense from streaming (already being fixed on its own branch; see _Bug found_).
- **No regression baselines:** streaming first byte 104.8 ms, settled 702.2 ms (unchanged from 104 ms). Hydration: see _Hydration claim_.

## Method and environment

- 2026-11-30, Node v26.10.0 on an Apple M2, production builds of 0.7.3 (`ae2802a`), `solid-js` 1.9.15 (all recorded in the result files).
- The protocol from the brief, section 1: the run started only after a background watch saw a one-minute load average below 3 for two minutes, with no process above half a core, no headless browser, and ports 4173–4175 free. Load during the timing runs: 1.12 → 1.25 (1k) and 1.25 → 1.37 (5k). The user's own idle Chrome was open; it used no measurable CPU.
- Timing: two warmup rounds, then seven rounds; each round runs every variant once in an order rotated by round, calls `gc()` before each variant (`node --expose-gc`), and records the mean of a calibrated batch (about 200 ms per variant, at least 3 renders). Reported as median [min–max] of the seven round means.
- Profiles run on unminified production builds of the same sources (`benchmarks/ssr-profile.mjs`), so function names and lines are readable. Categories map server functions to the brief's buckets; anonymous functions map to their enclosing top-level function.

## Harness changes (uncommitted)

| File                                          | Change                                                                                                                                                                                                                                                                                                                                                                             | Keep?                           |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `benchmarks/ssr.mjs`                          | The protocol (warmups, rounds, rotation, `gc()`), a row-count argument, `--variants`, `--out` JSON with the environment (git commit, versions, load before and after), HTML bytes by category, and assertions: every variant renders the right number of rows, `bound-v1` is byte-identical to Benos, and the two v2 pages are identical. The Benos and Solid pages are unchanged. | yes                             |
| `benchmarks/ssr-bounds.mjs`                   | The two bounding experiments (and the escaping variant), lowered by hand.                                                                                                                                                                                                                                                                                                          | **no: throwaway, never merged** |
| `benchmarks/ssr-profile.mjs`                  | CPU (inspector profiler, 50 µs), allocation (sampling heap profiler, 256 B, collected objects included), and retained objects (heap-snapshot diff, 1/5 rows against full, taken while a request awaits a held resource).                                                                                                                                                           | yes, for SR-10b to SR-10e       |
| `package.json`                                | `bench:ssr` runs with `--expose-gc`.                                                                                                                                                                                                                                                                                                                                               | yes                             |
| `benchmarks/results/sr-10a-*-2026-11-30.json` | The raw results quoted below (ssr, cpu, alloc, retained; 1k and 5k).                                                                                                                                                                                                                                                                                                               | yes                             |

## Baseline

`node --expose-gc benchmarks/ssr.mjs 1000|5000`, quiet machine. Ratios are against the hand-lowered Solid page in the same rounds.

| Variant                                                   | 1,000 rows             | × Solid | 5,000 rows                | × Solid |
| --------------------------------------------------------- | ---------------------- | ------- | ------------------------- | ------- |
| Benos `renderToString` (0.7.3, compiled `safe`)           | 3.955 ms [3.795–4.234] | 25.48   | 24.899 ms [23.278–26.927] | 30.43   |
| Solid 1.9, hand-lowered `ssr()` page (no hydration keys)  | 0.155 ms [0.155–0.158] | 1.00    | 0.818 ms [0.817–0.839]    | 1.00    |
| Bound v1: strings, v1 markers, today's escaping           | 0.295 ms [0.291–0.308] | 1.90    | 1.676 ms [1.656–1.693]    | 2.05    |
| Bound v2: strings, v2 candidate markers, today's escaping | 0.279 ms [0.276–0.300] | 1.80    | 1.503 ms [1.481–1.533]    | 1.84    |
| Bound v2-fast: as v2, with Solid's escaping strategy      | 0.128 ms [0.128–0.135] | 0.83    | 0.680 ms [0.673–0.735]    | 0.83    |

Earlier numbers for comparison: 4.6–8.6 ms against 0.27–0.37 ms (17–23×) at 1k and 35.7–42.2 against 1.25–1.51 ms (25–30×) at 5k (st-s2.md, busy machine, one warmup, no interleaving). The quiet run makes both sides faster; Solid's page gains more, so the ratio rises.

**What the bounds show.** The bound pages run the same reactive setup as the compiled component (signals and a sorted `computed` under a root, disposed after render) and write the same bytes as Benos (v1) or the v2 candidate. They have no node tree, slots, item owners, ordinals, or cleanups.

| Step                                     | 1,000 rows                 | 5,000 rows                 |
| ---------------------------------------- | -------------------------- | -------------------------- |
| Benos → bound v1 (the tree and its host) | −3.66 ms, 92.5% of Benos   | −23.22 ms, 93.3% of Benos  |
| Bound v1 → v2 (markers, as strings)      | −0.016 ms, 5% of bound v1  | −0.173 ms, 10% of bound v1 |
| Bound v2 → v2-fast (escaping strategy)   | −0.151 ms, 54% of bound v2 | −0.823 ms, 55% of bound v2 |

Limits of the bounds: this page calls no `createUniqueId`, so the bound pages need no id paths. A real server emitter still has to compute the same ordinal paths for pages that do (the brief's "lighter frame"), and must handle pending data, errors, and interop. The bounds are a floor, not a design. Why the string page with Solid's escaping beats Solid's own `ssr()` page was not investigated.

## CPU by category

`ssr-profile.mjs cpu`, sustained renders for 4 s, quiet machine. Milliseconds per render include profiler overhead (1k: 4.17 ms in the profile against 3.96 ms in the baseline).

| Category                                               | 1,000 rows: ms / share | 5,000 rows: ms / share |
| ------------------------------------------------------ | ---------------------- | ---------------------- |
| Garbage collection                                     | 1.107 / 26.5%          | 11.000 / 39.6%         |
| Serialization and escaping (`serialize`, `escapeText`) | 0.880 / 21.1%          | 4.883 / 17.6%          |
| Skeleton replay and node allocation (incl. `remove`)   | 0.721 / 17.3%          | 3.795 / 13.7%          |
| Direct templates (per-binding setup)                   | 0.430 / 10.3%          | 2.393 / 8.6%           |
| Core (owners, ordinals, cleanup collection)            | 0.360 / 8.6%           | 1.280 / 4.6%           |
| `For` items and item owners                            | 0.284 / 6.8%           | 2.422 / 8.7%           |
| Slots (`updateSlot`, ranges)                           | 0.166 / 4.0%           | 0.912 / 3.3%           |
| App code (the component, sort and filter)              | 0.112 / 2.7%           | 0.603 / 2.2%           |
| Binding evaluation (`bind`)                            | 0.093 / 2.2%           | 0.454 / 1.6%           |
| Request root and settle rounds                         | 0.008 / 0.2%           | 0.013 / 0.0%           |

Top functions at 1k (self time): `serializeChildren` 9.5%, `remove` 8.0%, `escapeText` 6.0%, the child-binding callback in `mountDirectTemplate` 4.2%, `insert` 4.2%, `serialize` 4.1%, `collectDisposal` 4.0%, the `For` bind callback 3.8%, `buildSkeleton` 3.0%. `escapeText` is 6.0% at both sizes.

**Marker nodes** are not a separate bucket: they are ordinary `SComment` nodes, so their cost sits inside skeleton, templates, slots, and serialization. The bounds above measure them directly instead.

**Teardown.** `renderToString` disposes the request root after serializing. `setTearingDown(true)` exists so that disposal skips unlinking nodes, but only `disposeMounted` (host.ts:305) checks it. The `For` `clear` (host.ts:921–928), the template child cleanup (host.ts:604–610), and the stage cleanup (host.ts:774–778) still call `remove` on every node of a tree that is about to be dropped. `remove`, `collectDisposal`, that template cleanup, and `clear` together are 13.6% of the 1k profile and about 9% at 5k. Part of `remove` is mount-side (`insert` re-parents, and each child anchor is swapped for a pair once), so this is an upper bound.

**Garbage collection.** The brief recorded GC as "absent after S2" (st-s2.md). Under sustained rendering it is 26.5% and 39.6%, which matches the allocation rate below. The baseline medians include it, since each variant's batch pays for its own garbage.

## Allocations

`ssr-profile.mjs alloc`, sampled at 256 B with collected objects included. The Solid figure is its table body alone (the rows), which is the comparable part.

|                           | 1,000 rows | 5,000 rows |
| ------------------------- | ---------- | ---------- |
| Benos, per row per render | 11,715 B   | 11,459 B   |
| Solid table body, per row | 571 B      | 551 B      |
| Ratio                     | 20.5×      | 20.8×      |

Benos by category at 5k: direct templates 30.6%, serialization 22.5%, slots 20.7%, skeleton 11.3%, `For` 9.5%, core 1.9%. By function: the child-binding callback in `mountDirectTemplate` (host.ts, `bindings.forEach`) 26.1%: per dynamic child it creates two comments, a `Slot`, a range and its array, an `onCleanup` closure, and three closures passed to `bind`. Then `serialize` 22.5% (intermediate strings), `updateSlot` 16.7% (a text node and its range per child), `buildSkeleton` 10.9%, the `For` item loop 5.7%, and the `For` `flatMap` of every node on the page 2.0%.

## Retained objects per row

`ssr-profile.mjs retained`: heap snapshots taken while `renderToString` awaits a held resource (the tree is mounted, not yet serialized), diffing 1,000 against 5,000 rows. The 1k run (200 against 1,000) gives 122.6 objects and 7,156 B; the 5k diff is the steadier figure and is the one quoted. Both include the page's one data object per row.

| Type                                         | Count per row | Bytes per row |
| -------------------------------------------- | ------------- | ------------- |
| Plain objects (nodes, slots, owners, ranges) | 50.9          | 3,197         |
| Arrays (12) and their element stores (12)    | 24            | 1,613         |
| Closure contexts                             | 12            | 656           |
| Closures                                     | 7             | 392           |
| Strings                                      | 4.95          | 187           |
| **Total**                                    | **99**        | **6,072**     |

Phase 9 (CV-9b) measured 82 objects per row for Benos in the browser, against 27–47 for the other frameworks.

## HTML bytes

Counted in the output by `ssr.mjs` (`bytesByCategory`).

| Rows  | Benos total | Slot markers | Item markers | Root marker | Content | Solid total | Bound v2 total |
| ----- | ----------- | ------------ | ------------ | ----------- | ------- | ----------- | -------------- |
| 1,000 | 166,847     | 68,085       | 17,000       | 31          | 81,731  | 81,737      | 81,830         |
| 5,000 | 836,428     | 340,085      | 85,000       | 31          | 411,312 | 411,318     | 411,411        |

Per row: four dynamic texts at 17 B (`<!--b-->` and `<!--/b-->`) plus one item pair at 17 B, **85 B**, as the brief computed. The remaining 85 B of slot markers per page are the two double control pairs around the `Show` and the `For`. There is no payload on this page. The 6 B content difference with Solid is the `Show` semantics below.

**`Show` semantics.** Benos's `Show` treats `''` and `0` as present (components.md:74, listed as hard to reverse), so with an empty filter the bench page renders the children branch ("1000 rows match"). Solid renders its fallback ("Showing all 1000 rows"), 6 B longer. Both pages are kept as they are; the bound pages follow Benos.

## Streaming (no-regression baseline)

`pnpm bench:stream`, dashboard `/projects/signals` (600 ms activity query), medians of 7:

| Measure                          | 2026-11-30       | Earlier               |
| -------------------------------- | ---------------- | --------------------- |
| First byte (shell), handler      | 104.8 ms         | 104 ms (ssr-findings) |
| Settled (end notice), handler    | 702.2 ms         | —                     |
| `renderToString` whole page      | 698.6 ms         | —                     |
| `renderToStream` shell / settled | 100.6 / 698.9 ms | —                     |

## Hydration claim (no-regression baseline)

`playwright test tests/browser/hydrate.spec.ts tests/browser/dashboard-ssr.spec.ts --workers=1`, three browsers, medians of 5 as the specs log them; all 24 tests passed. Firefox and WebKit report whole milliseconds (coarse timers), so their single-millisecond differences are noise.

| Page                                  | Chromium         | Firefox          | WebKit           | Earlier (hydrate / client)                                    |
| ------------------------------------- | ---------------- | ---------------- | ---------------- | ------------------------------------------------------------- |
| Streamed detail page: hydrate, client | 1.4 ms, 0.8 ms   | 2.0 ms, 2.0 ms   | 4.0 ms, 2.0 ms   | 1.8 / 5.0 / 5.0 ms hydrate (2026-10-31)                       |
| 1,000-row table: hydrate, client      | 13.5 ms, 11.1 ms | 22.0 ms, 21.0 ms | 13.0 ms, 14.0 ms | 14.7 / 22.0 / 16.0 against 14.3 / 21.0 / 21.0 ms (2026-10-28) |

These are the baselines that SR-10c (protocol v2 and its hydrate reader) must not regress.

## Hypotheses (brief, section 5)

| Hypothesis                                                            | Verdict                                               | Evidence                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The node tree is most of the remaining time.                          | **Supported, and larger than stated.**                | Removing the tree and its host, with markers and escaping unchanged, removes 92.5% (1k) and 93.3% (5k) of the time. The tree also produces most of the garbage behind the 26–40% GC share.                                                         |
| Owners and ordinals are about a tenth.                                | **Partly: less than a tenth.**                        | Core is 8.6% (1k) and 4.6% (5k), and that includes owner disposal (`collectDisposal` 4.0% at 1k). The ids still need computing on pages that use `createUniqueId`.                                                                                 |
| Per-child cleanup closures still allocate.                            | **Supported.**                                        | 7 closures and 12 contexts retained per row; the child-binding callback is 26% of allocation. At teardown the closures then unlink nodes that are about to be dropped (up to 13.6% of the 1k profile).                                             |
| Markers are the whole HTML size gap, and cost serialization time too. | **Size: confirmed exactly. Time: mostly ruled out.**  | 85 B per row by count; content matches Solid within the 6 B `Show` difference; the v2 candidate page is 1.001× Solid. As strings, markers are 5–10% of an emitter's time. In today's tree their nodes cost more, but that cost goes with the tree. |
| The comparison is not like for like.                                  | **Supported; size of the effect pending Phase 9.**    | The Solid page carries no hydration keys (0 marker bytes). Phase 9's loaded-machine smoke (CV-9a) put Benos at about 5–7× hydratable Solid 2, against 17–20× this page. Quiet competitor numbers come from CV-9b's harness in CV-9d.               |
| Settle rounds are a fixed cost.                                       | **Ruled out for the table; open at dashboard scale.** | Request root and settle rounds are 0.2% of the 1k profile. The dashboard's `renderToString` (698.6 ms) is dominated by its 600 ms query; the rounds were not separated there.                                                                      |

## Bug found (pre-existing, not fixed here)

When a component mounted from a dynamic child (a getter child, or a compiled `<Hold />` inside a template, with `safe` or `none`) starts an opted-in resource, it runs its setup twice on the server and fetches twice, and its Suspense boundary never streams (no patch, no end notice). The cause is in server `bind` (host.ts:108–137): it decides whether a binding is settled after `apply`, so the effect re-runs the getter, which builds a new descriptor and remounts the component. Repro: `server-double-mount/` in the session notes folder.

This is the same bug Phase 9 found (CV-9b, "inline `<Suspense>` never streams"). A fix is already designed and awaiting approval on its own branch, `fix/inline-suspense-stream` (worktree `benos-fix-suspense-stream`, checkpoint `docs/checkpoints/fix-inline-suspense-stream.md` there), so this phase does not fix it. That fix adds 91 B to the server bundle (7,787 of 8,448 B), which leaves 661 B of headroom for this phase once it merges. It also explains why `bench:ssr`'s fast path was measured without such a component.

## Checks run

- `bench:ssr` assertions on every run: row counts, `bound-v1` byte-identical to Benos, v2 pages identical.
- The retained run asserts that the held page rendered (`<b><!--b-->1<!--/b--></b>`) and the row count.
- ESLint and Prettier on the three benchmark files. No package source changed, so the unit, browser, and size suites were not re-run for code; the hydration specs ran as baselines (above).

## Decisions for you

1. **Approve SR-10a** and start SR-10b (the design of the compiler's server output).
2. **Pending data model for SR-10b: recommend (A) hybrid.** The string emitter is about 7% of today's cost, so keeping the node-tree host only for content under a pending boundary costs little, and (A) keeps "components run once" on the server. (B) would run components twice and change documented semantics.
3. **Escaping and teardown as separate, early steps.** Both are independent of the emitter, keep output byte-identical, and live in `@benosjs/server`: (a) Solid's escaping strategy in `serialize.ts` (numbers pass through, scan before replace), worth about half of a string emitter's time and 6% of today's; (b) honour `tearingDown` in every cleanup that unlinks nodes (up to 13.6% at 1k). Recommend landing them first in SR-10b's implementation, each measured on its own.
4. **Markers stay SR-10c, justified by size, not speed.** v2 is what brings HTML from 2.04× to 1.001× Solid; it saves little time. No change to the plan.
5. **Targets wait for Phase 9's competitors.** The 1.00× target is measured against CV-9b's hydratable competitors once CV-9d runs on a quiet machine, not against this hand-lowered page.

## Next

On approval: SR-10b, the design checkpoint for a compiler server output (records shared with the client output, the pending-data model, control flow, interop, bytes), plus the two early steps in decision 3 if approved.

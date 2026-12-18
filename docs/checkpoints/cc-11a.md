# CC-11a — Baseline and attribution

**Status:** Phase 11 step 11a, 2026-12-18, under the standing goal the user set on 2026-12-11 ("keep going until you finish our plan for benos merge whenever needed and after finishing do a final release"). Branch `perf/compiled-components` in the `benos-compiled` checkout, from `origin/main` at `24346c0` (Phases 10, 13, and 16 merged). No framework code changed in this step.

## Delivered

- **Saved builds as adapters.** `run.mjs`, `run-table.mjs`, and `alloc-rows.mjs` accept a tagged adapter such as `benos@main`: a build of an adapter made from another commit and copied to `dist/benos@main`. A tagged adapter is never rebuilt. Every step of this phase is measured as `benos@<step>` against the steps before it and the competitors in the same rounds.
- **`cpu-rows.mjs`.** A CPU profile (Chromium's sampling profiler) of repeated create-and-clear cycles in an unminified production build, as self time per function. With `JFB_SOURCE=1` the Vite config builds Benos from its TypeScript sources, so function names survive.
- **`ssr-ab.mjs` compares whole stacks.** Given a directory with saved `compiler`, `core`, `dom`, and `server` dist folders, each build compiles the `bench:ssr` page with its own compiler and renders it with its own runtime, from private relinked copies; the old form (a saved server dist) still works.
- **`compare-kernel.mjs`** takes `KERNEL_BASE_CORE=<dir>` to add a column for a saved core build, measured in the same rounds.

## Machine

Node 26.10.0, Chromium 153.0.8010.12, macOS arm64, 8 cores, production builds. **The machine was not quiet:** other sessions ran browser suites and builds all day, and the one-minute load average was 4–30 during this phase's runs (each result file records its load at start and end). Every comparison here interleaves its variants in the same rounds, so ratios between them hold better than absolute times; small operations (select, swap, remove) show a second mode near 22 ms in every framework (a frame boundary), which makes their medians unstable at this load.

## 1. The nine operations

`results/cc-11a-rows-2026-12-18.json`: Benos `main` and the five competitors, 2 warmups and 7 rounds. Load 11.3 → 10.0.

| Operation                  | Benos `main`         | Solid 2.0.4         | Solid 1.9.20            | Svelte 5.59.2       | Vue 3.5.46          | React 19.3.1        | Benos ÷ fastest |
| -------------------------- | -------------------- | ------------------- | ----------------------- | ------------------- | ------------------- | ------------------- | --------------: |
| create rows                | 35.5 [35.2–37.0]     | 28.5 [28.2–31.6]    | **26.1 [25.8–26.3]**    | 29.6 [29.3–33.3]    | 31.8 [30.9–33.5]    | 31.3 [30.8–34.5]    |           1.36× |
| replace all rows           | 34.2 [32.8–34.5]     | 27.1 [26.7–28.5]    | **25.7 [25.1–26.9]**    | 27.2 [26.9–27.3]    | 27.8 [27.6–28.6]    | 33.1 [31.8–35.6]    |           1.33× |
| partial update             | **13.5 [13.2–22.7]** | 15.5 [14.7–23.6]    | 14.6 [14.3–16.1]        | 24.0 [23.6–24.2]    | 25.1 [24.4–25.8]    | 17.7 [17.1–18.5]    |           0.93× |
| select row                 | 1.5 [1.0–22.3]       | 1.5 [1.3–23.1]      | **1.0 [0.9–1.1]**       | 23.8 [6.9–24.1]     | 24.6 [11.2–26.8]    | 5.2 [4.9–8.1]       |           1.47× |
| swap rows                  | 5.1 [3.7–13.3]       | 3.5 [3.0–17.8]      | **3.5 [2.9–4.1]**       | 24.2 [4.9–25.6]     | 25.5 [11.3–27.6]    | 30.7 [29.0–31.3]    |           1.46× |
| remove row                 | 5.6 [4.9–22.2]       | 22.8 [4.5–25.6]     | **4.8 [4.4–6.9]**       | 24.1 [7.7–25.7]     | 25.2 [18.0–26.7]    | 10.2 [9.2–17.8]     |           1.17× |
| create many rows           | 329.1 [322.4–342.8]  | 259.8 [258.8–267.4] | **253.9 [250.5–270.2]** | 277.6 [271.1–284.3] | 292.3 [287.7–314.0] | 531.9 [525.8–558.7] |           1.30× |
| append rows to large table | 49.6 [47.1–59.9]     | 50.4 [43.4–53.8]    | **40.1 [37.7–58.1]**    | 51.5 [49.0–54.5]    | 52.4 [47.2–58.8]    | 50.1 [47.8–51.5]    |           1.24× |
| clear rows                 | 4.0 [1.9–4.9]        | 3.6 [3.2–7.3]       | **2.9 [2.7–15.5]**      | 5.2 [1.8–16.0]      | 3.2 [1.7–4.4]       | 5.4 [4.8–17.1]      |           1.40× |

Geometric mean ÷ the fastest per operation: Benos 1.28×, Solid 2 1.34× (its remove sample sat in the slow mode), Solid 1 1.00×, Svelte 2.53×, Vue 2.49×, React 2.13×. The creation ratios are scorecard v1's within noise: nothing since Phase 9 moved them.

## 2. Retained memory per row

`alloc-rows.mjs`, marginal cost per row between 1,000 and 10,000 rows, three rounds with identical counts (`results/cc-11c-alloc-a-2026-12-18.json`, which holds `main` and the first increments):

|              | Benos `main` | Solid 2 | Solid 1 |
| ------------ | -----------: | ------: | ------: |
| JS objects   |         82.0 |    26.9 |    31.9 |
| JS bytes     |        2,511 |   1,133 |     904 |
| Closures     |           18 |      10 |       8 |
| Objects      |           40 |      11 |      11 |
| Arrays       |            8 |       0 |       6 |
| Other JS     |           16 |     5.9 |     6.9 |
| DOM nodes    |           12 |      10 |      10 |
| Other native |        133.8 |   113.8 |   113.8 |

The 20 extra native objects are `NodeList`s: `childNodes.item()` on a binding's path creates one per element it passes, and the element keeps it.

What one benchmark row holds, read from the code and matched against these counts:

| Part of the row                     | Retained | What                                                                                                                                                          |
| ----------------------------------- | -------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2 attribute bindings                |       10 | per binding: effect closure, its block context, the effect node, one or two edges                                                                             |
| 2 text bindings                     |       12 | the same plus a `toSlot` closure                                                                                                                              |
| 2 delegated events                  |        8 | per event: getter closure and context, the hub's map entry, a removal closure and its context                                                                 |
| The template instance               |       ~9 | descriptor, values array, the thunk for `props`, node array, `at` closure, range, removal closure, cleanups, the `Set` of computations                        |
| The `<For>` entry and the component |      ~12 | entry, `getItem`, `getIndex`, the item state and its accessor, two key strings, the component descriptor, props copy and getter, `mountReady` and its context |

## 3. Where creating rows spends its time

`cpu-rows.mjs benos run 40` and `cpu-rows.mjs solid run 40`: 40 cycles of create 1,000 rows then clear, self time per cycle. Profiling overhead included, so proportions only.

| Benos `main` (sampled 8.8 ms per cycle) | ms   | Solid 1 (sampled 3.9 ms per cycle) | ms   |
| --------------------------------------- | ---- | ---------------------------------- | ---- |
| `insertBefore`                          | 1.38 | `cloneNode`                        | 0.61 |
| (program)                               | 0.83 | (program)                          | 0.46 |
| `cloneNode`                             | 0.75 | `insertBefore`                     | 0.41 |
| (garbage collector)                     | 0.68 | (garbage collector)                | 0.33 |
| `deleteContents` (clear)                | 0.47 | row creation (compiled)            | 0.31 |
| binding paths (`nodeAtPath`)            | 0.42 | `cleanChildren` (clear)            | 0.26 |
| `setAttribute`                          | 0.31 | `setAttribute`                     | 0.23 |
| `before` + `createTextNode` (text)      | 0.52 | `insertExpression`                 | 0.22 |
| the rest of Benos's JavaScript          | ~2.5 | the rest                           | ~1.1 |

Two findings beyond the per-row records:

- **Insertion costs Benos three times what it costs Solid.** A direct template is cloned as a fragment around its root element and inserted as a fragment; Solid clones and inserts the element.
- **Every text binding creates and inserts a Text node** (0.5 ms per 1,000 rows), where Solid's template already holds the text position.

## 4. Server rendering

`node benchmarks/ssr-profile.mjs cpu 5000` on `main`: garbage collection 25%, `For` 18%, template mounting 13%, core (owners, disposal) 11%, serialization 10%, the string program 8.5%. The allocation profile puts 40% of the bytes in `For` (per row: an owner, an entry, its node arrays, two accessor closures, and two closures for `runWithOwner`) and 48% in templates (the descriptor, values array and thunk, three scratch arrays, a scratch element per bound element, the raw node).

`bench:ssr` against the competitors on this machine is in [CC-11c](./cc-11c.md#server-rendering), measured with the increments.

## 5. What this points to

The records named above are the design's targets ([performance.md](../architecture/performance.md#phase-11-design--compiled-components-2026-12-18)): bindings without closures, an instance record that is also the range, direct reads instead of a values array, handlers that live on their elements, and mounts that clone and insert the element, fill a Text in place, and walk shared routes. On the server, the string program's scratch and the `For` row's arrays and closures.

## Checks run

`pnpm build` and the benchmark runs above. No test suite ran: only benchmark scripts changed in this step.

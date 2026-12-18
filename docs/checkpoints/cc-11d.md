# CC-11d — Verification

**Status:** Phase 11 step 11d, 2026-12-18, under the standing goal of 2026-12-11. The pull request is opened for the parent session to merge; nothing is published.

## Final comparison

One script ran every measurement in turn between 11:09 and 11:28 under the shared lock: `main`'s saved build (`benos@main`, `24346c0`) and this branch's (`benos@final`, `67f0513`) against Solid 2.0.4, Solid 1.9.20, Svelte 5.59.2, Vue 3.5.46, and React 19.3.1. Node 26.10.0, Chromium 153.0.8010.12, macOS arm64. **The machine was loaded** (one-minute load 5–24 during the runs; each file records its own), so absolute times are high and the ratios are indicative; every comparison interleaves its variants in the same rounds.

### Row operations, trace harness (`results/cc-11d-rows-2026-12-18.json`, 2 warmups + 11 rounds)

| Operation                  | Benos `main`        | Benos Phase 11       | Solid 2.0.4          | Solid 1.9.20            | Svelte 5.59.2       | Vue 3.5.46          | React 19.3.1        | Phase 11 ÷ fastest |
| -------------------------- | ------------------- | -------------------- | -------------------- | ----------------------- | ------------------- | ------------------- | ------------------- | -----------------: |
| create rows                | 32.3 [32.0–34.7]    | 29.1 [28.7–30.4]     | 25.9 [25.7–29.3]     | **24.6 [24.4–25.6]**    | 27.8 [26.6–29.4]    | 29.5 [29.1–30.6]    | 29.5 [29.3–31.2]    |              1.18× |
| replace all rows           | 32.6 [32.2–40.2]    | 29.2 [28.5–33.6]     | 26.2 [25.6–33.8]     | **26.0 [25.4–32.3]**    | 28.9 [27.0–31.9]    | 29.0 [27.0–38.2]    | 31.3 [30.4–39.3]    |              1.12× |
| partial update             | 12.5 [12.5–14.5]    | **12.3 [12.2–12.8]** | 14.0 [13.8–15.7]     | 13.6 [13.5–16.5]        | 13.5 [13.3–24.0]    | 24.1 [18.6–25.1]    | 17.4 [17.0–18.4]    |              0.91× |
| select row                 | 1.0 [1.0–1.2]       | 0.9 [0.9–25.5]       | 1.3 [1.2–24.1]       | **0.8 [0.8–1.0]**       | 1.5 [1.4–24.4]      | 18.9 [15.4–25.9]    | 6.9 [5.2–8.9]       |              1.10× |
| swap rows                  | 3.6 [3.6–13.3]      | 3.5 [3.4–24.3]       | 2.8 [2.8–25.8]       | **2.8 [2.7–3.2]**       | 22.6 [4.4–24.3]     | 20.1 [18.1–24.5]    | 26.8 [26.4–31.8]    |              1.23× |
| remove row                 | 4.5 [4.4–4.9]       | 4.4 [4.3–22.2]       | 4.4 [4.3–5.6]        | **4.3 [4.1–5.8]**       | 6.6 [6.1–23.8]      | 24.2 [20.3–27.0]    | 10.0 [9.5–20.2]     |              1.01× |
| create many rows           | 316.5 [304.6–336.0] | 285.9 [268.9–326.8]  | 252.6 [243.9–280.6]  | **249.7 [240.6–311.3]** | 266.1 [253.8–289.2] | 289.0 [282.0–317.3] | 543.6 [512.8–617.7] |              1.15× |
| append rows to large table | 42.1 [41.5–44.6]    | 37.8 [37.4–39.7]     | **35.6 [35.1–41.2]** | 35.7 [35.4–43.9]        | 41.8 [37.5–49.4]    | 42.8 [41.2–52.5]    | 44.3 [42.6–46.4]    |              1.06× |
| clear rows                 | 4.0 [3.6–4.6]       | 3.5 [2.7–4.2]        | 3.1 [2.9–8.7]        | **2.7 [2.6–8.2]**       | 5.5 [2.1–12.9]      | 4.6 [3.4–5.0]       | 5.0 [4.6–11.8]      |              1.28× |

Geometric mean ÷ the fastest per operation: Benos `main` 1.21×, **Benos Phase 11 1.11×**, Solid 2 1.08×, Solid 1 1.00×, Svelte 1.60×, Vue 2.58×, React 2.28×. Benos stays third of the six, ahead of Svelte, Vue, and React; its distance to Solid 2 shrinks from 0.13 to 0.03 of the fastest.

### Row operations, synchronous harness (`results/cc-11d-rows-sync-2026-12-18.json`, 3 warmups + 15 rounds)

| Operation                  | Benos `main` | Phase 11 | Solid 2 | Solid 1 | Svelte |   Vue | React | Phase 11 ÷ fastest |
| -------------------------- | -----------: | -------: | ------: | ------: | -----: | ----: | ----: | -----------------: |
| create rows                |         30.3 |     27.1 |    23.9 |    23.0 |   25.4 |  27.5 |  29.2 |              1.18× |
| replace all rows           |         32.2 |     26.5 |    24.0 |    22.3 |   25.2 |  25.3 |  30.2 |              1.19× |
| partial update             |         10.6 |     11.3 |    12.0 |    12.7 |   19.5 |  20.8 |  15.2 |              0.94× |
| select row                 |          1.2 |      1.0 |     1.4 |     0.9 |    2.4 |   3.7 |   5.1 |              1.11× |
| swap rows                  |          3.0 |      3.0 |     2.2 |     2.3 |   19.1 |  20.6 |  25.5 |              1.36× |
| remove row                 |          2.7 |      2.5 |     2.6 |     2.4 |   20.2 |  21.5 |   7.5 |              1.04× |
| create many rows           |        275.2 |    237.6 |   212.0 |   207.6 |  223.1 | 240.4 | 473.8 |              1.14× |
| append rows to large table |         38.7 |     33.2 |    31.0 |    29.0 |   39.3 |  41.7 |  37.5 |              1.14× |
| clear rows                 |          3.8 |      3.5 |     3.0 |     2.6 |    3.3 |   3.5 |   4.7 |              1.35× |

Medians in ms (spreads in the result file). Geometric mean ÷ fastest: `main` 1.27×, Phase 11 1.16×, Solid 2 1.10×, Solid 1 1.01×.

### Sortable table (`results/cc-11d-table-2026-12-18.json`, 2 warmups + 7 rounds, 2/3/5/8 columns × 5k/10k)

| Variant                                  | Mount ÷ Solid 1 | Sort ÷ Solid 1 |
| ---------------------------------------- | --------------: | -------------: |
| React 19.3.1                             |       **0.99×** |          1.56× |
| Solid 1.9.20                             |           1.00× |      **1.00×** |
| Vue 3.5.46                               |           1.03× |          1.07× |
| Solid 2.0.4                              |           1.12× |          1.13× |
| Benos registry `SortableTable`, Phase 11 |           1.37× |          1.07× |
| Benos handwritten, Phase 11              |           1.42× |          1.03× |
| Svelte 5.59.2                            |           1.44× |          8.94× |
| Benos registry `SortableTable`, `main`   |           1.68× |          1.08× |

The registry table mounts 18% faster than `main` in these rounds (13–14% in CC-11c's two runs) and now mounts ahead of Svelte; sort is unchanged.

### Memory (`results/cc-11d-memory-2026-12-18.json`, JS heap after a forced GC, MB, 1 warmup + 5 rounds)

| Case            | Benos Phase 11 | Benos at CV-9d | Solid 2 |   Solid 1 | Svelte |   Vue | React |
| --------------- | -------------: | -------------: | ------: | --------: | -----: | ----: | ----: |
| 21 ready        |           1.92 |           1.92 |    1.86 |  **1.79** |   1.90 |  2.00 |  2.22 |
| 22 run 1k       |           3.91 |           4.67 |    3.20 |  **2.93** |   3.44 |  4.03 |  4.12 |
| 23 update ×5    |           4.11 |           4.83 |    3.55 |  **3.14** |   3.73 |  4.20 |  5.61 |
| 25 run/clear ×5 |           2.37 |           2.35 |    2.31 |  **2.15** |   2.50 |  2.61 |  3.58 |
| 26 run 10k      |          19.37 |          26.67 |   13.06 | **10.77** |  13.95 | 19.68 | 17.65 |

The CV-9d column is scorecard v1's (2026-11-30, different session); `main` was not re-measured here. 10,000 rows take 27% less heap than at CV-9d, now below Vue.

### Retained memory per row (`results/cc-11d-alloc-2026-12-18.json`)

|                             | Benos `main` |   Phase 11 |     Solid 2 |    Solid 1 |     Svelte |        Vue |
| --------------------------- | -----------: | ---------: | ----------: | ---------: | ---------: | ---------: |
| JS objects                  |         82.0 |       54.0 |        26.9 |       31.9 |       38.3 |       46.9 |
| JS bytes                    |        2,511 |      1,771 |       1,135 |        904 |      1,200 |      1,817 |
| Closures / objects / arrays |  18 / 40 / 8 | 7 / 23 / 7 | 10 / 11 / 0 | 8 / 11 / 6 | 6 / 14 / 8 | 4 / 21 / 7 |
| Native objects              |        133.8 |      113.8 |       113.8 |      113.8 |      112.8 |      123.8 |

### Server rendering (`benchmarks/results/cc-11d-ssr-{1k,5k}-2026-12-18.json`, 2 warmups + 15 interleaved rounds)

| Page                                           | 1k rows (ms) | 5k rows (ms) | HTML at 1k (B) |
| ---------------------------------------------- | -----------: | -----------: | -------------: |
| Solid 1.9.20 (hand-lowered, no hydration keys) |     **0.27** |     **1.04** |         81,737 |
| Svelte 5.59.2                                  |         0.30 |         1.15 |         81,792 |
| Vue 3.5.46                                     |         0.32 |         1.17 |         81,753 |
| Solid 2.0.4                                    |         0.71 |         2.73 |         91,710 |
| **Benos Phase 11**                             |         0.72 |         3.30 |         81,830 |
| React 19.3.1 `renderToString`                  |         1.13 |         5.46 |         81,754 |
| React 19.3.1 `renderToPipeableStream`          |         1.99 |         9.73 |         81,754 |

Against the fastest hydratable renderer (Svelte): 2.4× at 1k and 2.9× at 5k, from 4.3× and 5.9× at SR-10e. Level with Solid 2 at 1k. Whole-stack A/B against `main` in the same session (`ssr-ab.mjs`): 0.83× at 1k, 0.78× at 5k, HTML identical.

### Kernel

`compare-kernel.mjs` with `main`'s core, three runs: Phase 11 within ±3% of `main` on every workload except one signal-read sample (13.00 against 11.49 ms in run 3; 9.71/9.77 and 9.83/10.10 in runs 1 and 2). `guard-kernel.mjs`: 1.06–1.82× Preact (limit 2×).

## Scorecard

| #   | Target                                                          | Before (scorecard v1 / CC-11a)  | Phase 11                                                                | Met                                  |
| --- | --------------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------- | ------------------------------------ |
| S1  | JFB geomean ≤ 1.00× fastest                                     | 1.21× (repo harness)            | 1.11× (trace), 1.16× (sync); 3rd of 6                                   | No                                   |
| S2  | Each of the nine operations ≤ 1.05× fastest                     | 0.93–1.47×                      | partial update 0.91×, remove 1.01×; others 1.06–1.28×                   | 2 of 9                               |
| S3  | Memory cases ≤ 1.00× fastest                                    | run 10k 26.67 MB (2.5× Solid 1) | run 10k 19.37 MB (1.80×); run 1k 1.33×; ready 1.07×                     | No                                   |
| S5  | Table mount and sort ≤ 1.00× Solid, ahead of Svelte, Vue, React | mount 1.61–1.68×, sort 1.08×    | mount 1.37×, sort 1.07×; ahead of Svelte on mount, behind Vue and React | No                                   |
| S6  | Retained objects per row ≤ Solid's                              | 82 (3.0× Solid 2)               | 54 (2.0× Solid 2, 1.7× Solid 1)                                         | No                                   |
| —   | GC, create 10k and table mount 10k ≤ Solid's                    | —                               | not measured in this phase                                              | Not measured                         |
| S7  | `renderToString` ≤ 1.00× fastest, 1k and 5k                     | 4.3× / 5.9× (SR-10e)            | 2.4× / 2.9× (Svelte); level with Solid 2 at 1k                          | No                                   |
| S11 | Kernel ≤ 1.00× Preact and Alien on all five                     | 1.06–1.86×                      | 1.06–1.82× (unchanged)                                                  | No; guard not tightened (decision 4) |

The official js-framework-benchmark driver was not run in this phase; S1 and S2 above are the repository harness.

## What it would take

- **Rows (S1, S2, S6):** what remains per row is one effect node and edge per binding (Solid groups a template's attributes into one effect: decision 1 of [CC-11b](./cc-11b.md)), the component layer around a template-only row component (decision 2), and the list entry with its owner and accessors. Each of those is a change to when user code runs or to owner structure, which this phase did not take without the owner's decision. Insertion also costs Benos about three times Solid's in the profile for reasons not yet found ([CC-11c](./cc-11c.md#cpu-profile-of-creating-rows)).
- **Server (S7):** the row's owner, entry, accessors, and descriptor, plus the string program's loop. Lazy renderer owners (create an item's owner only when something registers on it) would remove most of the per-row work, and a string sink would remove the per-row raw nodes; both are core and server changes beyond this phase.
- **Kernel (S11):** a different edge representation and one effect tier; a rewrite of the reactive core.

## Sizes

| Bundle (minified + gzip)          | `main` | Phase 11 | Cap (old → new) |
| --------------------------------- | -----: | -------: | --------------- |
| `@benosjs/core`                   |  4,583 |    4,699 | 4,608 → 4,736   |
| `@benosjs/core` + DOM             | 11,854 |   12,813 | 12,032 → 12,864 |
| `@benosjs/dom/hydrate`            |  4,048 |    4,048 | 4,096           |
| `@benosjs/server`                 |  8,906 |    9,290 | 9,216 → 9,344   |
| JFB row app (main chunk, gzip -9) | 12,559 |   13,591 | —               |
| Registry table app                | 13,305 |   14,284 | —               |

The caps are raised to what the kept steps cost plus a little headroom, under the size stance (speed for the runtime). The application bundle grows by about 1 KB (8%), which moves scorecard row S12 (Phase 12) the wrong way; the per-step costs are in [CC-11c](./cc-11c.md#the-steps).

## Checks

After merging `origin/main` (`e13fda3`, Phase 14; the lockfile did not change):

- `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint`, `pnpm typecheck:types`, `pnpm check:llms`, `pnpm size`: passed.
- `pnpm test`: 120 files, 1,270 passed, 1 skipped.
- Dashboard `build` and `build:ssr`, then the browser suite in Chromium, Firefox, and WebKit (on port 4183 through a temporary config, since another server held 4173): 1,226 passed, 18 skipped, 1 failed. The failure is Phase 14's `context-menu: keyboard opening, navigation, and focus return` in Chromium (the menu sits 2.55 px from the area's edge, the test allows 2). It fails the same way with `origin/main`'s packages (3 of 6 runs), so it is not from this phase.

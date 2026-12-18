# Benchmarks

Run `pnpm build && pnpm bench:kernel` to measure Benos signal reads, computed invalidation, effect fanout, and dynamic dependency switching. The runner reports the median of seven measured rounds after one warmup round.

Run `pnpm build && pnpm bench:compare` to compare equivalent signal reads, a 20-node computed chain, 200-effect fanout, dynamic dependency switching, and repeated equal writes. The harness imports `packages/core/dist/js/index.production.js` and rejects a bundle that still contains development mode runtime paths. The build fixes `NODE_ENV` to `production` for that artifact. The harness validates matching computed outputs and effect run counts before reporting the median of five timed rounds after one warmup. Setup and disposal are outside the timed section; implementation-specific setup is required because the libraries expose different APIs. The Solid adapter imports its client reactive core (`solid-js/dist/solid.js`), since its default Node entry is the server build. Results are local microbenchmarks, not overall application performance. They include no DOM work and do not normalize each library's ownership and error-reporting features.

Run `pnpm bench:profile` for Benos-only V8 sampled allocation estimates and peak signal subscriber counts. Sampling is approximate and run-to-run values vary. The peak count is read directly from the kernel's private graph inspection hook. The profile exercises a 10,000-effect fanout and a 200-node computed chain; it does not claim to measure retained memory after disposal.

Run `pnpm build && pnpm bench:ssr [rows]` to time `renderToString` for a header, a filter form, and a sortable table of `rows` rows (default 1,000) in Benos, Solid 2, Solid 1, Svelte 5, Vue 3, and React 19. The Benos component is compiled by the real compiler with the client build's `safe` output. The Solid 2 page is compiled by Solid's own Vite plugin in server mode, with hydration keys. The Solid 1 component is the hand-lowered equivalent of babel-preset-solid's `ssr` templates without hydration keys, which is what records before Phase 9 compared against. The Svelte (runes, `render` from `svelte/server`), Vue (single-file component, `renderToString` of `createSSRApp`), and React (`renderToString`) pages in [js-framework-benchmark/ssr/](js-framework-benchmark/ssr/) are built by each framework's own compiler in SSR mode and render its default hydratable output; React is also timed through `renderToPipeableStream` consumed to a string (`react-stream`). They need `pnpm --dir benchmarks/js-framework-benchmark install --frozen-lockfile --ignore-workspace`, and the script sets `NODE_ENV=production` so React and Vue load their production builds. The script checks that every page rendered the same number of rows, renders them in interleaved rounds with the order rotated, and reports the median and spread of seven rounds after one warmup, with the HTML sizes (`SSR_OUTPUT` writes JSON). Results and their reading are in [docs/ssr-findings.md](../docs/ssr-findings.md).

CI runs `pnpm bench:guard` after `pnpm build`. The guard runs the production comparison seven times and fails if the median Benos/Preact ratio exceeds 2.00 for any workload. Each comparison checks matching outputs and effect counts; a missing or invalid timing also fails. Seven independent runs reduce sensitivity to one noisy sample, but shared-runner contention can still affect a performance gate.

## Recorded before and after

Node v24.8.0, macOS arm64, 2026-09-30. Preact Signals Core 1.14.4, Alien Signals 3.2.1, Solid 1.9.15. Times are milliseconds; lower is faster.

The **before** table is the recorded Phase 3 result. Its script imported the production-named, minified artifact, but the runtime's development guard could still evaluate as enabled under Node. It is a valid record of the previous measured behavior, but the change to the **after** table includes both kernel optimization and correcting that build-mode error. The two tables therefore cannot isolate the speedup due to data structures alone.

### Before

| Workload                                          | Benos | Preact | Alien | Solid |
| ------------------------------------------------- | ----: | -----: | ----: | ----: |
| 1,000,000 signal reads                            |  7.15 |   4.88 |  8.03 |  5.96 |
| 10,000 writes and reads through 20 computed nodes | 39.53 |   4.49 |  4.60 | 21.88 |
| 200 writes to 200 subscribed effects              | 12.44 |   1.91 |  1.37 |  3.24 |
| 20,000 dynamic dependency switches                | 14.97 |   2.54 |  2.61 |  8.21 |
| 100,000 equal writes                              |  0.69 |   0.47 |  1.16 |  0.90 |

### After

Each entry is the median of five independent harness runs, each of which reports the median of five timed rounds. The production bundle has development paths removed by build-time substitution. The CI guard now takes a median across seven such harness runs.

| Workload                                          | Benos | Preact | Alien | Solid | Benos / Preact |
| ------------------------------------------------- | ----: | -----: | ----: | ----: | -------------: |
| 1,000,000 signal reads                            |  6.16 |   4.90 |  8.12 |  5.95 |          1.26× |
| 10,000 writes and reads through 20 computed nodes |  6.76 |   5.00 |  4.69 | 21.68 |          1.35× |
| 200 writes to 200 subscribed effects              |  2.20 |   1.34 |  1.34 |  3.43 |          1.64× |
| 20,000 dynamic dependency switches                |  4.38 |   2.41 |  2.69 |  8.03 |          1.82× |
| 100,000 equal writes                              |  0.72 |   0.50 |  1.19 |  0.93 |          1.44× |

Benos is within 2× Preact and Alien on every case in this run, and is faster than Alien for signal reads and equal writes. It remains slower than Preact on all five. Switching has the largest remaining Preact gap; Benos still updates ownership-aware dependency links, handles two effect tiers, and checks cycle/error state during each synchronous flush. These are plausible contributors, but this benchmark does not isolate their individual costs.

## Phase 4d checkpoint (2026-10-01)

Measured from the production build with `pnpm size`:

| Artifact                         |        Size |       Budget |
| -------------------------------- | ----------: | -----------: |
| `@benosjs/core`                  | 3,963 bytes |  4,096 bytes |
| `@benosjs/core` + `@benosjs/dom` | 9,806 bytes | 10,240 bytes |

The CI guard's median of seven production comparisons (each comparison is the median of five timed samples) was:

| Workload                            | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       6.24 |        4.93 | 1.25× |
| 20-deep computed chain write + read |       6.64 |        5.12 | 1.28× |
| 200-effect fanout write             |       2.07 |        1.17 | 1.76× |
| Dynamic dependency switch           |       3.83 |        2.59 | 1.55× |
| Repeated equal write                |       0.72 |        0.51 | 1.42× |

All guard ratios were below the 2× threshold.

## Phase 5a checkpoint (2026-10-01)

The development diagnostics and ESLint rule did not change the production bundle sizes:

| Artifact                         |        Size |       Budget |
| -------------------------------- | ----------: | -----------: |
| `@benosjs/core`                  | 3,963 bytes |  4,096 bytes |
| `@benosjs/core` + `@benosjs/dom` | 9,806 bytes | 10,240 bytes |

The production benchmark guard median of seven comparisons was:

| Workload                            | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       5.94 |        4.69 | 1.27× |
| 20-deep computed chain write + read |       6.23 |        4.88 | 1.27× |
| 200-effect fanout write             |       1.98 |        1.13 | 1.75× |
| Dynamic dependency switch           |       3.58 |        2.30 | 1.57× |
| Repeated equal write                |       0.68 |        0.48 | 1.42× |

All Phase 5a benchmark guard ratios remained below 2×.

V8 heap sampling on the separate Benos-only profile recorded about 8.4 MB before versus 5.5 MB after for 10,000-effect fanout (peak 10,000 subscribers), and 258 KB before versus 92–129 KB across two after runs for the 200-node chain (peak one subscriber on its source). These are sampled allocation estimates, not precise allocation totals or retained memory.

## Phase 5b checkpoint (2026-10-01)

The [js-framework-benchmark integration](./js-framework-benchmark/README.md) builds each adapter with Vite in production mode and measures the official CPU operation IDs 01–09 in Chromium. The final run used Node v24.8.0, Chromium 153.0.8010.12, macOS arm64, two warmup rounds, and seven measured rounds. Framework versions were Solid 1.9.15, Svelte 5.57.1, Vue 3.5.43, and React 19.3.0. Labels and keys are deterministic across adapters. Raw output is in [`results/latest.json`](./js-framework-benchmark/results/latest.json).

### Bundle sizes

| Artifact                         |         Size |       Budget |
| -------------------------------- | -----------: | -----------: |
| `@benosjs/core`                  |  3,963 bytes |  4,096 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,157 bytes | 10,240 bytes |

### Before: legacy synchronous click-to-DOM measurement

This is the previously recorded Phase 5b table. The old runner timed synthetic event dispatch through microtasks and a forced `offsetHeight` read. It did not observe a browser paint, and it allowed each framework's scheduling strategy to interact differently with that boundary. The 18–24 ms cluster for Solid, Svelte, Vue, and React on select, swap, and remove is therefore a frame/polling artifact, not evidence that those operations took the same amount of work. Keep this table only as a historical baseline; it is not comparable as a paint measurement.

| Workload           | Benos | Solid | Svelte |   Vue | React |
| ------------------ | ----: | ----: | -----: | ----: | ----: |
| Create 1,000 rows  |  40.9 |  24.4 |   28.2 |  26.1 |  29.4 |
| Replace 1,000 rows |  46.3 |  25.8 |   26.3 |  25.3 |  31.6 |
| Update every 10th  |  11.2 |  21.6 |   12.3 |  22.5 |  14.9 |
| Select one row     |   1.2 |  18.8 |    1.5 |  22.1 |   4.8 |
| Swap rows          |   3.7 |  19.6 |   21.1 |  22.7 |  24.4 |
| Remove one row     |   4.0 |   2.5 |   21.7 |  21.9 |   7.2 |
| Create 10,000 rows | 415.0 | 235.0 |  267.2 | 236.0 | 530.5 |
| Append 1,000 rows  |  50.7 |  29.1 |   45.2 |  34.8 |  35.9 |
| Clear rows         |  10.5 |   2.7 |    1.7 |   1.6 |   4.5 |

### After: Chrome trace click-to-paint measurement

Every framework now uses the same native `.click()` operation, waits for the expected DOM state, forces layout, and records a Chromium trace. The reported duration is click-to-`Paint`/`PrePaint`, with `Commit` or `Layout` as an explicit trace fallback. This measures the same browser boundary for synchronous and scheduled frameworks. It is still a local engineering run, not an upstream leaderboard result.

Times are milliseconds; lower is faster. The final run used seven measured rounds per operation.

| Workload           | Benos | Solid | Svelte |   Vue | React | Benos / Solid |
| ------------------ | ----: | ----: | -----: | ----: | ----: | ------------: |
| Create 1,000 rows  |  63.9 |  39.7 |   43.9 |  50.6 |  58.8 |         1.61× |
| Replace 1,000 rows |  76.7 |  42.5 |   44.8 |  52.7 |  57.1 |         1.80× |
| Update every 10th  |  22.7 |  25.6 |   24.2 |  27.8 |  31.1 |         0.89× |
| Select one row     |   2.6 |   1.6 |   11.5 |   8.1 |  10.6 |         1.66× |
| Swap rows          |  12.0 |   8.0 |    9.4 |  12.6 |  49.0 |         1.49× |
| Remove one row     |  16.0 |   7.7 |   11.6 |  15.1 |  20.0 |         2.09× |
| Create 10,000 rows | 588.9 | 408.7 |  424.8 | 479.6 | 864.3 |         1.44× |
| Append 1,000 rows  |  79.7 |  57.2 |   67.5 |  73.3 |  75.5 |         1.39× |
| Clear rows         |  10.8 |   4.0 |    5.9 |   6.8 |   9.3 |         2.68× |

The old numbers favored frameworks whose scheduled work happened to line up with the forced layout and microtask polling. The trace run removes that timing bias and shows that Benos is slower than Solid on create, replace, select, swap, remove, 10,000-row creation, append, and clear; it is faster on update. This run misses the requested 1.3× create, replace, append, and clear targets (1.61×, 1.80×, 1.39×, and 2.68×). Paint scheduling remains noisy, but the same-boundary medians do not support claiming those targets are met.

The previous checkpoint added static-child mounting, empty/append keyed fast paths, a direct full-parent replacement and clear path, lazy item/index signals, and a sampled production profile of row creation. The focused A/B run below removed the keyed and full-parent paths because their trace effects were not measurable. The profile's largest costs were minified application work, DOM insertion, and garbage collection; it did not identify a single additional safe shortcut. Row creation still pays for ownership-aware keyed branches, reactive item access, event records, and DOM insertion. Solid and Svelte compile more of that path into specialized imperative operations. The benchmark adapter remains idiomatic user code and was not changed to hide those costs.

The production kernel guard was rerun at this checkpoint (median of seven harness runs, each with five timed samples): signal read 9.96 ms vs Preact 7.73 ms (1.29×), computed chain 10.44 vs 8.11 (1.28×), effect fanout 3.51 vs 2.07 (1.71×), dependency switch 6.81 vs 4.25 (1.55×), and equal write 1.14 vs 0.82 (1.39×). Every guard ratio stayed below 2×.

## Phase 5b focused optimization round (2026-10-01)

This focused round used the same production-build Chrome trace protocol. The previous seven-round result is the controlled **before** table; the new seven-round result is the **after** table. Three-round A/B runs were used only to attribute individual changes, so their values are directional and more sensitive to paint scheduling.

### Bundle sizes

| Artifact                         |         Size |       Budget |
| -------------------------------- | -----------: | -----------: |
| `@benosjs/core`                  |  3,997 bytes |  4,096 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,058 bytes | 10,240 bytes |

### Before

| Workload           | Benos | Solid | Svelte |   Vue | React |
| ------------------ | ----: | ----: | -----: | ----: | ----: |
| Create 1,000 rows  |  63.9 |  39.7 |   43.9 |  50.6 |  58.8 |
| Replace 1,000 rows |  76.7 |  42.5 |   44.8 |  52.7 |  57.1 |
| Update every 10th  |  22.7 |  25.6 |   24.2 |  27.8 |  31.1 |
| Select one row     |   2.6 |   1.6 |   11.5 |   8.1 |  10.6 |
| Swap rows          |  12.0 |   8.0 |    9.4 |  12.6 |  49.0 |
| Remove one row     |  16.0 |   7.7 |   11.6 |  15.1 |  20.0 |
| Create 10,000 rows | 588.9 | 408.7 |  424.8 | 479.6 | 864.3 |
| Append 1,000 rows  |  79.7 |  57.2 |   67.5 |  73.3 |  75.5 |
| Clear rows         |  10.8 |   4.0 |    5.9 |   6.8 |   9.3 |

### After

| Workload           | Benos | Solid | Svelte |   Vue | React | Benos / Solid |
| ------------------ | ----: | ----: | -----: | ----: | ----: | ------------: |
| Create 1,000 rows  |  39.4 |  25.2 |   27.8 |  29.9 |  30.1 |         1.57× |
| Replace 1,000 rows |  42.6 |  25.3 |   27.6 |  29.5 |  31.1 |         1.68× |
| Update every 10th  |  14.7 |  13.8 |   13.4 |  20.6 |  17.4 |         1.06× |
| Select one row     |   7.5 |   0.8 |    1.3 |  18.1 |   5.8 |         8.92× |
| Swap rows          |   9.0 |   2.9 |    4.6 |  19.4 |  26.7 |         3.10× |
| Remove one row     |   4.7 |   4.2 |    6.0 |  24.4 |   9.9 |         1.12× |
| Create 10,000 rows | 360.6 | 238.2 |  248.8 | 270.6 | 509.2 |         1.51× |
| Append 1,000 rows  |  47.3 |  35.6 |   37.7 |  42.4 |  43.5 |         1.33× |
| Clear rows         |   6.4 |   2.6 |    3.5 |   3.6 |   4.6 |         2.46× |

### Attribution and decisions

| Change                        | Controlled trace effect                                                                                                                       |       Production size cost | Decision |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------: | -------- |
| Static-child mounting         | Enabled → disabled: create 1k 41.6 → 44.1 ms, replace 43.1 → 47.9 ms, create 10k 350.2 → 404.8 ms, append 47.1 → 50.6 ms                      |                  +23 bytes | Keep     |
| Keyed empty/append fast paths | Enabled → disabled: create 1k 41.6 → 40.9 ms, replace 43.1 → 42.6 ms, append 47.1 → 47.6 ms; no reliable gain                                 |                  +72 bytes | Removed  |
| Full-parent replace/clear     | Enabled → disabled: replace 43.1 → 42.6 ms, clear 6.2 → 6.4 ms; inconsistent and within trace noise                                           |                  +60 bytes | Removed  |
| Lazy item/index signals       | Lazy → eager: create 10k 366.1 → 370.1 ms and append 47.6 → 49.5 ms; avoids two per-row signals and was retained for the allocation reduction | +4 bytes versus eager code | Keep     |

The leading-row removal path was measured separately: disabling it increased remove from 4.81 ms to 9.59 ms (1.12× to 2.19× Solid), so it remains. Cached template prototypes already compute each slot path once per document; instances only walk those cached paths after cloning.

### Heap snapshot allocation comparison

Chromium 153 heap snapshots were taken after GC before and after creating 1,000 rows with the same production workload. Benos grew by 5.93 MB of V8 heap used and 3.87 MB of JavaScript snapshot self-size, about 5.93 KB and 3.87 KB per row. Solid grew by 1.87 MB and 0.67 MB, about 1.87 KB and 0.67 KB per row. Benos's largest row-specific snapshot entries were approximately 2,000 `onClick` closures, 2,000 `getHandler` closures, and thousands of owner/context objects. The snapshot excludes browser-native DOM memory, so these figures identify JavaScript overhead rather than total process memory.

The final trace still misses the 1.3× create, replace, and append targets and the 2× clear target. The remaining gap is primarily per-row owner/event/descriptor allocation and DOM insertion; the adapter remains idiomatic user code. The kernel guard after this round remained below 2× Preact: 5.93/4.76, 6.21/5.02, 1.99/1.14, 3.63/2.31, and 0.68/0.48 ms for its five workloads.

## Phase 5b interleaved follow-up (2026-10-01)

The earlier focused table ran each framework in a separate block. This rerun builds all five production adapters first, serves them on separate local ports, and rotates framework order on every round of each operation. Every result below is the median of seven measured rounds after two warmups; brackets show the observed minimum–maximum spread across those seven rounds. The report is in [`js-framework-benchmark/results/latest.json`](./js-framework-benchmark/results/latest.json). The production bundle and browser protocol are unchanged.

### Bundle sizes and kernel guard

| Artifact                         |         Size |       Budget |
| -------------------------------- | -----------: | -----------: |
| `@benosjs/core`                  |  3,997 bytes |  4,096 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,058 bytes | 10,240 bytes |

The production kernel guard also passed with its median-of-seven protocol:

| Workload                            | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       6.30 |        4.93 | 1.28× |
| 20-deep computed chain write + read |       6.67 |        5.39 | 1.24× |
| 200-effect fanout write             |       2.16 |        1.27 | 1.70× |
| Dynamic dependency switch           |       3.91 |        2.51 | 1.56× |
| Repeated equal write                |       0.71 |        0.49 | 1.47× |

### All nine operations

| Workload           |          Benos (ms) |          Solid (ms) |         Svelte (ms) |            Vue (ms) |          React (ms) | Benos / Solid |
| ------------------ | ------------------: | ------------------: | ------------------: | ------------------: | ------------------: | ------------: |
| Create 1,000 rows  |    42.3 [39.5–42.9] |    26.3 [25.1–32.5] |    28.6 [27.5–32.9] |    31.1 [29.6–39.4] |    32.8 [32.2–36.6] |         1.61× |
| Replace 1,000 rows |    44.7 [42.9–47.7] |    25.4 [24.6–31.0] |    27.5 [26.6–28.0] |    28.4 [27.4–31.2] |    32.1 [30.8–37.2] |         1.76× |
| Update every 10th  |    15.3 [12.8–17.1] |    14.8 [13.6–20.7] |    14.9 [13.4–24.6] |    23.7 [16.7–27.0] |    18.3 [16.9–19.9] |         1.03× |
| Select one row     |     10.2 [1.2–14.8] |      0.9 [0.9–23.3] |     18.5 [1.4–24.9] |    23.9 [12.7–27.1] |      7.3 [5.2–18.0] |        11.35× |
| Swap rows          |       8.5 [3.8–9.2] |       3.0 [2.8–3.2] |      4.6 [4.2–23.7] |    18.0 [15.8–24.6] |    28.7 [27.3–30.4] |         2.86× |
| Remove one row     |      5.3 [4.7–11.9] |      4.5 [4.2–23.5] |      6.5 [5.9–27.5] |     24.4 [8.3–25.1] |      9.6 [8.8–19.8] |         1.18× |
| Create 10,000 rows | 370.9 [364.1–394.5] | 250.9 [234.4–301.4] | 252.0 [237.9–273.0] | 276.8 [264.8–326.9] | 527.1 [498.8–555.5] |         1.48× |
| Append 1,000 rows  |    55.9 [53.4–62.9] |    38.4 [35.6–50.1] |    49.4 [44.0–53.3] |    53.0 [44.9–54.5] |    49.4 [47.7–59.7] |         1.46× |
| Clear rows         |     13.3 [7.2–21.9] |       2.7 [1.3–4.2] |      3.8 [3.0–15.9] |      3.8 [1.7–15.3] |     14.4 [5.5–16.3] |         4.95× |

### Select and swap investigation

The increase from the prior focused table is not attributable to a production code regression found in this round. Select only writes the selected signal and runs existing class bindings; swap reconciles an unchanged-length keyed list. The removed keyed empty/append paths and full-parent replace/clear path are not entered by either operation, and static-child mounting, lazy item/index signals, and cached template slot paths do not mount or create rows during either operation. A controlled five-round interleaved A/B with zero-dependency effect detachment disabled was slower, not faster: select was 7.1 ms [3.1–13.5] with detachment versus 10.5 ms [2.0–16.6] without, and swap was 11.3 ms [7.0–14.6] versus 13.3 ms [6.0–15.4]. No source change was justified.

The apparent select regression is therefore measurement noise and scheduling variance at the paint boundary, not a demonstrated kernel or DOM regression. The interleaved run exposes that spread directly: Solid select ranged from 0.9 to 23.3 ms and Benos select from 1.2 to 14.8 ms. Swap is 2.86× in the interleaved rerun, lower than the prior 3.10× record. The old 1.66× and 1.49× ratios should not be compared to the new ratios as if they came from the same ordering protocol.

## Phase 5c dashboard checkpoint (2026-10-01)

The repository and dashboard production builds remain within the established
budgets. The kernel and framework medians below are carried forward from the
interleaved Phase 5b run; the dashboard slice is a separate equivalent
Benos/Solid table-and-form measurement.

| Artifact                         |         Size |       Budget |
| -------------------------------- | -----------: | -----------: |
| `@benosjs/core`                  |  3,997 bytes |  4,096 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,058 bytes | 10,240 bytes |

| Kernel workload                     | Benos median | Preact median | Ratio |
| ----------------------------------- | -----------: | ------------: | ----: |
| Signal read                         |      6.30 ms |       4.93 ms | 1.28× |
| 20-deep computed chain write + read |      6.67 ms |       5.39 ms | 1.24× |
| 200-effect fanout write             |      2.16 ms |       1.27 ms | 1.70× |
| Dynamic dependency switch           |      3.91 ms |       2.51 ms | 1.56× |
| Repeated equal write                |      0.71 ms |       0.49 ms | 1.47× |

| Dashboard slice |      JS gzip | Filter update median |       Spread |
| --------------- | -----------: | -------------------: | -----------: |
| Benos           | 11,320 bytes |              43.0 ms | 33.9–50.8 ms |
| Solid           |  6,560 bytes |              13.1 ms | 11.0–18.1 ms |

The dashboard slice is 3.28× slower at the measured filter update and 1.73×
larger in gzip than its Solid counterpart. This is recorded as an honest
validation result; the remaining gap is listed in `docs/dashboard-findings.md`
and no unapproved optimization was applied during the dashboard build.
A clean production rebuild after the profile run measured 33.7 ms versus
11.8 ms (2.86×) with no source change; the difference is paint-boundary noise,
so the original checkpoint result remains the recorded baseline.

## Phase 6b performance checkpoint (2026-10-01)

The interleaved production protocol was rerun with two warmups and seven
measured rounds. Every framework used the same Chromium trace click-to-paint
boundary. The table includes every operation; brackets are the observed
minimum and maximum across the seven samples.

| Operation          |                Benos (ms) |                Solid (ms) | Benos / Solid |
| ------------------ | ------------------------: | ------------------------: | ------------: |
| Create 1,000 rows  |    38.979 [38.933–40.550] |    24.498 [24.402–24.792] |         1.59× |
| Replace 1,000 rows |    41.685 [41.160–42.029] |    25.374 [25.276–26.340] |         1.64× |
| Update every 10th  |    12.863 [12.689–15.912] |    13.341 [13.308–13.520] |         0.96× |
| Select one row     |       1.275 [1.192–9.671] |       0.853 [0.774–0.984] |         1.49× |
| Swap rows          |       3.853 [3.725–9.469] |       2.786 [2.733–3.156] |         1.38× |
| Remove one row     |       4.635 [4.539–5.563] |       4.182 [4.143–4.205] |         1.11× |
| Create 10,000 rows | 360.152 [357.816–368.758] | 233.591 [231.637–235.998] |         1.54× |
| Append 1,000 rows  |    46.179 [45.961–48.041] |    34.737 [34.538–34.838] |         1.33× |
| Clear rows         |       6.113 [5.951–6.160] |       2.517 [2.477–2.563] |         2.43× |

The dashboard filter slice, measured with seven rounds, was 36.6 ms
[32.2–43.9] for Benos and 11.2 ms [9.8–16.5] for Solid (3.27×). The Benos
slice gzip bundle was 11,634 bytes versus Solid's 6,590 bytes (1.77×).

### Candidate attribution

| Candidate                                                 | Measurement                                                                                                                                                                                                  |                                           Production byte cost | Decision    |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------: | ----------- |
| Stable event handlers without per-instance getter/wrapper | The benchmark adapter uses inline per-row closures; the stable-identifier compiler path therefore did not change any measured row. The temporary combined bundle was 10,319 B and the trace did not improve. | 0 B retained (temporary +239 B combined with other trial code) | Removed     |
| Two-ended `<For>` swap check                              | A/B swap median was 8.006 ms before and 9.193 ms with the check in a five-round run; this was a regression.                                                                                                  |                                                   0 B retained | Removed     |
| Full-parent clear                                         | Clear median changed from 6.877 ms to 6.113 ms in the controlled seven-round rerun; the fast path only activates when the `<For>` range fills its parent.                                                    |                                                 +68 B combined | Kept        |
| Contiguous DOM removal with `Range.deleteContents()`      | Dashboard profiling still showed per-row disposal and `removeChild` as the dominant path, and the focused trace did not show a repeatable gain.                                                              |                                                   0 B retained | Removed     |
| Cheaper per-row disposal                                  | No safe implementation change was identified without changing owner lifetime semantics; the existing lazy run-owner reuse and dependency-free effect detachment remain in place.                             |                                                            0 B | Not changed |

The retained full-parent clear path did not alter public APIs or documented
semantics. The two-ended swap and batched-removal trials were reverted because
their measured results did not justify their code or budget cost. The remaining
gap is concentrated in row ownership/disposal, descriptor allocation, event
records, and DOM insertion; the benchmark adapter stayed unchanged.

### Heap snapshot comparison

After a forced GC, Chromium heap snapshots were taken before and after creating
1,000 rows in the same production workload. These are whole-page V8 snapshot
deltas, so they include framework and browser JavaScript and exclude native DOM
memory; they are useful for relative allocation accounting, not a retained-row
memory claim.

| Framework | Snapshot delta | Delta nodes | Approx. delta per row |
| --------- | -------------: | ----------: | --------------------: |
| Benos     |   15,715,687 B |     301,151 |              15.72 KB |
| Solid     |   11,427,066 B |     167,082 |              11.43 KB |

The Benos snapshot contained 2,000 `onClick` and 2,000 `getHandler` closure
objects for this workload. This confirms the event-record closure finding as a
remaining Phase 6 candidate; it was not implemented in 6b because the stable
handler benchmark path did not exercise it and the temporary bundle exceeded
the combined budget.

| Artifact                         |         Size |       Budget |
| -------------------------------- | -----------: | -----------: |
| `@benosjs/core`                  |  3,997 bytes |  4,096 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,148 bytes | 10,240 bytes |

## Phase 6d checkpoint (2026-10-01)

The packed `create-benos` verification did not change the runtime bundles. The
production kernel guard was rerun with its median-of-seven protocol after the
packed consumer test:

| Artifact                         |         Size |       Budget |
| -------------------------------- | -----------: | -----------: |
| `@benosjs/core`                  |  3,997 bytes |  4,096 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,148 bytes | 10,240 bytes |

| Workload                            | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       5.95 |        4.72 | 1.27× |
| 20-deep computed chain write + read |       6.26 |        4.92 | 1.27× |
| 200-effect fanout write             |       1.98 |        1.14 | 1.73× |
| Dynamic dependency switch           |       3.63 |        2.27 | 1.60× |
| Repeated equal write                |       0.68 |        0.48 | 1.43× |

## Phase 6e final verification (2026-10-01)

The release record uses the Phase 6b interleaved production trace in
`results/phase6b-final-7.json`: two warmup rounds, seven measured rounds, and
the same Chrome trace click-to-paint boundary for every framework. Brackets
contain the minimum and maximum measured samples. The earlier Phase 5b tables
remain above as historical measurements only.

| Artifact                         |         Size |       Budget |
| -------------------------------- | -----------: | -----------: |
| `@benosjs/core`                  |  3,997 bytes |  4,096 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,148 bytes | 10,240 bytes |

| Workload           |                Benos (ms) |                Solid (ms) |               Svelte (ms) |                  Vue (ms) |                React (ms) | Benos / Solid |
| ------------------ | ------------------------: | ------------------------: | ------------------------: | ------------------------: | ------------------------: | ------------: |
| Create 1,000 rows  |    38.979 [38.933–40.550] |    24.498 [24.402–24.792] |    26.106 [25.845–27.919] |    29.303 [27.916–30.344] |    29.690 [29.280–30.544] |         1.59× |
| Replace 1,000 rows |    41.685 [41.160–42.029] |    25.374 [25.276–26.340] |    26.977 [26.632–27.626] |    28.812 [28.527–29.833] |    30.395 [30.253–31.737] |         1.64× |
| Update every 10th  |    12.863 [12.689–15.912] |    13.341 [13.308–13.520] |    13.035 [12.914–13.097] |    22.497 [14.645–24.238] |    17.214 [17.083–18.972] |         0.96× |
| Select one row     |       1.275 [1.192–9.671] |       0.853 [0.774–0.984] |       1.264 [1.180–2.065] |    19.949 [17.957–23.659] |       7.966 [6.689–8.893] |         1.49× |
| Swap rows          |       3.853 [3.725–9.469] |       2.786 [2.733–3.156] |       4.162 [4.078–4.711] |    20.765 [17.760–25.745] |    26.375 [25.601–27.552] |         1.38× |
| Remove one row     |       4.635 [4.539–5.563] |       4.182 [4.143–4.205] |      5.792 [5.663–14.799] |    22.076 [21.504–24.123] |      9.847 [9.634–10.437] |         1.11× |
| Create 10,000 rows | 360.152 [357.816–368.758] | 233.591 [231.637–235.998] | 244.382 [242.100–247.894] | 260.965 [259.886–264.602] | 507.081 [492.566–580.036] |         1.54× |
| Append 1,000 rows  |    46.179 [45.961–48.041] |    34.737 [34.538–34.838] |    36.378 [36.203–36.876] |    40.609 [40.389–46.281] |    40.332 [39.722–43.536] |         1.33× |
| Clear rows         |       6.113 [5.951–6.160] |       2.517 [2.477–2.563] |       3.349 [3.278–7.630] |       3.452 [3.391–3.651] |       4.436 [4.384–6.663] |         2.43× |

The nine-row table is the release measurement. Benos remains slower than Solid
on every row except update; the largest remaining gap is clear. The gap is
retained as a post-v0.1 performance item rather than being hidden by changing
the adapter or raising the bundle budgets.

## v0.1.1 release candidate verification (2026-10-02)

Built and measured locally with Node 22.18.0, Vite 8.3.2, and Vitest 5.0.3.
The nine-row framework trace above remains the latest interleaved DOM
measurement; this release-candidate change set does not modify the core or DOM
runtime, so that trace was not rerun. The production kernel guard was rerun
with its median-of-seven protocol (each run has five timed samples):

| Artifact                         |         Size |       Budget |
| -------------------------------- | -----------: | -----------: |
| `@benosjs/core`                  |  4,001 bytes |  4,096 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,151 bytes | 10,240 bytes |

| Kernel workload                     | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       6.25 |        4.89 | 1.26× |
| 20-deep computed chain write + read |       6.37 |        5.29 | 1.20× |
| 200-effect fanout write             |       2.15 |        1.19 | 1.74× |
| Dynamic dependency switch           |       3.46 |        2.51 | 1.43× |
| Repeated equal write                |       0.83 |        0.50 | 1.65× |

All kernel guard ratios remain below 2× Preact. The bundle sizes remain within
their existing budgets.

## UI U1 amendment / U2 Zag contract checkpoint (2026-10-02)

Rebuilt production output with Node 22.18.0 before measuring. The U1 alias and
workspace-name changes do not add runtime bytes. Sizes below are from the fresh
build, not the earlier stale `dist` output. U2 stopped before adding primitive
runtime code because Zag requires a stable machine `id` and Benos has no public
ID-generation API; details are in `docs/checkpoints/ui-U2.md`.

| Artifact                         |         Size |       Budget | Remaining |
| -------------------------------- | -----------: | -----------: | --------: |
| `@benosjs/core`                  |  4,001 bytes |  4,096 bytes |  95 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,151 bytes | 10,240 bytes |  89 bytes |

The production kernel guard used the median of seven runs, each with five timed
samples:

| Kernel workload                     | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       7.99 |        6.33 | 1.29× |
| 20-deep computed chain write + read |      10.67 |        6.63 | 1.20× |
| 200-effect fanout write             |       2.47 |        1.83 | 1.71× |
| Dynamic dependency switch           |       4.77 |        3.35 | 1.47× |
| Repeated equal write                |       1.00 |        0.61 | 1.60× |

Every kernel ratio remained below the 2× Preact guard. These timings are a
kernel checkpoint only; the U2 prototype did not change the runtime. Ratios
are the median of the seven per-run ratios, while the two displayed time
columns are separately medianed; their rounded values therefore need not divide
to the displayed ratio.

## UI U2 completion (2026-10-03)

Built production output with Node 22.18.0 before measuring. `createUniqueId()`
adds 50 gzip bytes to core and 47 bytes to core+DOM versus the fresh U1 build;
both budgets remain unchanged. ID creation runs only during primitive setup,
not during signal, computed, or effect updates.

| Artifact                         |     Measured |       Budget | Remaining |
| -------------------------------- | -----------: | -----------: | --------: |
| `@benosjs/core`                  |  4,051 bytes |  4,096 bytes |  45 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,198 bytes | 10,240 bytes |  42 bytes |

The production kernel guard was rerun with the median of seven runs, each run
using five timed samples:

| Kernel workload                     | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       6.07 |        4.82 | 1.27× |
| 20-deep computed chain write + read |       6.26 |        5.24 | 1.20× |
| 200-effect fanout write             |       2.03 |        1.16 | 1.73× |
| Dynamic dependency switch           |       3.46 |        2.46 | 1.41× |
| Repeated equal write                |       0.82 |        0.50 | 1.62× |

All five ratios pass the 2× guard. The U2 adapter has no effect on the existing
kernel hot paths.

## UI U4 batch 1 (2026-10-03)

The seven styled registry components do not modify `@benosjs/core` or
`@benosjs/dom`; these measurements are from a fresh production rebuild.

| Artifact                         |     Measured |       Budget | Remaining |
| -------------------------------- | -----------: | -----------: | --------: |
| `@benosjs/core`                  |  4,051 bytes |  4,096 bytes |  45 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,200 bytes | 10,240 bytes |  40 bytes |

The production kernel guard was rerun with the median of seven runs, each run
using five timed samples:

| Kernel workload                     | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       6.20 |        4.94 | 1.24× |
| 20-deep computed chain write + read |       6.41 |        5.27 | 1.22× |
| 200-effect fanout write             |       2.06 |        1.19 | 1.76× |
| Dynamic dependency switch           |       3.57 |        2.49 | 1.41× |
| Repeated equal write                |       0.84 |        0.53 | 1.60× |

All five ratios pass the 2× guard. There were no core or DOM source changes.
Component coverage and the gallery instructions are recorded in
[`docs/checkpoints/ui-U4-batch-1.md`](../docs/checkpoints/ui-U4-batch-1.md).

## UI U4 batch 2 (2026-10-03)

Production artifacts were rebuilt before measurement. Batch 2 adds only
registry source and styles; the Select collection import is a declared Zag
dependency and no component code enters core or DOM.

| Artifact                         |     Measured |       Budget | Remaining |
| -------------------------------- | -----------: | -----------: | --------: |
| `@benosjs/core`                  |  4,051 bytes |  4,096 bytes |  45 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,200 bytes | 10,240 bytes |  40 bytes |

The production kernel guard used the median of seven runs, each with five
timed samples:

| Kernel workload                     | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       6.15 |        4.93 | 1.28× |
| 20-deep computed chain write + read |       6.38 |        5.30 | 1.19× |
| 200-effect fanout write             |       2.14 |        1.18 | 1.79× |
| Dynamic dependency switch           |       3.55 |        2.47 | 1.44× |
| Repeated equal write                |       0.84 |        0.51 | 1.65× |

All five ratios pass the 2× production guard. See the [U4 batch 2 checkpoint](../docs/checkpoints/ui-U4-batch-2.md) for the six-component browser and consumer matrix.

## UI U4 batch 2 review fixes (2026-10-04)

Rebuilt production artifacts locally with Node v24.8.0 before measuring. No
core or DOM runtime source changed in this review; the Tab direction fix is in
the UI registry component and the checkbox change is in registry CSS. The
prior Node 22.18.0 checkpoint build measured 4,051 / 10,200 bytes; this local
rebuild measures two fewer bytes for both artifacts. Both measurements remain
under their unchanged budgets.

| Artifact                         |     Measured |       Budget | Remaining |
| -------------------------------- | -----------: | -----------: | --------: |
| `@benosjs/core`                  |  4,049 bytes |  4,096 bytes |  47 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,198 bytes | 10,240 bytes |  42 bytes |

The production benchmark guard used the median of seven runs, each with five
timed samples. These medians were measured after other local verification jobs
finished:

| Kernel workload                     | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       5.97 |        4.72 | 1.27× |
| 20-deep computed chain write + read |       6.21 |        4.99 | 1.26× |
| 200-effect fanout write             |       2.01 |        1.16 | 1.74× |
| Dynamic dependency switch           |       3.63 |        2.35 | 1.54× |
| Repeated equal write                |       0.69 |        0.48 | 1.44× |

All ratios pass the 2× production guard. No kernel benchmark workload or
production runtime path changed in the review.

## UI U4 batch 3 (2026-10-05)

Rebuilt production artifacts with Node 22.18.0 before measuring. Batch 3 adds
registry components and styles plus one explicit keyboard tab stop on the
Tooltip trigger; no core or DOM runtime source changed.

| Artifact                         |     Measured |       Budget | Remaining |
| -------------------------------- | -----------: | -----------: | --------: |
| `@benosjs/core`                  |  4,051 bytes |  4,096 bytes |  45 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,200 bytes | 10,240 bytes |  40 bytes |

The production kernel guard used the median of seven runs, each with five
timed samples. It was run after the full browser and consumer test jobs had
finished:

| Kernel workload                     | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       6.39 |        5.03 | 1.29× |
| 20-deep computed chain write + read |       6.83 |        5.59 | 1.24× |
| 200-effect fanout write             |       2.31 |        1.29 | 1.70× |
| Dynamic dependency switch           |       3.65 |        2.60 | 1.40× |
| Repeated equal write                |       0.84 |        0.55 | 1.60× |

All five ratios pass the 2× production guard. No benchmark workload or
production runtime path changed in batch 3.

## UI U4 batch 4 table comparison (2026-10-05)

Fresh production build sizes remain inside the unchanged limits. Batch 4 adds
only registry source, CSS, tests, and benchmark code; core and DOM runtime
sources did not change.

| Artifact                         |     Measured |       Budget | Remaining |
| -------------------------------- | -----------: | -----------: | --------: |
| `@benosjs/core`                  |  4,051 bytes |  4,096 bytes |  45 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,200 bytes | 10,240 bytes |  40 bytes |

The production kernel guard used the median of seven runs with five timed
samples each:

| Kernel workload                     | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       6.04 |        4.77 | 1.27× |
| 20-deep computed chain write + read |       6.38 |        5.28 | 1.21× |
| 200-effect fanout write             |       2.11 |        1.18 | 1.74× |
| Dynamic dependency switch           |       3.52 |        2.44 | 1.44× |
| Repeated equal write                |       0.81 |        0.68 | 1.19× |

Both adapters were built with Vite's production build and run in Chromium. Each
round alternated which framework ran first. The fixture starts in reverse
numeric name order so sorting requires keyed row movement. It renders the same
three columns, caption, data, and table CSS. Initial render timing begins just
before mount (after deterministic row data is prepared); sort timing begins at
header activation. Both end after two `requestAnimationFrame` callbacks, which
is a render/paint opportunity boundary and a practical browser proxy, not a
Chrome-tracing paint timestamp. Results are the median of seven measured
rounds after one warmup; brackets give min–max spread.

| Workload                    |          Benos (ms) |          Solid (ms) | Benos / Solid |
| --------------------------- | ------------------: | ------------------: | ------------: |
| Initial render, 5,000 rows  | 255.0 [174.6–326.7] |    93.9 [87.7–99.3] |         2.72× |
| Sort, 5,000 rows            |  126.8 [87.5–136.3] |  115.0 [92.3–124.3] |         1.10× |
| Initial render, 10,000 rows | 491.4 [387.0–554.3] | 199.6 [173.9–265.1] |         2.46× |
| Sort, 10,000 rows           | 266.2 [234.0–447.5] | 240.2 [197.4–361.4] |         1.11× |

Benos is about 2.5–2.7× slower on initial mounting and about 10–11% slower
for a full keyed sort in these runs. The initial-mount difference is consistent
with the additional descriptor, accessor, and owner work per cell in the
source-owned component; this benchmark does not isolate those costs, so that is
a likely explanation rather than a profile finding. Sort spreads overlap
substantially, so the small sort gap should be treated as directional. Raw
samples and protocol metadata are in
[`js-framework-benchmark/results/u4-batch4-table.json`](js-framework-benchmark/results/u4-batch4-table.json).

## UI U4 gallery review follow-up (2026-10-05)

The sortable-table mount profile now includes four production-built fixtures:
direct DOM, a handwritten Benos keyed table, the registry `SortableTable`, and
an equivalent Solid table. The runner alternates the four fixtures in
Chromium. It prepares row data before the mount timer and ends after two
animation frames. Values below pool three independent runs of seven measured
rounds each after one warmup (21 samples); brackets are the observed min–max
spread. The two-frame boundary is a render/paint opportunity proxy rather than
a traced Paint event.

| Variant                    |    Initial, 5,000 rows |   Initial, 10,000 rows |     Sort, 5,000 rows |      Sort, 10,000 rows |
| -------------------------- | ---------------------: | ---------------------: | -------------------: | ---------------------: |
| Direct DOM baseline        |   78.7 [69.2–183.7] ms | 146.7 [135.0–169.2] ms |                    — |                      — |
| Handwritten Benos baseline | 151.8 [135.6–174.8] ms | 292.9 [276.0–365.6] ms |                    — |                      — |
| Registry SortableTable     | 150.7 [134.9–236.1] ms | 308.3 [272.9–485.5] ms | 88.5 [78.7–140.5] ms | 178.2 [164.7–306.4] ms |
| Solid table                |   76.4 [63.6–108.6] ms | 144.6 [130.1–278.8] ms | 84.2 [73.3–152.1] ms | 212.2 [166.3–465.1] ms |

The registry component adds no measurable initial-render cost at 5,000 rows
against the handwritten Benos baseline (150.7 vs 151.8 ms). At 10,000 rows it
measures 5.3% higher (308.3 vs 292.9 ms), but the spreads overlap broadly and
the three independent runs varied; that difference is not enough evidence to
justify further component changes. The general Benos rendering baseline is
about 1.9–2.0× the direct-DOM baseline. The registry mount is about 2.0× Solid
at both sizes. Sort medians are similar to Solid and their spreads overlap.

The first profiling pass before optimization measured registry mount at 202.4
ms vs 156.4 ms handwritten Benos at 5,000 rows, and 371.7 ms vs 300.5 ms at
10,000 rows. It used a keyed inner `<For>` to reconcile the same static columns
for every row. Replacing that redundant per-row column reconciler with one
array map removed the observed 29.4% / 23.7% increment: the current pooled
medians are effectively even at 5,000 rows and within the noisy spread at
10,000. Sorting remains keyed by the caller's stable row key. Columns are
provided as a static descriptor list; the previous inner `<For>` did not
actually pass the attempted dynamic-column replacement test either.

Core and core + DOM were rebuilt with Node 22.18.0 before the gallery-review
checkpoint:

| Artifact                         |     Measured |       Budget | Remaining |
| -------------------------------- | -----------: | -----------: | --------: |
| `@benosjs/core`                  |  4,051 bytes |  4,096 bytes |  45 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,200 bytes | 10,240 bytes |  40 bytes |

The production kernel guard was rerun after the rebuild; each row is the
median of seven runs with five timed samples per run.

| Kernel workload                     | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       6.07 |        4.80 | 1.27× |
| 20-deep computed chain write + read |       6.32 |        5.24 | 1.20× |
| 200-effect fanout write             |       2.12 |        1.17 | 1.79× |
| Dynamic dependency switch           |       3.48 |        2.45 | 1.43× |
| Repeated equal write                |       0.82 |        0.50 | 1.55× |

The current sizes and kernel medians are also recorded in the accompanying
checkpoint at
[`docs/checkpoints/ui-U4-gallery-followup.md`](../docs/checkpoints/ui-U4-gallery-followup.md).
Raw profiles are in
[`u4-batch4-profile.json`](js-framework-benchmark/results/u4-batch4-profile.json)
and the three archived run files beside it.

## UI U6 interactive create-benos follow-up (2026-10-05)

This follow-up changes only the create-benos CLI, its test harness, and
documentation. It does not change core or DOM runtime code. The local
verification shell used Node 24.8.0, which is below the workspace's declared
minimum; CI uses Node 22.18.0. Record these local values for this checkpoint
and use the CI size row as the supported-runtime confirmation.

| Artifact                         |     Measured |       Budget | Remaining |
| -------------------------------- | -----------: | -----------: | --------: |
| `@benosjs/core`                  |  4,049 bytes |  4,096 bytes |  47 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,198 bytes | 10,240 bytes |  42 bytes |

The production kernel guard was run on its own and reports the median of seven
runs with five timed samples per run:

| Kernel workload                     | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       5.97 |        4.76 | 1.26× |
| 20-deep computed chain write + read |       6.25 |        4.92 | 1.28× |
| 200-effect fanout write             |       1.99 |        1.14 | 1.74× |
| Dynamic dependency switch           |       3.67 |        2.29 | 1.59× |
| Repeated equal write                |       0.68 |        0.47 | 1.43× |

All rows remain below the 2× guard. No framework hot path changed in this
follow-up.

## U7 v0.2.0 release preparation (2026-10-06)

Rebuilt and measured with Node 24.19.0. The new release changes package
metadata, registry version gates, documentation, and the CLI consumer test
setup; it does not change the core or DOM runtime sources.

| Artifact                         |     Measured |       Budget | Remaining |
| -------------------------------- | -----------: | -----------: | --------: |
| `@benosjs/core`                  |  4,051 bytes |  4,096 bytes |  45 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,200 bytes | 10,240 bytes |  40 bytes |

The production kernel guard reports the median of seven runs with five timed
samples per run:

| Kernel workload                     | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       6.24 |        4.96 | 1.26× |
| 20-deep computed chain write + read |       6.32 |        4.94 | 1.28× |
| 200-effect fanout write             |       2.04 |        1.16 | 1.76× |
| Dynamic dependency switch           |       3.87 |        2.47 | 1.54× |
| Repeated equal write                |       0.72 |        0.49 | 1.44× |

Every row remains under the 2× CI guard. Local verification also passed the
221 unit tests, all 405 Chromium/Firefox/WebKit browser tests, the packed
create-benos consumer, and the pnpm UI CLI consumer matrix.

## Initial-render P1 runtime-JSX history (2026-10-10)

This table is historical. The generic P1 adapter used hand-written runtime
`jsx` descriptors, which bypassed the compiler and does not match a
create-benos TSX application. The current published comparison is the compiled
`safe` TSX record below. Earlier tables remain as history to show how the
harness correction changed the measured gap.

Core and DOM were rebuilt before this measurement; sizes remain within budget.
The package build and the benchmark adapter use production output. The baseline
is commit `e029073` (the 0.1.2 package release commit; no `v0.1.2` tag exists
in local or remote refs). Both Benos versions used the same current benchmark
adapter. Chromium trace timing was interleaved with two warmups and seven
measured rounds. Values are median milliseconds [minimum–maximum].

| Operation         |                    v0.1.2 |              Current HEAD |                     Solid | HEAD / v0.1.2 | HEAD / Solid |
| ----------------- | ------------------------: | ------------------------: | ------------------------: | ------------: | -----------: |
| Create 1,000      |    39.914 [38.963–48.959] |    39.171 [38.347–39.890] |    25.252 [24.740–28.102] |         0.98× |        1.55× |
| Replace 1,000     |    43.665 [42.274–47.035] |    42.360 [41.996–47.304] |    25.524 [25.335–27.695] |         0.97× |        1.66× |
| Update every 10th |    14.541 [13.106–15.060] |    15.389 [14.054–19.971] |    13.863 [13.640–14.081] |         1.06× |        1.11× |
| Select row        |      6.138 [1.285–17.101] |      7.317 [1.216–15.231] |       0.901 [0.879–1.014] |         1.19× |        8.12× |
| Swap rows         |      5.339 [3.966–17.697] |      5.840 [5.093–11.707] |      3.583 [2.871–24.145] |         1.09× |        1.63× |
| Remove one row    |      8.792 [4.818–19.778] |     13.946 [5.213–18.305] |     10.143 [4.434–24.899] |         1.59× |        1.37× |
| Create 10,000     | 430.204 [385.832–514.739] | 454.222 [402.521–599.993] | 276.428 [243.823–360.283] |         1.06× |        1.64× |
| Append 1,000      |    65.829 [53.981–72.957] |    59.708 [56.751–94.454] |    43.742 [37.317–76.198] |         0.91× |        1.37× |
| Clear 1,000       |      8.878 [7.017–13.931] |     11.717 [7.756–16.937] |       3.205 [1.731–6.367] |         1.32× |        3.66× |

A second interleaved seven-round run focused on replace and clear. Replace
medians were 48.395 ms [45.320–54.920] for v0.1.2 and 49.765 ms
[45.380–61.751] for HEAD; clear medians were 9.502 ms [7.351–17.348] and
8.144 ms [6.830–18.028]. The runs disagree on which version is faster, and
the spreads overlap. This does not confirm a runtime regression. The prior
1.96× replace report is close to the focused run's 1.89× HEAD/Solid ratio;
the primary same-protocol run measured 1.66×. The earlier 9.59× clear ratio
used a 1.30 ms Solid denominator; the paired reruns measured Solid clear at
3.205 ms and 3.834 ms, producing HEAD/Solid ratios of 3.66× and 2.12×.
Phase 6b recorded 2.43× clear and 1.64× replace. These differences are
consistent with the broad trace spreads and unstable Solid clear denominator,
not evidence of a source regression. No source fix or optimization was made.

The P1 production size gate passed:

| Artifact                         |         Size |       Budget |
| -------------------------------- | -----------: | -----------: |
| `@benosjs/core`                  |  4,049 bytes |  4,096 bytes |
| `@benosjs/core` + `@benosjs/dom` | 10,198 bytes | 10,240 bytes |

The temporary source-mapped production profile, Chromium GC traces, and
allocation sampling results are recorded in
[`docs/checkpoints/perf-p1.md`](../docs/checkpoints/perf-p1.md), with raw
results in `benchmarks/js-framework-benchmark/results/perf-p1-*.json`.

## Initial-render P3: first compiled-path baseline (2026-10-10, historical)

The original generic Benos adapter used JavaScript runtime `jsx` descriptors,
so its TSX compiler path was skipped. That P1 comparison did not match a
create-benos app. The generic adapter is now TSX and both the generic and table
fixtures build through the built `@benosjs/vite` production entry with
`optimization: 'safe'`, matching the starter's production transform. The
P1 values above are retained as runtime-JSX history. This first compiled
comparison is also kept as history; use the refreshed compiled comparison
below for current release reporting. Baseline commit `e029073` contains
core and DOM version 0.1.2. The protocol is Chromium trace click-to-paint, two
warmups, seven interleaved measured rounds. Times are milliseconds, median
[minimum–maximum].

| Operation         |                    v0.1.2 |                   Current |                     Solid | Current / Solid |
| ----------------- | ------------------------: | ------------------------: | ------------------------: | --------------: |
| Create 1,000      |    52.180 [51.013–62.091] |    52.907 [50.913–56.275] |    25.264 [24.713–27.305] |           2.09× |
| Replace 1,000     |    57.604 [55.837–60.543] |    58.035 [56.098–89.638] |    25.723 [24.919–26.556] |           2.26× |
| Update every 10th |    13.766 [13.127–15.863] |    14.413 [12.946–18.574] |    13.738 [13.572–14.220] |           1.05× |
| Select one row    |      1.808 [1.162–11.014] |       1.248 [1.164–1.531] |       0.856 [0.806–0.893] |           1.46× |
| Swap rows         |       3.782 [3.457–5.517] |       3.779 [3.611–9.192] |       2.958 [2.810–3.683] |           1.28× |
| Remove one row    |       4.725 [4.495–5.605] |      4.566 [4.402–12.156] |       4.313 [4.215–5.086] |           1.06× |
| Create 10,000     | 490.079 [482.844–498.807] | 492.144 [483.591–512.038] | 237.605 [234.933–249.741] |           2.07× |
| Append 1,000      |    58.933 [58.448–59.235] |    59.130 [58.384–60.011] |    35.173 [35.058–35.483] |           1.68× |
| Clear 1,000       |       9.315 [8.954–9.937] |       9.312 [9.126–9.853] |       2.549 [2.528–2.581] |           3.65× |

The corrected path changes the measured Benos/Solid gap materially on create,
replace, append, and clear. The current and v0.1.2 medians are close with
overlapping spreads on all nine rows, so this is a harness correction, not a
confirmed source regression.

The compiled registry table measured 146.6 ms [138.2–149.5] to mount 5,000
rows and 279.7 ms [262.0–291.6] to mount 10,000 rows; Solid measured 71.4
[65.4–75.6] and 137.6 [131.1–149.5] ms. Sort medians were 92.7
[81.8–173.8] vs 79.9 [73.4–81.9] ms at 5k, and 178.0 [156.4–226.7] vs
156.7 [152.3–208.5] ms at 10k. Raw results and source-mapped attribution are
in [`results/p3-compiled-release-comparison.json`](./js-framework-benchmark/results/p3-compiled-release-comparison.json),
[`results/p3-compiled-table.json`](./js-framework-benchmark/results/p3-compiled-table.json),
and the [P3 checkpoint](../docs/checkpoints/perf-p3-attribution.md).

### P3 property-key iteration trial

The guarded `for...in` prop-key trial ran twice on the same compiled production path, with every one of the nine operations reported in [its checkpoint](../docs/checkpoints/perf-p3-property-keys.md). Create 1k improved in the first run and regressed in the confirmation run; retained allocations were unchanged and all timing spreads overlapped. The candidate added 10 B to core + DOM, so its implementation was reverted. The semantic test for enumerable own-key order remains. The next trial is delegated event slots.

### P3 delegated event slots

The getter-slot implementation removes the compiled-path event record, props
wrapper, and extra getter closure while preserving untracked handler reads at
dispatch. Its allocation profiles show about 16 fewer retained JS objects and
545 fewer bytes per row; owner and effect call counts are unchanged. The nine
click-to-paint rows and table rows remain within overlapping spreads, so no
timing improvement is claimed. Core is 4,049 B and core + DOM is 10,200 B.
The full before/after tables and direct-handler size experiment are in [the
event-slot checkpoint](../docs/checkpoints/perf-p3-event-slots.md); raw results
are `p3-event-slots*.json` under `js-framework-benchmark/results/`.

## Current compiled-path comparison: `safe` TSX (2026-10-11)

The create-benos starter runs TSX through the production `@benosjs/vite`
plugin with `optimization: 'safe'`. This comparison uses that same built plugin,
production core and DOM entries, and TSX source. Chromium trace click-to-paint
was interleaved across v0.1.2, current HEAD, and Solid with two warmups and
seven measured rounds. Times are median milliseconds [minimum–maximum].

| Operation         |                    v0.1.2 |          Current compiled |                     Solid | Current / Solid |
| ----------------- | ------------------------: | ------------------------: | ------------------------: | --------------: |
| Create 1,000      |    52.406 [52.019–52.828] |    51.121 [49.867–52.737] |    25.495 [25.367–26.681] |           2.01× |
| Replace 1,000     |    57.502 [56.132–58.342] |    52.987 [52.575–59.255] |    25.423 [25.227–26.439] |           2.08× |
| Update every 10th |    13.947 [13.587–17.075] |    15.458 [13.581–17.730] |    14.278 [14.141–15.781] |           1.08× |
| Select one row    |       1.343 [1.193–1.568] |       1.307 [1.223–1.412] |       0.870 [0.829–0.952] |           1.50× |
| Swap rows         |      4.027 [3.468–13.735] |      3.908 [3.519–12.752] |       3.129 [3.036–3.590] |           1.25× |
| Remove one row    |       4.694 [4.489–4.803] |       4.636 [4.598–5.105] |       4.494 [4.379–4.921] |           1.03× |
| Create 10,000     | 510.544 [507.571–512.365] | 486.265 [480.083–568.523] | 243.630 [241.184–248.700] |           2.00× |
| Append 1,000      |    61.179 [57.565–65.227] |    56.207 [55.988–57.295] |    35.964 [35.372–37.671] |           1.56× |
| Clear 1,000       |       9.667 [9.481–9.983] |       9.287 [9.015–9.527] |       2.622 [2.391–2.898] |           3.54× |

The P1 runtime-JSX table showed create, replace, and create-10k at 1.55×,
1.66×, and 1.64× Solid; the corresponding compiled-path medians are now
2.02×, 2.17×, and 2.06×. Clear remains near 3.6× in this rerun; earlier
release records with a faster Solid clear denominator were not stable. The
compiler path's additional template and binding costs are detailed in the
[P3 compiled comparison checkpoint](../docs/checkpoints/perf-p3-compiled-comparison.md).
The raw seven-round samples for this latest compiled build are in
[`results/p3-direct-slots-2.json`](./js-framework-benchmark/results/p3-direct-slots-2.json).

### P3 stable raw-handler trial (reverted)

The user-approved larger caps were applied before reevaluating direct storage
for stable inline handler functions. Two interleaved runs did not show a
repeatable timing gain on any operation, and the forced-GC profile retained the
same 58 functions, 113 plain objects, and 49.993 arrays per row as the
getter-slot baseline. The trial added 59 B to core + DOM (core stayed at
4,049 B), and the generated generic app grew by about 120 B raw / 70 B gzip.
It was reverted. The all-nine before/after medians and spreads are recorded in
the [P3 follow-up checkpoint](../docs/checkpoints/perf-p3-direct-slots.md).

### P3 direct numeric template slots (kept)

Replacing each template mount's slot `Map` with a sparse numeric array removes
seven retained plain objects and 132 retained bytes per row, at the cost of six
additional arrays and no net increase in total retained JavaScript object
count. The two compiled-path confirmation runs consistently improved create
10k by 1.6–2.1% and append by about 2%, with no repeatable regression in the
other seven rows. Core is 4,049 B; core + DOM is 10,199 B (−1 B from the
10,200 B baseline). The generic compiled app is 33.66 kB raw / 10.88 kB gzip;
the dashboard Benos slice is 11,450 B gzip and measured 34.0 ms [31.4–38.1]
versus Solid at 12.2 ms [11.1–17.9]. Detailed traces, allocation profiles,
and the 5k/10k table run are in the
[P3 follow-up checkpoint](../docs/checkpoints/perf-p3-direct-slots.md).

## P3 direct compiler-output ceiling experiment (prototype history, 2026-10-11)

Before the direct-output experiment, the compiled `safe` path retained 219.994
JavaScript objects and 7.547 KB per generic benchmark row after forced GC,
versus 153.5 objects and 4.71 KB for the earlier runtime-JSX adapter. The
compiled path adds 66.5 objects and 2.83 KB per row. Its marked 10k-row CPU
spans move work as follows; marks are independently sampled and overlap, so
their durations must not be summed as a wall-clock total.

| Marked category        | Runtime JSX, ms / 10k | Compiled safe, ms / 10k | Change, ms / 10k | Calls, runtime → compiled |
| ---------------------- | --------------------: | ----------------------: | ---------------: | ------------------------: |
| Template instantiation |                   0.0 |                   167.1 |           +167.1 |               0 → 140,000 |
| Binding setup          |                 200.0 |                   114.1 |            −85.9 |         290,000 → 190,000 |
| Owner creation         |                   7.0 |                    30.2 |            +23.2 |          50,000 → 200,000 |
| Signal node creation   |                   7.4 |                     5.3 |             −2.1 |           10,000 → 10,000 |
| Effect node creation   |                   4.1 |                    21.8 |            +17.7 |          20,000 → 100,000 |
| Event setup            |                  20.8 |                    14.4 |             −6.4 |           40,000 → 40,000 |
| DOM insertion          |                  44.7 |                    64.6 |            +19.9 |         120,000 → 100,016 |
| Disposal               |                   1.3 |                    25.1 |            +23.8 |          10,004 → 140,004 |

That is +6.65 retained objects and +0.283 KB per row. The largest added
retained categories were closures (33.9 → 58, +24.1), plain objects (86.4 →
106, +19.6), and arrays (33.2 → 55.993, +22.793). Template plan creation,
owner creation, and effects add work; compiled binding setup and event setup
take less time in these marks.

The experiment added a private build-time environment flag,
`BENOS_EXPERIMENTAL_DIRECT_OUTPUT=1`. It only lowers dynamic `<tr>` and `<td>`
subtrees whose bindings fit the direct prototype: one cached HTML template per
Document, cloned per mount, generated child/sibling walks, and direct text,
attribute, and event binding statements. The template definition and binder
function are module-hoisted; there is no per-row template plan or setup closure.
The renderer calls that shared binder once per clone and the descriptor still
stores one environment array. The registry table's outer `<tr>` contains a
dynamic JSX-producing `columns.map`, so it falls back to the normal template
path; its `<td>` cells use direct output.

The generic fixture was built through the production Benos Vite compiler path.
The runner interleaved two warmups and seven measured Chromium trace rounds.
Values are click-to-paint milliseconds, median [minimum–maximum]. The selected
operations are create 1,000, replace 1,000, create 10,000, append 1,000, and
clear 1,000.

| Operation     |  Current compiled safe | Experimental direct output |                  Solid | Current / Solid | Direct gap closed |
| ------------- | ---------------------: | -------------------------: | ---------------------: | --------------: | ----------------: |
| Create 1,000  |    52.33 [51.00–52.94] |        32.79 [31.36–34.24] |    25.76 [25.11–26.76] |           2.03× |             73.6% |
| Replace 1,000 |    53.02 [52.30–57.14] |        31.61 [30.20–32.58] |    26.09 [25.37–26.40] |           2.03× |             79.5% |
| Create 10,000 | 483.58 [480.76–542.79] |     292.81 [289.20–294.88] | 243.88 [242.53–250.63] |           1.98× |             79.6% |
| Append 1,000  |    56.89 [56.13–57.96] |        40.80 [39.55–49.71] |    36.48 [36.12–38.47] |           1.56× |             78.9% |
| Clear 1,000   |      9.93 [9.10–10.65] |           4.43 [4.35–4.49] |       2.72 [2.62–2.74] |           3.65× |             76.3% |

The direct prototype closes about 74–80% of the current compiled-path gap on
these five medians. It remains 1.12–1.63× Solid. Allocation sampling on 1,000
rows measured these per-row forced-GC retained deltas:

| Allocation category             | Current compiled safe | Direct output |  Solid |
| ------------------------------- | --------------------: | ------------: | -----: |
| Closures / functions            |                    58 |            25 |  8.001 |
| Plain JavaScript objects        |               106.001 |        35.002 | 11.003 |
| Arrays                          |                55.993 |         7.993 |  6.007 |
| DOM wrappers                    |                17.999 |            10 |     10 |
| Owner creation calls            |                    20 |             6 |      1 |
| Effect / computation node calls |                    10 |             4 |      3 |

Compared with compiled `safe`, direct output cuts retained closures by 57%,
plain objects by 67%, arrays by 86%, owner calls by 70%, and effect calls by
60%. It still retains more of each JavaScript category than Solid.

The whole minified generic application bundle measured 34,197 B / 10,929 B
gzip for safe output and 33,633 B / 11,101 B gzip for direct output: −564 B
raw but +172 B gzip. The sortable-table application measured 36,273 B /
11,562 B gzip safe and 36,434 B / 11,763 B gzip direct: +161 B raw / +201 B
gzip. The bundled runtime helpers outweigh template-plan savings in that entry.

The same table page measured these medians after two warmups and seven rounds;
brackets are observed spread. The registry table uses direct compiled cells
only, because its mapped JSX children prevent whole-row template lowering.

| Table workload       |  Current compiled safe |     Direct cell output |                  Solid |
| -------------------- | ---------------------: | ---------------------: | ---------------------: |
| Initial, 5,000 rows  | 152.8 [139.6–160.2] ms | 130.1 [111.7–137.2] ms |    74.7 [68.0–86.7] ms |
| Sort, 5,000 rows     |   91.8 [86.4–179.3] ms |   95.3 [79.5–105.8] ms |   84.2 [78.2–180.5] ms |
| Initial, 10,000 rows | 293.2 [279.0–336.2] ms | 245.1 [238.8–263.9] ms | 141.9 [140.5–150.6] ms |
| Sort, 10,000 rows    | 183.6 [162.9–288.0] ms | 175.7 [168.0–313.7] ms | 168.4 [153.9–256.2] ms |

The direct cell path closes about 29–32% of the initial-mount gap to Solid.
Sorting is unchanged within the broad overlapping spreads. Current package
sizes are core 4,049 B / 4,608 B and core + DOM 10,337 B / 11,264 B; this
prototype adds 138 B to core + DOM and 0 B to core. All budgets still pass.

At the time of this experiment the prototype was not enabled by default and
had a narrow table-only shape. The next checkpoint integrated direct output
into the standard `safe` optimization with delegated events and normal DOM
property handling; see the implementation measurements below. This table is
kept as the prototype's original ceiling result.

Raw trace, allocation, smoke, and table samples are in
[`direct-prototype-trace.json`](js-framework-benchmark/results/direct-prototype-trace.json),
[`direct-prototype-allocation.json`](js-framework-benchmark/results/direct-prototype-allocation.json),
[`direct-prototype-table.json`](js-framework-benchmark/results/direct-prototype-table.json),
and [`direct-prototype-smoke.json`](js-framework-benchmark/results/direct-prototype-smoke.json).

## P3 direct output in the standard `safe` path (2026-10-11)

The compiler now uses direct output as its normal `optimization: 'safe'`
implementation for eligible native JSX subtrees. It preserves the renderer's
delegated event slots, native-before-delegated ordering, automatic event
batching, handler error reporting, standard property/URL rules, owned child
ranges, and mount timing. The no-optimization path remains the behavior oracle.
Both `none` and `safe` pass the same development/production fixture matrix and
source-map assertions; the full Chromium, Firefox, and WebKit browser suite
passes 405/405 tests.

This interleaved production trace used Chromium 153 on macOS arm64, two
warmups, and seven rounds. “Runtime JSX” calls the public JSX runtime directly
and is the prior runtime path; “Safe direct” is TSX compiled by the production
Benos Vite plugin; Solid uses the equivalent JSX adapter. Values are
click-to-paint milliseconds, median [minimum–maximum].

| Operation      |            Runtime JSX |            Safe direct |                  Solid | Safe direct / Solid |
| -------------- | ---------------------: | ---------------------: | ---------------------: | ------------------: |
| Create 1,000   |    39.87 [39.20–40.11] |    34.84 [34.28–36.60] |    25.92 [25.36–27.13] |               1.34× |
| Replace 1,000  |    41.66 [41.17–43.24] |    36.85 [36.48–37.19] |    26.36 [24.88–26.94] |               1.40× |
| Partial update |    14.75 [14.04–15.41] |    13.92 [13.47–22.02] |    14.30 [14.04–16.88] |               0.97× |
| Select row     |      7.82 [1.27–12.56] |       1.40 [1.26–1.65] |       0.93 [0.86–1.00] |               1.50× |
| Swap rows      |      8.53 [7.52–10.10] |      4.15 [3.90–22.25] |       3.24 [2.86–3.57] |               1.28× |
| Remove row     |       4.78 [4.68–8.34] |       4.96 [4.80–5.16] |       4.49 [4.25–4.59] |               1.10× |
| Create 10,000  | 367.58 [361.74–369.19] | 325.86 [324.54–333.79] | 244.45 [243.08–246.10] |               1.33× |
| Append 1,000   |    47.69 [47.29–48.53] |    45.02 [44.13–52.91] |    36.57 [36.22–37.36] |               1.23× |
| Clear 1,000    |       6.21 [6.00–8.14] |       5.39 [5.31–6.27] |       2.63 [2.48–2.70] |               2.05× |

Selection and swap have wide spreads from paint scheduling and GC outliers;
their medians are shown with the full observed spread. The standard safe path
is 1.34× Solid on create, 1.40× on replace, and 1.33× on 10k create. Clear is
still just over the previous 2× target at 2.05×.

Allocation sampling and forced-GC snapshots over 1,000 created rows produce
the following retained per-row counts. Owner/signal/effect figures are calls
counted at their core constructors; other categories are retained heap
deltas. DOM wrappers are browser-side wrappers, not runtime JS objects.

| Per-row category              | Runtime JSX | Safe direct | Solid |
| ----------------------------- | ----------: | ----------: | ----: |
| Retained closures / functions |       33.00 |       24.00 |  8.00 |
| Retained plain objects        |       80.00 |       57.00 | 11.00 |
| Retained arrays               |       31.00 |       15.99 |  6.01 |
| Retained DOM wrappers         |       11.00 |       12.00 | 10.00 |
| Owner constructor calls       |           5 |           8 |     1 |
| Signal constructor calls      |           1 |           1 |     0 |
| Effect constructor calls      |           2 |           4 |     3 |
| Retained JS object count      |      145.47 |       98.49 | 26.48 |
| Retained JS bytes             |       4,459 |       3,584 |   913 |

Against the previous compiled-safe profile, direct output reduced retained
closures from 58 to 24, objects from 106 to 57, arrays from 56 to 16, owners
from 20 to 8, and effect nodes from 10 to 4 per row. In the direct comparison
with runtime JSX, it retains about 47 fewer JS objects and 875 fewer JS bytes
per row, while making more owner/effect constructor calls. Source-mapped
allocation sites account for 91% of both object count and bytes on the safe
path; the full profiles are linked below.

The generic production app's JS asset is 33.73 kB raw / 11.29 kB gzip for safe
direct output, compared with 30.23 kB / 10.56 kB for runtime JSX and
15.58 kB / 6.45 kB for Solid. The direct compiler output adds about 3.50 kB
raw / 0.73 kB gzip to this app versus runtime JSX. The table app measures
36.33 kB / 11.90 kB gzip; the matched handwritten Benos table is 32.04 kB /
10.71 kB and Solid is 15.27 kB / 6.25 kB.

The sortable-table outer row already compiles directly: the compiler binds
`columns.map(...)` to a child slot in a cloned `<tr>` skeleton, then lowers
each mapped `<td>` as its own direct native template. The `map` expression
does not force the row through a template plan. The compiler matrix includes
a regression fixture that asserts direct `<tr>` and `<td>` templates for this
mapped-child shape and compares its runtime DOM in both optimization modes.

The table benchmark below uses the same production compiler path, with two
warmups and seven rounds. It measures initial render through two animation
frames; the registry and Solid cases also sort through two frames. This is the
table baseline for the direct safe implementation:

| Table operation      |             Native DOM |      Handwritten Benos | Registry `SortableTable` |                  Solid |
| -------------------- | ---------------------: | ---------------------: | -----------------------: | ---------------------: |
| Initial, 5,000 rows  |    72.0 [68.5–81.7] ms | 110.6 [100.1–129.0] ms |   148.7 [135.1–173.3] ms |    74.2 [71.8–76.7] ms |
| Sort, 5,000 rows     |                      — |                      — |    135.4 [87.3–172.1] ms |    91.6 [73.1–97.6] ms |
| Initial, 10,000 rows | 141.3 [136.9–151.4] ms | 232.8 [220.7–238.2] ms |   304.3 [280.3–350.0] ms | 142.4 [137.1–167.0] ms |
| Sort, 10,000 rows    |                      — |                      — |   231.9 [173.6–247.7] ms | 165.4 [158.6–358.7] ms |

Registry mount remains about 2.00× Solid at 5k and 2.14× at 10k; registry
sorting is 1.48× and 1.40×. The mapped child no longer falls back to a
template plan, but `columns.map` still creates its per-row mapped descriptor
array. The component adds more sorting, columns, empty-state, direction, and
accessibility behavior than the handwritten table baseline. The Solid 10k
sort spread has a 358.7 ms outlier; the median and full spread are retained.

The measured JavaScript assets are 2.14 kB / 1.04 kB gzip for native DOM,
32.04 kB / 10.71 kB for handwritten Benos, 36.33 kB / 11.90 kB for the
registry table, and 15.27 kB / 6.25 kB for Solid. Shared table CSS is 26.18
kB / 4.08 kB gzip in each build. The exact samples are in
[`safe-direct-baseline-table-2026-10-11.json`](js-framework-benchmark/results/safe-direct-baseline-table-2026-10-11.json).

The dashboard table-plus-form filter slice measured 24.6 ms
[22.7–34.4] for Benos and 13.0 ms [12.0–17.1] for Solid (1.89×), with app JS
assets of 11,586 B and 6,590 B gzip. These dashboard samples were interleaved
by round with two warmups and seven measured rounds.

Current rebuilt package sizes are core 4,049 / 4,608 B gzip and core + DOM
10,508 / 11,264 B gzip. Both budgets pass. The generic app's changed-output
source maps are verified in development and production. The current fallback
cases are documented in
[`compiler.md`](../docs/architecture/compiler.md): spreads, refs, custom
elements/customized built-ins, template contents, special void/raw-text/RCDATA
child cases, and expressions with unsupported lexical constructs. Other
native subtrees in a component/control-flow render may still use direct output.

Raw results: [nine-operation trace](js-framework-benchmark/results/safe-direct-nine-2026-10-11.json),
[table trace](js-framework-benchmark/results/safe-direct-baseline-table-2026-10-11.json),
[allocation profile](js-framework-benchmark/results/safe-direct-allocation-2026-10-11.json),
and the dashboard [comparison samples](../examples/dashboard/comparison-results.json).

### Table sort regression check: `88f1bde` vs direct output (2026-10-11)

To check the reported 135.4 ms / 231.9 ms sort times, I built commit
`88f1bde` and the current direct-output branch from the same table fixture and
interleaved both with handwritten Benos and Solid controls in Chromium. Each
variant received two warmups and seven measured rounds; version and control
order alternated forward and reverse each round. Timing ends after two
animation frames. Brackets show the measured minimum–maximum spread.

| Variant                        |             Initial 5k |              Sort 5k |            Initial 10k |               Sort 10k |
| ------------------------------ | ---------------------: | -------------------: | ---------------------: | ---------------------: |
| Benos at `88f1bde`             | 155.6 [149.2–175.1] ms | 98.3 [86.4–216.3] ms | 311.4 [284.9–343.2] ms | 194.6 [163.8–338.9] ms |
| Current direct output          | 151.5 [141.0–172.6] ms | 98.0 [88.3–179.7] ms | 303.1 [286.6–310.2] ms | 208.7 [177.4–354.3] ms |
| Handwritten Benos, direct path |  116.6 [98.5–143.8] ms |                    — | 249.3 [227.0–278.4] ms |                      — |
| Solid                          |    73.1 [67.6–81.0] ms |  83.6 [75.8–97.3] ms | 153.1 [147.7–173.4] ms | 177.4 [159.3–273.9] ms |

This A/B does not confirm a direct-output sorting regression. The 5k median
is unchanged. The 10k median is 7.2% higher, but its spread overlaps the
baseline broadly and includes a 354.3 ms sample; both runs are much noisier
than the prior 88.5 / 178.2 ms record. That prior 135.4 / 231.9 ms report is
consistent with measurement variance at this paint boundary, not a repeatable
change isolated to direct output. The direct path remains about 1.17× Solid at
5k and 1.18× at 10k in this A/B, with broad overlapping 10k spreads.

The mapped `columns.map(...)` child is not rerun when keyed rows move: a
browser regression check counts reads of the columns' `map` property before
and after sorting, and confirms the count stays fixed while the same row DOM
node survives. The sort gap therefore does not come from re-evaluating that
dynamic child slot. The outer table still creates sortable data and reconciles
keyed ranges; the direct compiler emitter removes template-plan setup, but it
does not remove this work or the actual row moves.

Direct output also did not materially improve this table's initial time versus
`88f1bde`: both table fixture source and component source are unchanged, and
the A/B difference is only 2.6–2.7%, within the observed spread. Compared
with the handwritten table compiled on the same direct path, the registry
component costs 34.9 ms more at 5k and 53.8 ms more at 10k in this run. That
gap is in table-level behavior and per-row reactive/render work (sort state,
empty-state and keyed-list scopes, descriptors, and column value bindings),
which direct DOM emission does not eliminate. Initial table creation also
includes 15,000 or 30,000 cell nodes; reducing template indirection alone does
not remove those browser allocations and insertions.

Raw interleaved samples: [88f1bde vs direct table comparison](js-framework-benchmark/results/table-sort-88f1bde-vs-direct-2026-10-11.json).

For the same checkpoint, the full production js-framework-benchmark trace was
rerun with two warmups and seven measured rounds, interleaving all five
frameworks. This table includes every operation; brackets show the seven-run
minimum–maximum spread.

| Operation         |             Benos (ms) |             Solid (ms) | Benos / Solid |
| ----------------- | ---------------------: | ---------------------: | ------------: |
| Create 1,000      |    35.06 [33.96–35.97] |    25.33 [24.92–26.38] |         1.38× |
| Replace 1,000     |    36.34 [35.80–37.52] |    25.38 [24.89–25.95] |         1.43× |
| Update every 10th |    13.47 [13.08–17.05] |    14.01 [13.74–15.53] |         0.96× |
| Select one row    |       1.28 [1.21–1.34] |       0.90 [0.84–0.92] |         1.43× |
| Swap rows         |      4.16 [3.88–10.71] |       2.95 [2.84–3.04] |         1.41× |
| Remove one row    |       5.18 [4.95–5.28] |       4.96 [4.59–5.64] |         1.05× |
| Create 10,000     | 359.40 [353.34–364.35] | 271.02 [262.19–273.34] |         1.33× |
| Append 1,000      |    48.50 [47.92–49.65] |    38.53 [37.67–48.96] |         1.26× |
| Clear             |       5.41 [2.84–5.66] |       2.60 [2.56–2.65] |         2.08× |

Raw samples: [full interleaved trace](js-framework-benchmark/direct-output-table-check-nine-2026-10-11.json).

## Lazy effect-run owners (2026-10-11)

The runtime now allocates a physical effect-run owner only when the callback
creates a child computation or owner, registers cleanup, or provides context.
The owner is disposed before a dependent effect reruns. Resource-free reads
and writes remain under the effect's stable owner. The owner tests cover
cleanup order, computed and nested-effect disposal, Provider context, error
routing, and subscriber/queue removal.

The production compiled generic-row allocation comparison was captured with
minification disabled, source maps, allocation sampling, and forced-GC heap
snapshots. Benos creates half as many physical owner objects per row as the
direct-output checkpoint. Retained plain objects also fall by four per row;
closure and array counts are unchanged.

| Generic row metric per row     | Direct safe before lazy owners | Direct safe with lazy owners |
| ------------------------------ | -----------------------------: | ---------------------------: |
| Owner creation calls           |                              8 |                            4 |
| Signal / effect creation calls |                          1 / 4 |                        1 / 4 |
| Retained closures / functions  |                             24 |                           24 |
| Retained plain objects         |                             57 |                           53 |
| Retained arrays                |                         15.993 |                       15.993 |
| Retained plain-object bytes    |                        2,148 B |                      1,860 B |

For the sortable table at 1,000 rows, the allocation profile compares the
compiled registry component against the handwritten Solid table. Counts are
retained per row after forced garbage collection; native browser/layout
objects are excluded from the JavaScript categories below.

| Table metric per row           |   Benos registry | Solid handwritten |
| ------------------------------ | ---------------: | ----------------: |
| Owner creation calls           |                5 |                 1 |
| Signal / effect creation calls |        1 / 9.999 |             0 / 3 |
| Retained closures / functions  |           30.002 |             7.001 |
| Retained plain objects         |           67.190 |            10.101 |
| Retained arrays                |           40.007 |             2.008 |
| Retained JS objects / bytes    | 139.55 / 4,450 B |     20.39 / 823 B |

The registry table still exceeds the allocation target of two owners per row.
The first lazy-owner slice targets empty effect-run scopes in the general
compiled path; it does not remove keyed row lifetime scopes or fold the table's
sort, empty-state, and per-column bindings. Its allocation profile attributes
92.3% of retained objects and 91.8% of retained bytes to the listed call
sites.

The full js-framework-benchmark run below uses production builds, Chrome trace
click-to-paint timing, two warmups, seven rounds, and interleaved frameworks.
The ranges show the minimum and maximum across the seven measured rounds.

| Operation         |             Benos (ms) |             Solid (ms) | Benos / Solid |
| ----------------- | ---------------------: | ---------------------: | ------------: |
| Create 1,000      |    35.50 [34.39–37.00] |    25.34 [25.07–27.02] |         1.40× |
| Replace 1,000     |    36.74 [36.06–39.28] |    25.84 [24.94–27.79] |         1.42× |
| Update every 10th |    13.54 [13.17–16.43] |    14.45 [13.93–26.34] |         0.94× |
| Select one row    |      1.27 [1.23–21.95] |       0.87 [0.84–1.31] |         1.45× |
| Swap rows         |      3.99 [3.80–13.72] |       2.90 [2.84–3.06] |         1.38× |
| Remove one row    |       5.04 [4.72–6.69] |       4.42 [4.19–4.74] |         1.14× |
| Create 10,000     | 328.71 [324.28–373.04] | 242.17 [239.60–245.86] |         1.36× |
| Append 1,000      |    47.81 [43.66–53.01] |    36.48 [35.47–42.65] |         1.31× |
| Clear             |       5.35 [2.65–6.18] |       2.70 [2.57–2.89] |         1.98× |

The 10,000-row create median is 30.69 ms lower than the preceding direct safe
run (359.40 ms), but the old and new spreads overlap. We therefore record the
allocation reduction as repeatable and the timing change as inconclusive, not
as a confirmed speedup. Select, swap, and clear have wide Benos spreads due to
isolated long samples.

The dedicated sortable-table trace records initial render and sort timings:

| Table workload | Variant           |        Initial (ms) |           Sort (ms) |
| -------------- | ----------------- | ------------------: | ------------------: |
| 5,000 rows     | Benos registry    | 162.0 [144.0–170.5] |  106.7 [88.6–174.7] |
| 5,000 rows     | Handwritten Benos | 117.4 [100.0–146.0] |                   — |
| 5,000 rows     | Solid             |    76.2 [67.4–86.3] |    87.9 [76.4–90.6] |
| 10,000 rows    | Benos registry    | 286.3 [274.6–355.2] | 194.5 [186.5–275.1] |
| 10,000 rows    | Handwritten Benos | 234.3 [203.5–290.0] |                   — |
| 10,000 rows    | Solid             | 140.5 [136.3–158.8] | 160.6 [154.2–174.2] |

The registry table is 44.6 ms slower than the handwritten Benos fixture at
5k and 52.0 ms slower at 10k. Its direct-compiled rows still carry sorting,
empty-state, keyed-range, and column-binding work, so direct DOM emission
does not bring its mount down to the handwritten fixture's work. Sort medians
are 1.21× Solid at both sizes; the ranges include occasional slow samples.

Current production bundle measurements after the change:

| Bundle                           | Measured |      Cap | Headroom |
| -------------------------------- | -------: | -------: | -------: |
| `@benosjs/core`                  |  4,108 B |  4,608 B |    500 B |
| `@benosjs/core` + `@benosjs/dom` | 10,580 B | 11,264 B |    684 B |

The lazy-owner change adds 59 B to core and 72 B to core + DOM versus the
direct-output checkpoint. The added bytes buy a 50% decrease in owner creation
calls and four fewer retained plain objects per generic row. The 10k-create
time improvement is promising but overlaps the prior spread.

Raw artifacts: [all nine interleaved rows](js-framework-benchmark/lazy-owner-nine-2026-10-11.json),
[5k and 10k table trace](js-framework-benchmark/results/lazy-owner-table-2026-10-11.json),
[allocation and owner profile](js-framework-benchmark/results/lazy-owner-allocation-2026-10-11.json).

## 0.3.0 release-candidate comparison (2026-10-11)

This is the current compiled production path after direct compiler output and
lazy effect-run owners, using the registry table's general mapped-cell path.
The fixed three-column specialization described below was measured and
reverted. This comparison supersedes the earlier release comparison for the
next release; older tables above remain historical records. The full framework run used Node 26.10.0, Chromium
153.0.8010.12, macOS arm64, two warmups, seven measured rounds, interleaved
framework order, and the shared Chrome trace click-to-paint boundary. Times
are milliseconds; brackets show the measured minimum–maximum spread.

| Workload           |          Benos (ms) |          Solid (ms) |         Svelte (ms) |            Vue (ms) |          React (ms) | Benos / Solid |
| ------------------ | ------------------: | ------------------: | ------------------: | ------------------: | ------------------: | ------------: |
| Create 1,000 rows  |    34.8 [33.5–37.3] |    25.0 [24.3–26.4] |    27.6 [27.2–31.0] |    29.3 [28.8–31.1] |    29.6 [29.2–30.5] |         1.39× |
| Replace 1,000 rows |    35.4 [35.0–36.6] |    25.3 [24.9–25.7] |    27.1 [26.8–32.1] |    26.5 [26.4–32.4] |    30.8 [30.5–31.8] |         1.40× |
| Update every 10th  |    12.7 [12.6–12.8] |    13.4 [13.3–13.6] |    13.2 [13.0–23.3] |    21.1 [20.6–24.2] |    17.4 [17.1–18.7] |         0.94× |
| Select one row     |      1.2 [1.1–10.7] |       0.8 [0.8–0.9] |      1.2 [1.2–22.2] |     18.4 [3.4–23.7] |       5.9 [5.1–7.9] |         1.44× |
| Swap rows          |       3.8 [3.7–3.9] |       2.8 [2.8–2.9] |      4.2 [4.2–23.3] |    24.3 [16.9–24.8] |    27.4 [26.3–27.7] |         1.35× |
| Remove one row     |       4.6 [4.6–4.7] |       4.2 [4.1–5.1] |       5.8 [5.7–6.2] |    21.5 [19.4–24.6] |      9.8 [9.1–11.1] |         1.11× |
| Create 10,000 rows | 320.9 [315.3–375.9] | 236.7 [232.9–250.2] | 243.8 [242.3–267.0] | 263.4 [261.3–271.9] | 498.8 [490.9–575.4] |         1.36× |
| Append 1,000 rows  |    42.7 [42.5–43.5] |    35.1 [34.9–35.4] |    36.6 [36.3–45.7] |    40.8 [40.6–46.8] |    42.3 [40.2–44.2] |         1.22× |
| Clear rows         |       5.2 [5.0–5.6] |       2.5 [2.5–3.4] |       3.4 [3.3–4.0] |       3.5 [3.4–5.7] |       5.1 [4.4–5.3] |         2.07× |

Benos is faster than Solid on the partial update. It remains slower on the
other eight operations; create, replace, and 10,000-row create are about 1.4×,
while clear remains 2.07×. Select has a long Benos outlier, and select, swap,
and several reference-framework operations also have wide spreads. Raw data is
in [`results/latest.json`](./js-framework-benchmark/results/latest.json).

### Registry sortable table: reverted fixed three-column experiment

At an intermediate 0.3.0 release-candidate checkpoint, the component captured
its columns once and emitted three cell descriptors directly only when
`columns.length === 3`. That branch removed the per-row `columns.map` result and
dynamic child array. Exactly three columns used it; 0, 1, 2, and 4 or more
columns used the generic mapped path. The branch was reverted after this
experiment because its gain did not generalize across widths. The current
implementation uses the generic mapped path at every width; its matrix is
below.

The before run used two warmups and seven measured rounds. The after summary
pools two independent interleaved runs (each with two warmups and seven rounds)
for 14 measured samples. Each cell reports median and full min–max spread.
“Handwritten” is the equivalent Benos table using keyed `<For>` rows; Solid is
the matching handwritten Solid table. The initial-render overhead column is
the difference between the registry and handwritten Benos medians.

| Rows | Variant / measure                |         Before (ms) |          After (ms) |
| ---: | -------------------------------- | ------------------: | ------------------: |
|   5k | Benos registry initial           | 141.6 [131.1–167.3] | 129.4 [118.5–160.5] |
|   5k | Handwritten Benos initial        |  109.9 [95.9–122.7] |  118.3 [99.9–149.9] |
|   5k | Solid initial                    |    65.5 [64.4–83.7] |    74.3 [67.2–98.5] |
|   5k | Registry vs handwritten overhead |                31.7 |                11.1 |
|   5k | Benos registry sort              |   92.4 [78.2–137.4] |   90.7 [82.6–176.1] |
|   5k | Solid sort                       |    77.9 [73.2–93.2] |   80.9 [71.9–153.7] |
|  10k | Benos registry initial           | 296.6 [257.5–432.1] | 248.3 [228.0–354.7] |
|  10k | Handwritten Benos initial        | 225.2 [202.9–356.0] | 245.7 [210.6–288.0] |
|  10k | Solid initial                    | 152.0 [130.6–177.9] | 151.7 [133.4–215.0] |
|  10k | Registry vs handwritten overhead |                71.4 |                 2.6 |
|  10k | Benos registry sort              | 251.7 [162.8–485.2] | 200.2 [164.8–329.3] |
|  10k | Solid sort                       | 164.3 [147.9–247.5] | 185.6 [159.4–299.9] |

These historical three-column measurements showed the registry overhead fell
by about 65% at 5k and 96% at 10k using the within-run median differences. The
registry table remained about 1.74× Solid at 5k and 1.64× at 10k for initial
render. The results describe the fixed three-column case only.

#### Interleaved multi-column baseline before reverting the branch (2026-10-11)

To check whether that exact-three-column path represented tables generally,
the production fixtures were expanded to 2, 3, 5, and 8 columns at both 5,000
and 10,000 rows. This baseline was measured while the branch was present. The
three implementations render the same column values and sortable header, and
all sort the first column. Row data and column descriptors are prepared before
the initial timer. Each implementation was built once and interleaved in
Chromium; framework order reverses by round. The protocol uses two warmups,
seven measured rounds, and two animation frames after mount and sort as the
paint opportunity boundary. Each value is median [minimum–maximum] in
milliseconds. The spreads are wide on some large cases, so small median
differences are not treated as repeatable gains.

| Columns | Rows |                       Registry mount / sort |              Handwritten Benos mount / sort |                        Solid mount / sort |
| ------: | ---: | ------------------------------------------: | ------------------------------------------: | ----------------------------------------: |
|       2 |   5k |      121.0 [106.5–206.9] / 73.0 [65.6–99.6] |     120.3 [112.3–200.3] / 75.6 [66.9–100.2] |      68.5 [57.9–121.0] / 67.0 [59.7–87.7] |
|       2 |  10k |  245.4 [220.0–1053.6] / 145.1 [135.2–412.5] |   252.3 [210.6–392.5] / 149.8 [128.9–250.1] | 137.1 [113.6–569.0] / 122.3 [119.5–376.8] |
|       3 |   5k |     133.3 [127.2–231.8] / 96.2 [84.3–240.9] |     152.2 [146.7–228.8] / 93.4 [83.2–108.7] |    107.0 [79.6–130.3] / 94.1 [75.4–106.8] |
|       3 |  10k |   265.7 [251.2–320.1] / 198.4 [179.3–215.8] |   329.0 [289.6–467.6] / 211.2 [168.8–609.2] | 189.4 [153.3–478.3] / 190.0 [162.4–265.7] |
|       5 |   5k |   235.7 [213.5–360.2] / 151.2 [138.8–192.0] |   251.1 [246.9–307.7] / 151.5 [147.1–249.3] | 152.3 [127.4–178.4] / 138.7 [133.5–295.8] |
|       5 |  10k |   524.5 [461.6–673.1] / 350.0 [304.6–452.9] |   515.2 [444.6–944.6] / 338.3 [301.4–595.8] | 330.3 [253.6–395.5] / 314.5 [277.1–961.6] |
|       8 |   5k |   401.6 [380.5–799.4] / 244.9 [233.3–340.5] |   413.7 [365.7–483.8] / 265.5 [216.2–676.3] | 245.3 [234.0–346.8] / 259.5 [212.3–314.0] |
|       8 |  10k | 870.2 [792.8–1079.2] / 658.3 [503.7–1765.6] | 797.4 [732.7–1327.8] / 647.6 [515.4–1132.8] | 546.1 [501.6–977.6] / 627.3 [495.1–781.4] |

In this intermediate baseline, the direct branch showed a structural
advantage only at exactly three columns: its mount medians were 12.4% lower
than handwritten at 5k and 19.2% lower at 10k. It did not improve sort time.
The post-revert matrix below records the current generic implementation. Raw
baseline samples are in
[`multicolumn-before-specialization.json`](js-framework-benchmark/results/multicolumn-before-specialization.json).

#### Current generic-path matrix (branch reverted)

The implementation now uses the same mapped cell path at every column count.
This repeat used the same fixtures and protocol as the baseline above: compiled
production builds, two warmups, seven interleaved Chromium rounds, and a pair
of animation frames at each measurement boundary. Each value is median
[minimum–maximum] in milliseconds.

| Columns | Rows |                     Registry mount / sort |             Handwritten Benos mount / sort |                        Solid mount / sort |
| ------: | ---: | ----------------------------------------: | -----------------------------------------: | ----------------------------------------: |
|       2 |   5k |    128.1 [100.9–288.8] / 77.1 [64.2–89.6] |     113.4 [107.3–176.7] / 68.8 [61.1–83.2] |       63.1 [58.2–74.9] / 66.1 [57.8–86.6] |
|       2 |  10k | 224.4 [195.3–279.5] / 144.1 [124.2–162.3] |  233.9 [207.6–277.7] / 142.9 [130.5–164.0] | 131.2 [108.4–151.7] / 138.1 [111.8–146.0] |
|       3 |   5k |   146.7 [126.3–186.0] / 94.6 [80.4–112.4] |   146.7 [131.6–181.4] / 102.8 [78.9–135.3] |     82.8 [72.5–126.1] / 92.9 [74.1–330.8] |
|       3 |  10k | 331.0 [277.5–636.7] / 212.5 [171.7–286.9] |  275.1 [264.6–375.7] / 249.6 [161.0–608.1] | 179.2 [151.0–196.4] / 223.6 [152.3–729.1] |
|       5 |   5k | 229.9 [211.0–451.6] / 160.5 [140.1–551.8] |  226.6 [213.3–265.3] / 150.2 [132.9–187.2] | 146.6 [123.7–158.9] / 143.9 [132.9–218.3] |
|       5 |  10k | 513.3 [453.7–634.4] / 416.2 [282.9–680.4] |  536.7 [448.9–745.7] / 410.8 [276.8–548.0] | 298.5 [278.8–316.1] / 297.1 [273.7–674.3] |
|       8 |   5k | 411.3 [369.2–459.1] / 247.7 [225.9–507.2] |  387.5 [373.4–469.1] / 258.8 [233.6–433.6] | 241.2 [221.7–277.6] / 252.0 [231.9–460.4] |
|       8 |  10k | 878.6 [766.5–936.2] / 568.3 [494.6–632.0] | 834.5 [745.9–988.5] / 619.3 [488.7–1133.3] | 608.1 [538.7–712.5] / 516.6 [512.1–955.0] |

After removing the three-column branch, registry mount medians range from about
4% faster to 20% slower than handwritten Benos across the eight width and row
combinations. Their spreads overlap in every mount case, and the median
difference changes direction across widths. Sort medians are similarly close
with broad overlap. The generic mapped-cell implementation is therefore
retained for all column counts. Keyed row identity, accessibility, sorting,
and direction behavior remain covered by the browser suite. Raw samples are in
[`multicolumn-after-revert.json`](js-framework-benchmark/results/multicolumn-after-revert.json).

The updated allocation-sampling profile retained 44.2 plain objects, 19.0
arrays, and 19.0 closures/functions per registry row, versus Solid's 10.1,
2.0, and 7.0. Owner creation calls were 4.0 vs 1.0 per row, and effect
creation calls were 9.0 vs 3.0. Compared with the earlier registry profile,
the new path retained about 23 fewer plain objects, 21 fewer arrays, and 11
fewer closures per row. The remaining object and closure gap is the next
performance target. The table-specific production JS chunk is 37.94 kB raw /
12.18 kB gzip; shared table CSS is 26.18 kB / 4.08 kB gzip.

The production kernel guard passed on the same rebuilt package set (median of
seven harness runs, each with five timed samples):

| Workload                            | Benos (ms) | Preact (ms) | Ratio |
| ----------------------------------- | ---------: | ----------: | ----: |
| Signal read                         |       5.95 |        4.68 | 1.27× |
| 20-deep computed chain write + read |       6.19 |        3.96 | 1.57× |
| 200-effect fanout write             |       1.97 |        1.13 | 1.74× |
| Dynamic dependency switch           |       3.41 |        2.03 | 1.68× |
| Repeated equal write                |       0.69 |        0.65 | 1.07× |

The kernel remains under the 2× Preact guard on all five workloads. The
current release-candidate package sizes are 4,108 / 4,608 bytes for core and
10,580 / 11,264 bytes for core plus DOM, minified and gzipped. Raw table runs
and allocation data are in [`sortable-table-before-optimization-2026-10-11.json`](./js-framework-benchmark/results/sortable-table-before-optimization-2026-10-11.json),
[`sortable-table-after-optimization-2026-10-11.json`](./js-framework-benchmark/results/sortable-table-after-optimization-2026-10-11.json),
[`sortable-table-after-optimization-repeat-2026-10-11.json`](./js-framework-benchmark/results/sortable-table-after-optimization-repeat-2026-10-11.json),
and [`sortable-table-optimized-allocation-2026-10-11.json`](./js-framework-benchmark/results/sortable-table-optimized-allocation-2026-10-11.json).

## Phase 7 row-creation comparison (2026-11-05)

Phase 7 ([row-perf-plan.md](../docs/row-perf-plan.md), checkpoints
`docs/checkpoints/rp-*.md`) changed five things in `@benosjs/core` and
`@benosjs/dom`: dynamic text in compiled templates without a slot, bulk
removal on clear and full replace, one owner per list row, item and index
state without signal closures, and one removal per component that returns a
compiled template. This comparison supersedes the 0.3.0 release-candidate
comparison above.

Node 26.10.0, Chromium 153.0.8010.12, macOS arm64, production builds. Each
timing run started with the machine's one-minute load average below 3 and no
other process above half a core. Times are milliseconds, median
[minimum–maximum].

### 0.7.1 against Phase 7, interleaved

The 0.7.1 build (commit `dfb132d`) and the Phase 7 build ran in the same
rounds as Solid: two warmups, eleven measured rounds, framework order rotated
by round.

| Workload           |          0.7.1 (ms) |        Phase 7 (ms) |          Solid (ms) | 0.7.1 / Solid | Phase 7 / Solid | Phase 7 / 0.7.1 |
| ------------------ | ------------------: | ------------------: | ------------------: | ------------: | --------------: | --------------: |
| Create 1,000 rows  |    33.6 [33.2–35.0] |    33.1 [32.0–33.5] |    24.6 [24.3–25.8] |         1.37× |           1.35× |           0.98× |
| Replace 1,000 rows |    35.3 [35.0–36.2] |    32.3 [31.4–33.4] |    25.2 [25.0–25.4] |         1.40× |           1.28× |           0.91× |
| Update every 10th  |    12.6 [12.5–15.9] |    12.5 [12.4–21.2] |    13.4 [13.3–13.6] |         0.94× |           0.93× |           0.99× |
| Select one row     |       1.3 [1.2–1.3] |       1.0 [1.0–1.0] |       0.8 [0.8–1.0] |         1.55× |           1.23× |           0.79× |
| Swap rows          |       3.8 [3.6–4.2] |       3.6 [3.5–3.7] |       2.7 [2.7–2.8] |         1.37× |           1.30× |           0.94× |
| Remove one row     |       4.6 [4.6–4.7] |       4.5 [4.4–5.0] |       4.2 [4.1–4.2] |         1.10× |           1.07× |           0.97× |
| Create 10,000 rows | 318.0 [313.8–328.6] | 299.2 [296.5–303.6] | 233.7 [233.1–237.5] |         1.36× |           1.28× |           0.94× |
| Append 1,000 rows  |    42.6 [42.2–44.5] |    41.4 [41.1–43.7] |    34.7 [34.5–35.2] |         1.23× |           1.19× |           0.97× |
| Clear rows         |       5.1 [5.1–5.3] |       3.7 [3.6–3.9] |       2.5 [2.5–2.5] |         2.06× |           1.48× |           0.72× |

Every operation is as fast or faster: clear by 28%, select by 21%, replace by
9%, and creating 10,000 rows by 6%. Creating 1,000 rows moved least (2%). No
operation regressed.

### All frameworks

Two warmups, seven measured rounds, interleaved, the Chrome trace
click-to-paint boundary. The last column is 0.7.1's ratio from the Phase 7
baseline run (2026-11-04).

| Workload           |          Benos (ms) |          Solid (ms) |         Svelte (ms) |            Vue (ms) |          React (ms) | Benos / Solid | 0.7.1 / Solid |
| ------------------ | ------------------: | ------------------: | ------------------: | ------------------: | ------------------: | ------------: | ------------: |
| Create 1,000 rows  |    33.3 [31.9–33.5] |    24.6 [24.3–24.7] |    27.1 [26.1–27.7] |    29.2 [27.9–30.0] |    29.3 [29.2–30.2] |         1.35× |         1.40× |
| Replace 1,000 rows |    32.4 [32.2–33.3] |    25.1 [25.0–25.7] |    26.9 [26.7–27.6] |    28.7 [26.3–30.5] |    31.0 [30.4–31.3] |         1.29× |         1.35× |
| Update every 10th  |    12.6 [12.4–21.8] |    13.4 [13.3–14.4] |    13.0 [13.0–13.6] |    22.7 [21.8–24.9] |    17.2 [17.0–17.8] |         0.94× |         0.96× |
| Select one row     |       1.0 [0.9–1.0] |       0.8 [0.8–0.9] |       1.2 [1.2–1.3] |    23.6 [19.2–23.6] |       8.9 [8.2–9.2] |         1.23× |         1.48× |
| Swap rows          |      3.6 [3.5–17.5] |       2.8 [2.7–3.4] |       4.2 [4.1–4.4] |    20.8 [17.1–20.9] |    26.1 [25.9–27.6] |         1.32× |         1.39× |
| Remove one row     |       4.5 [4.4–4.5] |       4.2 [4.1–4.2] |      5.7 [5.7–22.4] |    22.4 [20.7–22.6] |    10.6 [10.0–10.9] |         1.07× |         1.14× |
| Create 10,000 rows | 301.9 [297.8–305.1] | 234.7 [232.5–236.1] | 244.7 [242.7–246.0] | 261.9 [260.0–270.1] | 506.5 [502.9–554.6] |         1.29× |         1.38× |
| Append 1,000 rows  |    41.2 [41.0–42.3] |    34.8 [34.7–36.0] |    36.4 [36.1–47.4] |    41.0 [38.7–47.2] |    40.1 [39.7–42.1] |         1.18× |         1.22× |
| Clear rows         |       3.7 [3.7–3.9] |       2.5 [2.5–2.6] |       3.3 [3.3–8.4] |       3.4 [3.4–7.8] |       4.5 [4.4–4.7] |         1.45× |         2.06× |

Benos is the fastest of the five on the partial update. It is faster than
Svelte, Vue, and React on select, swap, and remove, and faster than React on
creating 10,000 rows (by 40%) and on clear. Against Solid, creating rows is
about 1.3× and clear 1.45×. Raw data is in
[`rp-7d-nine-2026-11-05.json`](./js-framework-benchmark/results/rp-7d-nine-2026-11-05.json)
and [`rp-7d-ab-2026-11-05.json`](./js-framework-benchmark/results/rp-7d-ab-2026-11-05.json).

### Sortable table: 0.7.1 against Phase 7, interleaved

The registry table and the handwritten Benos table, each at 0.7.1 and at
Phase 7, ran in the same rounds as the handwritten Solid table: two warmups,
seven rounds, order reversed every round.

| Columns | Rows |      Registry 0.7.1 |    Registry Phase 7 |   Handwritten 0.7.1 | Handwritten Phase 7 |               Solid | Registry 0.7.1 / Solid | Registry Phase 7 / Solid |
| ------: | ---: | ------------------: | ------------------: | ------------------: | ------------------: | ------------------: | ---------------------: | -----------------------: |
|       2 |   5k |  104.0 [98.8–174.0] |   98.7 [95.1–134.4] |  108.5 [99.3–128.2] |   99.0 [96.1–171.3] |    60.6 [56.4–86.7] |                  1.72× |                    1.63× |
|       2 |  10k | 227.5 [197.4–330.3] | 203.2 [184.2–276.4] | 215.0 [197.8–236.1] | 217.3 [180.9–231.1] | 122.7 [104.2–159.5] |                  1.85× |                    1.66× |
|       3 |   5k | 145.5 [138.1–170.7] | 127.8 [115.6–168.4] | 139.2 [128.4–168.6] | 124.5 [115.3–145.5] |    74.9 [71.0–91.9] |                  1.94× |                    1.71× |
|       3 |  10k | 296.6 [258.4–335.0] | 281.7 [246.2–365.5] | 262.3 [257.5–360.7] | 249.8 [232.9–354.7] | 153.2 [144.7–207.4] |                  1.94× |                    1.84× |
|       5 |   5k | 225.3 [207.1–268.7] | 216.7 [196.5–253.2] | 212.3 [202.7–237.7] | 210.2 [191.4–264.9] | 141.2 [124.8–154.0] |                  1.60× |                    1.53× |
|       5 |  10k | 476.1 [422.8–531.6] | 440.9 [401.7–514.8] | 480.1 [423.7–512.9] | 432.9 [389.1–475.7] | 277.2 [240.6–287.2] |                  1.72× |                    1.59× |
|       8 |   5k | 371.2 [333.9–402.4] | 375.3 [305.6–426.0] | 365.0 [339.0–484.2] | 349.2 [302.7–386.7] | 241.9 [212.3–254.4] |                  1.53× |                    1.55× |
|       8 |  10k | 770.9 [715.4–919.1] | 748.8 [698.7–908.5] | 781.4 [737.9–991.0] | 783.4 [683.3–853.2] | 489.0 [434.8–625.2] |                  1.58× |                    1.53× |

The geometric mean of Phase 7 / 0.7.1 over the eight mounts is 0.94 for the
registry table and 0.95 for the handwritten one; the table's spreads are wide,
so single cells are indicative. Sort is unchanged overall (geometric mean
1.00); one cell, 3 columns at 10k, moved from 1.10× to 1.29× Solid with
overlapping spreads. Raw data is in
[`rp-7d-table-ab-2026-11-05.json`](./js-framework-benchmark/results/rp-7d-table-ab-2026-11-05.json).

### Retained allocations per row

Heap-snapshot deltas per row after creating rows (`alloc-p1.mjs`).

| Build                     | Owners | Signals | Plain objects | Arrays | Closures | Retained JS objects | Retained JS bytes |
| ------------------------- | -----: | ------: | ------------: | -----: | -------: | ------------------: | ----------------: |
| Benos row, 0.7.1          |      4 |       1 |          53.0 |   16.0 |     25.0 |                95.5 |             3,408 |
| Benos row, Phase 7        |      1 |       0 |          40.0 |    8.0 |     18.0 |                67.5 |             2,477 |
| Solid row                 |      1 |       0 |          11.0 |    6.0 |      8.0 |                26.5 |               913 |
| Registry table row, 0.7.1 |      5 |       1 |          67.2 |   40.0 |     34.0 |               143.8 |             4,673 |
| Registry table row, Ph. 7 |      2 |       0 |          50.2 |   28.0 |     28.0 |               109.4 |             3,597 |
| Solid table row           |      1 |       0 |          24.1 |    6.0 |     12.0 |                43.8 |             1,504 |

A benchmark row retains 29% fewer objects and 27% fewer bytes than at 0.7.1;
it still retains 2.5× Solid's objects.

### Garbage collection

Main-thread collection in the profiling build, 0.7.1 and Phase 7 measured back
to back twice in one session (the two runs' medians):

| Workload        |         0.7.1 |       Phase 7 | Solid (2026-11-04) |
| --------------- | ------------: | ------------: | -----------------: |
| Create 1k       |     2.4 / 2.0 |     2.0 / 2.2 |                1.1 |
| Replace 1k      |     2.2 / 2.1 |     1.7 / 1.9 |                0.5 |
| Clear 1k        |     0.8 / 0.7 |     0.0 / 0.0 |                0.0 |
| Create 10k      | 138.9 / 139.2 |  101.5 / 94.3 |               39.1 |
| Replace 10k     |   14.9 / 14.5 |   18.5 / 18.1 |                2.7 |
| Table mount 5k  | 110.3 / 108.3 |   85.2 / 92.0 |                3.7 |
| Table mount 10k | 320.9 / 328.8 | 203.2 / 202.2 |               46.6 |

Collection fell by about 30% creating 10,000 rows and 37% mounting the
10,000-row table; replacing 10,000 rows collects about 3.6 ms more. GC numbers
taken in different sessions differ by more than these effects, which is why
only back-to-back runs are compared here.

### Kernel guard and sizes

`pnpm bench:guard` (median of seven harness runs, each five timed samples),
0.7.1 and Phase 7 back to back:

| Workload                            | 0.7.1 Benos (ms) | Phase 7 Benos (ms) | Phase 7 Preact (ms) | Phase 7 ratio |
| ----------------------------------- | ---------------: | -----------------: | ------------------: | ------------: |
| Signal read                         |             6.22 |               6.02 |                4.78 |         1.26× |
| 20-deep computed chain write + read |             6.52 |               6.19 |                3.96 |         1.57× |
| 200-effect fanout write             |             2.20 |               2.07 |                1.14 |         1.80× |
| Dynamic dependency switch           |             3.72 |               3.49 |                2.02 |         1.73× |
| Repeated equal write                |             0.73 |               0.70 |                0.65 |         1.06× |

The kernel stays under the 2× Preact guard on all five workloads; the shared
signal write path Phase 7 introduced did not slow it.

Package sizes, minified and gzipped: core 4,490 → 4,587 / 4,608 bytes; core
plus DOM 11,515 → 11,751 / 12,032 (the core + DOM cap was raised from 11,520
for this phase); hydrate 3,962 and server 7,688, unchanged. Application
bundles grow by the runtime's increase only, since generated code is
unchanged: the dashboard's JavaScript 43,002 → 43,220 bytes gzipped (+218), the
UI gallery's 85,163 → 85,443 (+280).

## 0.7.2 release comparison (2026-11-07)

The release build: `main` at `02a3ecc`, which is Phase 7 plus the three fixes
it found (benosjs/benos#33, #34, and #35). It is measured against the `v0.7.1`
tag and the other frameworks in the same rounds. Node 26.10.0, Chromium
153.0.8010.12, macOS arm64, production builds, two warmups and seven measured
rounds with the framework order rotated by round, Chrome trace click-to-paint.
Times are milliseconds, median [minimum–maximum].

This run did not meet the usual quiet-machine condition: another application
kept the one-minute load average between 3.6 and 6.6 throughout. The row
spreads stay narrow, and every 0.7.2 ÷ 0.7.1 ratio below agrees with the quiet
[Phase 7 run](#071-against-phase-7-interleaved) within two percentage points,
so the row medians are usable. The table's sort cells are not; see below.

### All frameworks

| Workload           |          0.7.1 (ms) |          0.7.2 (ms) |          Solid (ms) |         Svelte (ms) |            Vue (ms) |          React (ms) | 0.7.1 / Solid | 0.7.2 / Solid | 0.7.2 / 0.7.1 |
| ------------------ | ------------------: | ------------------: | ------------------: | ------------------: | ------------------: | ------------------: | ------------: | ------------: | ------------: |
| Create 1,000 rows  |    34.8 [34.1–35.5] |    33.7 [32.4–34.2] |    25.0 [24.5–27.2] |    27.9 [27.4–28.2] |    29.9 [29.3–31.2] |    29.8 [29.3–32.5] |         1.39× |         1.35× |          0.97 |
| Replace 1,000 rows |    36.5 [35.6–37.9] |    32.9 [31.7–34.3] |    25.9 [25.2–26.1] |    27.4 [27.0–29.1] |    29.5 [26.6–30.6] |    31.5 [30.5–32.8] |         1.41× |         1.27× |          0.90 |
| Update every 10th  |    12.9 [12.7–21.5] |    12.7 [12.6–13.7] |    13.7 [13.5–14.4] |    13.6 [13.2–23.2] |    24.6 [21.3–25.1] |    18.3 [17.7–20.4] |         0.94× |         0.93× |          0.99 |
| Select one row     |       1.3 [1.2–2.1] |       1.0 [1.0–1.2] |       0.9 [0.8–1.0] |      1.2 [1.2–22.2] |    19.0 [18.2–24.6] |       6.5 [5.4–7.8] |         1.48× |         1.20× |          0.81 |
| Swap rows          |      3.8 [3.7–12.9] |       3.6 [3.5–4.0] |       2.8 [2.7–2.8] |       4.2 [4.2–4.4] |    19.4 [18.3–25.7] |    28.2 [26.4–28.5] |         1.35× |         1.28× |          0.95 |
| Remove one row     |       4.7 [4.7–5.2] |       4.4 [4.3–4.5] |       4.2 [4.2–4.3] |       5.8 [5.8–6.0] |     20.8 [7.4–24.0] |      9.9 [9.0–10.9] |         1.12× |         1.05× |          0.94 |
| Create 10,000 rows | 325.1 [323.3–326.6] | 306.8 [303.3–311.5] | 237.8 [236.5–240.5] | 246.8 [245.2–253.2] | 263.8 [263.5–276.0] | 515.1 [497.6–555.8] |         1.37× |         1.29× |          0.94 |
| Append 1,000 rows  |    43.2 [42.9–45.4] |    41.9 [41.3–46.0] |    35.9 [35.3–37.7] |    37.0 [36.6–38.2] |    47.3 [40.7–49.0] |    43.0 [42.3–47.1] |         1.20× |         1.17× |          0.97 |
| Clear rows         |       5.2 [5.2–6.1] |       3.7 [1.8–4.1] |       2.5 [2.4–2.6] |       3.3 [3.3–3.4] |       4.6 [3.5–6.5] |       4.7 [4.5–6.9] |         2.09× |         1.47× |          0.70 |

0.7.2 is faster than 0.7.1 on all nine operations: clear by 30%, select by 19%,
replace by 10%, and creating 10,000 rows by 6% (geometric mean 0.90). Over the
nine operations, the geometric mean of each framework's time relative to Solid
is 1.21× for Benos 0.7.2 (1.34× for 0.7.1), 1.20× for Svelte, 2.28× for React,
and 2.57× for Vue. Benos is the fastest of the five on the partial update,
within 5% of Solid on remove, second to Solid on select and swap, and last of
the five on creating and replacing 1,000 rows.

### Sortable table: 0.7.1 against 0.7.2

The registry table at 0.7.1 and at 0.7.2 against the handwritten Solid table,
two warmups and seven rounds, order reversed every round. Initial render:

| Columns | Rows |          0.7.1 (ms) |           0.7.2 (ms) |          Solid (ms) | 0.7.1 / Solid | 0.7.2 / Solid | 0.7.2 / 0.7.1 |
| ------: | ---: | ------------------: | -------------------: | ------------------: | ------------: | ------------: | ------------: |
|       2 |   5k | 126.1 [119.2–147.5] |  118.0 [109.7–131.3] |    67.4 [64.2–86.2] |         1.87× |         1.75× |          0.94 |
|       2 |  10k | 272.1 [244.7–313.6] |  239.6 [212.8–260.2] | 139.2 [126.5–161.3] |         1.95× |         1.72× |          0.88 |
|       3 |   5k | 175.9 [166.6–242.7] |  163.8 [139.2–188.4] |   94.2 [91.9–115.1] |         1.87× |         1.74× |          0.93 |
|       3 |  10k | 346.0 [302.2–473.3] |  318.8 [290.7–336.3] | 173.6 [159.9–191.8] |         1.99× |         1.84× |          0.92 |
|       5 |   5k | 255.2 [228.7–319.7] |  253.7 [220.2–268.4] | 146.5 [140.8–242.9] |         1.74× |         1.73× |          0.99 |
|       5 |  10k | 554.6 [493.4–584.2] |  495.5 [432.3–528.1] | 318.7 [267.5–368.6] |         1.74× |         1.55× |          0.89 |
|       8 |   5k | 432.4 [423.0–520.8] |  420.1 [385.1–499.2] | 249.0 [241.6–270.8] |         1.74× |         1.69× |          0.97 |
|       8 |  10k | 882.4 [839.2–984.9] | 946.1 [779.6–1063.5] | 567.8 [526.2–653.7] |         1.55× |         1.67× |          1.07 |

The geometric mean of 0.7.2 / 0.7.1 over the eight mounts is 0.95, the same
gain the Phase 7 run measured. Sort:

| Columns | Rows |           0.7.1 (ms) |          0.7.2 (ms) |          Solid (ms) | 0.7.1 / Solid | 0.7.2 / Solid | 0.7.2 / 0.7.1 |
| ------: | ---: | -------------------: | ------------------: | ------------------: | ------------: | ------------: | ------------: |
|       2 |   5k |     77.9 [71.1–94.1] |    75.1 [73.4–81.4] |   67.6 [62.3–404.5] |         1.15× |         1.11× |          0.96 |
|       2 |  10k |  165.5 [146.0–364.8] | 155.1 [143.0–163.8] | 139.1 [129.0–238.3] |         1.19× |         1.12× |          0.94 |
|       3 |   5k |   107.3 [92.7–108.6] |  107.4 [86.7–140.9] |   96.3 [92.8–107.0] |         1.11× |         1.12× |          1.00 |
|       3 |  10k |  202.3 [184.1–256.3] | 284.8 [210.3–775.1] | 183.6 [176.2–202.0] |         1.10× |         1.55× |          1.41 |
|       5 |   5k |  151.6 [145.3–234.7] | 172.8 [150.1–378.7] | 142.8 [138.5–172.4] |         1.06× |         1.21× |          1.14 |
|       5 |  10k |  355.9 [325.3–625.8] | 405.1 [337.8–714.9] | 324.7 [291.3–349.4] |         1.10× |         1.25× |          1.14 |
|       8 |   5k |  289.7 [263.3–750.3] | 262.9 [252.2–471.5] | 264.5 [228.0–555.7] |         1.10× |         0.99× |          0.91 |
|       8 |  10k | 714.0 [558.3–1072.3] | 628.9 [546.8–821.4] | 535.6 [499.0–646.1] |         1.33× |         1.17× |          0.88 |

Sort spreads under this load reach 3–4× their medians, and the cells move in
both directions (geometric mean 1.04). The 3-column, 10,000-row cell is slower
again (1.10× → 1.55× Solid, spread 210–775 ms); it is the same cell that moved
1.10× → 1.29× in the quiet Phase 7 run with overlapping spreads.

**Quiet re-check of sort.** The same 0.7.1 and 0.7.2 table builds and Solid,
run twice more after the machine was quiet (one-minute load 2.35 at the
start), two warmups and seven rounds each. Sort:

| Columns | Rows |    Run 1: 0.7.1 (ms) |    Run 1: 0.7.2 (ms) | Run 1: 0.7.2 / 0.7.1 |    Run 2: 0.7.1 (ms) |   Run 2: 0.7.2 (ms) | Run 2: 0.7.2 / 0.7.1 |
| ------: | ---: | -------------------: | -------------------: | -------------------: | -------------------: | ------------------: | -------------------: |
|       2 |   5k |    80.9 [64.0–183.9] |     71.5 [67.5–94.0] |                 0.88 |    79.3 [63.9–145.3] |   84.3 [72.2–104.0] |                 1.06 |
|       2 |  10k |  149.6 [122.6–166.3] |  157.4 [130.9–301.0] |                 1.05 |  157.0 [135.6–187.4] | 179.5 [141.0–287.8] |                 1.14 |
|       3 |   5k |    90.3 [85.3–122.8] |    95.0 [83.1–132.8] |                 1.05 |    97.1 [85.4–128.1] |   97.4 [84.8–116.5] |                 1.00 |
|       3 |  10k |  180.8 [163.6–235.2] |  193.2 [166.9–662.8] |                 1.07 |  234.9 [204.9–615.1] | 194.6 [187.8–325.2] |                 0.83 |
|       5 |   5k |  139.5 [135.4–181.7] |  150.2 [135.2–219.5] |                 1.08 |  162.8 [149.4–229.3] | 180.3 [137.0–280.1] |                 1.11 |
|       5 |  10k |  364.6 [311.1–995.4] |  361.1 [290.4–446.7] |                 0.99 |  430.0 [278.2–717.7] | 360.5 [280.3–779.3] |                 0.84 |
|       8 |   5k |  244.9 [224.1–383.2] |  260.8 [221.6–355.9] |                 1.06 |  332.0 [268.4–614.2] | 287.0 [247.8–337.7] |                 0.86 |
|       8 |  10k | 552.2 [511.4–1203.7] | 552.6 [476.0–1104.2] |                 1.00 | 709.2 [556.8–1096.6] | 717.6 [512.7–927.0] |                 1.01 |

Over the eight cells, 0.7.2 / 0.7.1 is 1.02 (0.88–1.08) in the first run and
0.98 (0.83–1.14) in the second. The 3-column, 10,000-row cell measures 1.07
and then 0.83, so its 1.41 above was noise. Two cells are slower in both quiet
runs, with spreads that overlap 0.7.1's: 2 columns at 10k (1.05 and 1.14) and
5 columns at 5k (1.08 and 1.11; it was also 1.14 in the loaded run). Overall,
sort is unchanged. The mount ratio in the same runs is 0.91 and 0.96.

### What the fixes cost

Measured on 2026-11-06 in the same rounds as the builds before them:

- **#33 and #34:** `main` with both ÷ the Phase 7 build is 1.00 (0.95–1.05) on
  the table mount. With all three fixes (#35's first version), the nine row
  operations are 0.97 ÷ Phase 7 overall.
- **#35, first version:** ÷ `main` was 1.03–1.07 on the table mount in three
  runs, because every array output became a live range with its own getter.
  The merged version keeps live ranges only where a slot can change its nodes
  and measures 0.98–1.01 ÷ `main` in four runs; rows are unchanged (0.98 ÷
  Phase 7). See [the design checkpoint](../docs/checkpoints/portal-mount-design.md).

### Sizes

Minified and gzipped, 0.7.1 → 0.7.2 / cap: core 4,490 → 4,583 / 4,608; core
plus DOM 11,515 → 11,854 / 12,032; hydrate 3,962 → 3,962 / 4,096; server
7,688 → 7,696 / 8,448.

Raw data:
[`release-0.7.2-frameworks-2026-11-07.json`](./js-framework-benchmark/results/release-0.7.2-frameworks-2026-11-07.json),
[`release-0.7.2-table-2026-11-07.json`](./js-framework-benchmark/results/release-0.7.2-table-2026-11-07.json),
[`release-0.7.2-fixes-table-before-2026-11-06.json`](./js-framework-benchmark/results/release-0.7.2-fixes-table-before-2026-11-06.json),
[`release-0.7.2-fixes-table-after-2026-11-06.json`](./js-framework-benchmark/results/release-0.7.2-fixes-table-after-2026-11-06.json),
[`release-0.7.2-sort-check-r1-2026-11-07.json`](./js-framework-benchmark/results/release-0.7.2-sort-check-r1-2026-11-07.json),
and
[`release-0.7.2-sort-check-r2-2026-11-07.json`](./js-framework-benchmark/results/release-0.7.2-sort-check-r2-2026-11-07.json).

## Phase 9 scorecard v1 (2026-11-30)

[Phase 9](../docs/measure-plan.md) measured Benos against the current releases of Solid (2.0.4 and 1.9.20), Svelte 5.59.2, Vue 3.5.46, and React 19.3.1 with this repository's harnesses. It also measured against the official js-framework-benchmark entries, which are pinned to older versions. Checkpoints are in [`docs/checkpoints/cv-9d.md`](../docs/checkpoints/cv-9d.md).

**Setup:**

- Benos 0.7.3 (`main` `ae2802a` plus benchmark-only changes, commit `5cff4f8`).
- Node 26.10.0, Chromium / Chrome for Testing 153.0.8010.12, macOS arm64, production builds.
- Every run started with a one-minute load average below 3 and no other process above half a core. Each result file records its load at the start and end.
- All runs went one after another between 14:04 and 15:03.
- Times are milliseconds, median [minimum–maximum]. Bold is the fastest framework.

**Two ways to read row operations.** The two methods disagree, and the scorecard leads with the official driver.

- **This repository's harness** builds the same app in every framework at current versions, and measures click to first paint in a trace.
- **The official driver** runs the public leaderboard's entries, which are each framework's most tuned idiomatic code at older pinned versions. It measures with its own method.
- **Where they disagree:** in this harness, Svelte 5.59.2 and Vue take about 22 ms on select, swap, and remove, with a bimodal spread whose minimum is near 1 ms. The official driver doesn't show this for Svelte 5.42.1 or Vue 3.5.39.
- **Likely cause:** the update lands a frame after the first paint the trace finds. Vue showed the same pattern in every earlier record here; Svelte did not before 5.59. It has not been investigated.

#### Row operations, this repository's harness (`cv-9d-rows-2026-11-30.json`)

| Operation                  |          Benos 0.7.3 |          Solid 2.0.4 |            Solid 1.9.20 |       Svelte 5.59.2 |          Vue 3.5.46 |        React 19.3.1 | Benos ÷ fastest |
| -------------------------- | -------------------: | -------------------: | ----------------------: | ------------------: | ------------------: | ------------------: | --------------: |
| create rows                |     34.6 [32.6–36.6] |     27.8 [26.1–28.9] |    **25.6 [24.8–28.2]** |    28.7 [28.1–31.6] |    30.6 [29.7–32.7] |    30.5 [29.9–31.0] |           1.35× |
| replace all rows           |     33.6 [32.7–55.0] |     27.5 [26.4–31.5] |    **26.7 [25.1–33.8]** |    29.1 [26.5–34.4] |    27.7 [27.1–31.0] |    34.7 [31.9–38.1] |           1.26× |
| partial update             | **13.1 [12.7–16.9]** |     14.4 [14.0–26.6] |        14.8 [13.8–16.8] |    23.1 [13.9–26.7] |    24.5 [19.1–30.3] |    18.2 [17.6–22.7] |           1.00× |
| select row                 |        1.0 [1.0–6.0] |       1.3 [1.2–25.8] |       **0.9 [0.8–1.1]** |     22.0 [1.3–27.5] |    23.3 [16.7–26.5] |      5.7 [4.8–17.8] |           1.14× |
| swap rows                  |       3.8 [3.6–21.9] |       2.9 [2.8–21.7] |       **2.8 [2.8–3.4]** |     23.2 [4.6–26.4] |    24.6 [16.5–25.9] |    28.1 [26.7–36.4] |           1.35× |
| remove row                 |       4.8 [4.4–22.5] |       4.6 [4.4–25.0] |       **4.5 [4.2–7.3]** |     22.9 [6.2–25.8] |     25.1 [8.7–28.1] |      9.9 [9.3–18.6] |           1.07× |
| create many rows           |  309.9 [305.4–316.9] |  243.2 [241.6–252.6] | **239.8 [238.8–259.9]** | 257.3 [251.2–263.5] | 273.5 [270.3–285.3] | 508.8 [500.9–584.3] |           1.29× |
| append rows to large table |     42.9 [42.2–74.8] | **36.0 [35.6–48.5]** |        36.0 [35.3–81.4] |    46.5 [38.5–53.0] |    48.3 [41.2–58.1] |    45.9 [43.3–51.5] |           1.19× |
| clear rows                 |        3.8 [2.0–4.6] |        2.9 [2.0–7.8] |       **2.7 [2.5–6.6]** |       3.6 [3.1–7.1] |       4.0 [1.8–5.5] |      5.1 [4.5–17.2] |           1.43× |

Geometric mean ÷ Solid 1.9.20: Benos 0.7.3 1.21×, Solid 2.0.4 1.07×, Solid 1.9.20 1.00×, Svelte 5.59.2 2.49×, Vue 3.5.46 2.63×, React 19.3.1 2.23×.

Geometric mean ÷ Solid 2.0.4: Benos 0.7.3 1.13×, Solid 2.0.4 1.00×, Solid 1.9.20 0.93×, Svelte 5.59.2 2.32×, Vue 3.5.46 2.45×, React 19.3.1 2.08×.

Load average [2.89, 2.1, 1.67] → [3.65, 2.73, 1.99]; 2 warmups, 11 rounds; Chromium 153.0.8010.12; commit 5cff4f8.

#### Official js-framework-benchmark driver (`cv-9d-official/`)

| Benchmark              | Benos 0.7.3 | Solid 1.9.3 | Solid 2.0.0-rc.18 | Svelte 5.42.1 | Vue 3.5.39 | React 19.2.0 (hooks) | vanillajs |
| ---------------------- | ----------: | ----------: | ----------------: | ------------: | ---------: | -------------------: | --------: |
| 01 run1k               |       42.20 |   **30.00** |             30.60 |         31.40 |      33.50 |                35.60 |     27.70 |
| 02 replace1k           |       46.50 |   **34.10** |             34.40 |         35.00 |      38.50 |                43.00 |     30.30 |
| 03 update10th1k_x16    |       25.50 |   **18.90** |             20.40 |         20.40 |      24.50 |                26.20 |     20.30 |
| 04 select1k            |        9.90 |    **6.00** |              6.10 |          9.10 |       6.20 |                 9.70 |      5.10 |
| 05 swap1k              |       31.10 |   **23.50** |             24.40 |         24.10 |      27.10 |               145.40 |     20.10 |
| 06 remove-one-1k       |       18.10 |   **16.80** |             20.40 |         16.90 |      20.30 |                20.20 |     15.70 |
| 07 create10k           |      484.10 |  **359.30** |            364.90 |        464.70 |     490.20 |               565.40 |    431.90 |
| 08 create1k-after1k_x2 |       49.90 |   **35.40** |             40.40 |         37.10 |      47.00 |                41.50 |     33.60 |
| 09 clear1k_x8          |       20.20 |       17.20 |         **14.50** |         15.10 |      19.00 |                25.00 |     12.40 |
| 21 ready-memory        |        0.76 |    **0.60** |              0.74 |          0.67 |       0.87 |                 1.19 |      0.49 |
| 22 run-memory          |        4.50 |    **2.69** |              2.93 |          2.88 |       3.92 |                 4.44 |      1.87 |
| 25 run-clear-memory    |        1.05 |    **0.78** |              1.16 |          1.00 |       1.20 |                 1.99 |      0.65 |
| 41 size-uncompressed   |       34.80 |   **11.50** |             59.50 |         26.60 |      64.30 |               190.30 |     11.30 |
| 42 size-compressed     |       11.00 |    **4.50** |             20.30 |          9.70 |      23.30 |                51.40 |      2.50 |
| 43 first-paint         |      139.80 |   **50.70** |            181.10 |         91.60 |     164.90 |               349.50 |    110.20 |

CPU geometric mean (01–09) ÷ Solid 1.9.3: Benos 0.7.3 1.34×, Solid 1.9.3 1.00×, Solid 2.0.0-rc.18 1.04×, Svelte 5.42.1 1.09×, Vue 3.5.39 1.19×, React 19.2.0 (hooks) 1.60×, vanillajs 0.92×.

**Notes on the official run:**

- Benos's entry is [`js-framework-benchmark/official/keyed-benos`](./js-framework-benchmark/official/keyed-benos), with 15 iterations per CPU benchmark, headless.
- Memory is in MB. Sizes (41, 42) are in KB. 43 is first paint in ms.
- Upstream's active list includes memory cases 21, 22, and 25 only.
- **Benos is 5th of the six frameworks on CPU**, ahead of React only.
- Its entry pays on update (03) and select (04): it replaces row objects and reads one selection signal per row. The Solid entry keeps a signal per label and uses `createSelector`.

#### Sortable table (`cv-9d-table-2026-11-30.json`)

Geometric mean over 2/3/5/8 columns × 5k/10k rows, time ÷ Solid 1.9.20. Two warmups, seven rounds.

| Variant                         | Initial mount |      Sort |
| ------------------------------- | ------------: | --------: |
| React 19.3.1                    |     **0.94×** |     1.61× |
| Vue 3.5.46                      |         0.99× |     1.09× |
| Solid 1.9.20                    |         1.00× | **1.00×** |
| Solid 2.0.4                     |         1.06× |     1.00× |
| Svelte 5.59.2                   |         1.28× |     8.66× |
| Benos, handwritten              |         1.55× |     1.03× |
| Benos, registry `SortableTable` |         1.61× |     1.08× |

**Benos mounts the table slowest of the seven.** Sorting is close to Solid.

Svelte's sort is 8.7× because its keyed `{#each}` takes 2.6–4.2 s to reverse 10,000 rows. React's sort is 1.6× because it re-renders every row.

#### Server rendering (`results/cv-9d-ssr-1k-2026-11-30.json`, `results/cv-9d-ssr-5k-2026-11-30.json`)

`renderToString` of the `bench:ssr` page, two warmups and 15 interleaved rounds. All outputs are hydratable except Solid 1's hand-lowered page.

| Page                                           |         1k rows (ms) |         5k rows (ms) | HTML at 1k (bytes) |
| ---------------------------------------------- | -------------------: | -------------------: | -----------------: |
| Solid 1.9.20 (hand-lowered, no hydration keys) | **0.22** [0.19–5.60] | **1.03** [0.75–5.64] |             81,737 |
| Svelte 5.59.2                                  |     0.23 [0.21–0.49] |     1.29 [0.93–1.85] |             81,792 |
| Vue 3.5.46                                     |     0.33 [0.28–0.49] |     1.34 [0.91–5.16] |             81,753 |
| Solid 2.0.4                                    |     0.66 [0.55–1.36] |     3.94 [1.93–9.33] |             91,710 |
| React 19.3.1 `renderToString`                  |     0.96 [0.83–2.67] |    5.24 [4.20–15.08] |             81,754 |
| React 19.3.1 `renderToPipeableStream`          |     1.86 [1.62–3.00] |    8.81 [7.89–15.69] |             81,754 |
| **Benos 0.7.3**                                |     3.25 [2.94–5.19] |  20.51 [14.82–31.31] |            166,847 |

**Benos is the slowest server renderer of all seven columns.** It takes 14× the fastest hydratable renderer, Svelte, at 1k rows and 16× at 5k. Against Solid 2 it is 4.9× and 5.2×. Its HTML is 2.0× the others' size because of its 10,012 hydration comments.

The ssr runs started at a load average of 3.21 and 2.54. The first is slightly over the limit, because building the pages runs before the timing.

#### Streaming and hydration (`cv-9d-stream-2026-11-30.json`)

One page: a 100-row shell, a boundary whose 50 rows wait 300 ms on the server, and a counter button. One warmup and seven rounds. Medians in ms.

|                         |  Benos 0.7.3 |  Solid 2.0.4 | React 19.3.1 | Vue 3.5.46 |    Svelte 5.59.2 |
| ----------------------- | -----------: | -----------: | -----------: | ---------: | ---------------: |
| Streams                 | out of order | out of order | out of order |   in order | **not streamed** |
| First byte (server)     |          2.0 |          1.9 |          1.8 |    **1.5** |            303.8 |
| Shell visible           |          5.2 |          5.1 |      **4.7** |        4.8 |            315.2 |
| Data visible            |        310.8 |        306.0 |        307.7 |  **304.2** |            315.2 |
| Hydrated (button works) |     **16.5** |         18.1 |         25.0 |      322.9 |            339.5 |
| JS sent (gzip bytes)    |   **16,546** |       25,457 |       69,117 |     30,681 |           19,498 |
| HTML sent (bytes)       |       13,999 |       12,204 |        9,005 |  **7,858** |            7,866 |

**Benos hydrates first and ships the least JavaScript of the five.**

- Every page passed validation: the server's nodes were reused, each click counted once, and the client never loaded the data itself.
- Benos's page hoists its `<Suspense>` into a constant to work around the inline-boundary streaming bug found in CV-9b.
- Requests per second under load are not measured yet.

#### Memory (`cv-9d-memory-2026-11-30.json`)

JS heap after a forced GC, in MB. One warmup, five rounds.

| Case            | Benos | Solid 2 |   Solid 1 | Svelte |   Vue | React |
| --------------- | ----: | ------: | --------: | -----: | ----: | ----: |
| 21 ready        |  1.92 |    1.86 |  **1.79** |   1.90 |  2.00 |  2.22 |
| 22 run 1k       |  4.67 |    3.20 |  **2.93** |   3.44 |  4.03 |  4.12 |
| 23 update ×5    |  4.83 |    3.55 |  **3.14** |   3.73 |  4.20 |  5.61 |
| 25 run/clear ×5 |  2.35 |    2.31 |  **2.15** |   2.50 |  2.61 |  3.58 |
| 26 run 10k      | 26.67 |   13.06 | **10.76** |  13.95 | 19.68 | 17.65 |

**Benos uses the most memory of the six with 1,000 and 10,000 rows**, 2.5× Solid 1 at 10k.

#### Retained memory per row (`cv-9d-alloc-2026-11-30.json`)

Marginal cost per row between 1k and 10k rows; three rounds, identical counts in every round.

|                             |       Benos |     Solid 2 |    Solid 1 |     Svelte |        Vue |      React |
| --------------------------- | ----------: | ----------: | ---------: | ---------: | ---------: | ---------: |
| JS objects                  |        82.0 |    **27.0** |       31.9 |       38.3 |       46.9 |       39.6 |
| JS bytes                    |       2,511 |       1,132 |    **904** |      1,200 |      1,821 |      1,567 |
| Closures / objects / arrays | 18 / 40 / 8 | 10 / 11 / 0 | 8 / 11 / 6 | 6 / 14 / 8 | 4 / 21 / 7 | 2 / 23 / 2 |
| DOM nodes                   |          12 |          10 |         10 |         10 |         10 |         10 |
| Other native objects        |       133.8 |       113.8 |      113.8 |  **112.8** |      123.8 |      123.8 |

Benos retains 3.0× Solid 2's JS objects per row. It also keeps 2 extra comment nodes per row and native `NodeList` data that no other framework has; see CV-9b.

#### Startup (`cv-9d-startup-2026-11-30.json`)

Lighthouse 13.6.0 with its default mobile simulation, three rounds.

|                             | Benos |   Solid 2 |   Solid 1 | Svelte |   Vue |   React |
| --------------------------- | ----: | --------: | --------: | -----: | ----: | ------: |
| 31 time to interactive (ms) | 753.8 | **751.8** |     752.1 |  752.3 | 752.3 |   752.0 |
| 32 script bootup (ms)       |   9.0 |       8.7 |       9.5 |    9.4 |  32.2 | **7.4** |
| 33 main-thread work (ms)    | 177.6 |     190.4 | **140.3** |  200.6 | 165.8 |   278.8 |
| 34 total byte weight (KiB)  |  37.0 |      43.2 |  **17.2** |   56.3 |  66.5 |   219.1 |

Time to interactive is set by the simulated network and is the same for all six.

#### Bundle size (`cv-9d-sizes-2026-11-30.json`)

The main JS chunk in bytes, gzip -9. The results are identical to CV-9b's builds.

| App           |  Benos | Solid 2 |   Solid 1 | Svelte |    Vue |  React |
| ------------- | -----: | ------: | --------: | -----: | -----: | -----: |
| Hello world   | 11,464 |  14,073 | **5,066** | 17,474 | 25,990 | 68,821 |
| Row benchmark | 12,544 |  17,580 | **6,605** | 21,660 | 26,510 | 69,526 |

#### Signals kernel (`results/cv-9d-kernel-{1..5}-2026-11-30.json`)

The median of five `bench:compare` runs, in ms. Benos is compared with Preact Signals 1.14.5, Alien Signals 3.2.1, Solid 1.9.20's core, and Solid 2.0.4's `@solidjs/signals`.

| Workload                  | Benos |   Preact |    Alien | Solid 1 | Solid 2 | Benos ÷ fastest |
| ------------------------- | ----: | -------: | -------: | ------: | ------: | --------------: |
| 1,000,000 signal reads    |  6.04 | **4.81** |     8.37 |    5.90 |    8.44 |           1.26× |
| 20-deep computed chain    |  7.65 | **4.44** |     4.67 |   25.44 |   31.38 |           1.72× |
| 200-effect fanout         |  2.12 | **1.14** |     1.22 |    3.73 |    6.86 |           1.86× |
| Dynamic dependency switch |  3.58 |     2.44 | **2.32** |    8.78 |   13.82 |           1.54× |
| Repeated equal write      |  0.72 | **0.68** |     0.89 |    0.83 |    2.04 |           1.06× |

Benos's core is faster than Solid 2's on all five workloads (0.24–0.72×) and faster than Solid 1's on four. It is 1.06–1.86× Preact.

The Solid 2 adapter flushes synchronously after each write, which is not Solid 2's default batching (see CV-9a).

#### Where Benos stands

- **Leads:**
  - Hydrating a streamed page, both speed and JS shipped.
  - Its reactive core against both Solid cores.
  - Partial update in this harness.
  - Second-smallest bundles of the six current releases.
- **Close:**
  - Sorting the table (1.08× Solid).
  - Remove and select in this harness (1.07× and 1.14× the fastest).
  - Third-smallest compressed size on the official entries.
- **Trails:**
  - **Server rendering:** 14–16× the fastest, last of seven.
  - **Memory per row:** 3× Solid 2's objects, the most memory at 1k and 10k rows.
  - **Table mount:** last of seven.
  - **Creating rows:** last of six at 1k rows in both harnesses.
  - **The official CPU geomean:** 1.34× Solid, 5th of 6.

## Benos Start against SvelteKit and SolidStart (Phase 13, 2026-12-17)

`node benchmarks/start/bench.mjs` (`pnpm bench:start`) builds nothing by
default (pass `--build`); each app in `benchmarks/start/<app>` is installed
on its own with `pnpm install --ignore-workspace`. The page is `/items`:
1,000 rows from a server loader plus a counter, the same in each framework,
production builds on each framework's Node server. Two warmups, seven
interleaved rounds with the order rotated; median [min–max]. JS shipped is
the gzip size of every script and module preload the page's HTML references.
**Loaded machine** (load average 3.1 on 8 cores; other sessions were
running), so the ratios are indicative. Raw file:
`benchmarks/results/start-2026-12-17.json`.

| Framework   | Version | First byte (ms)  | Requests/s    | HTML (gzip) | JS shipped (gzip)  |
| ----------- | ------- | ---------------- | ------------- | ----------- | ------------------ |
| Benos Start | 0.8.1   | 1.49 [1.43–2.17] | 535 [464–558] | 14,991 B    | 25,213 B (3 files) |
| SvelteKit   | 3.5.3   | 1.42 [1.29–2.23] | 950 [783–977] | 13,858 B    | 36,081 B (9 files) |
| SolidStart  | 2.2.5   | 1.65 [1.27–1.72] | 783 [740–807] | 20,969 B    | 35,546 B (3 files) |

Benos Start ships the least JavaScript (0.70× SvelteKit) and matches first
byte, but serves 0.56× SvelteKit's requests per second: the page render is
the Phase 10 server renderer, whose `renderToString` is still 4–6× the
fastest (scorecard S7, moved to Phase 11). Next.js, Nuxt, and Lighthouse
scores were not measured.

## Phase 11: compiled components (2026-12-18)

[Phase 11](../docs/Benos-final-version.md#phase-11--compiled-components-rows-tables-and-the-kernel) removed the per-binding and per-row records a compiled row created ([design](../docs/architecture/performance.md#phase-11-design--compiled-components-2026-12-18), checkpoints [CC-11a](../docs/checkpoints/cc-11a.md)–[CC-11d](../docs/checkpoints/cc-11d.md)). Every figure below compares `main`'s saved build (`benos@main`) with this branch's (`benos@final`) and the competitors in the same interleaved rounds. Node 26.10.0, Chromium 153.0.8010.12, macOS arm64. **Loaded machine** (one-minute load 5–24; each file records its own), so the ratios are indicative.

**New tools:**

- A tagged adapter (`benos@main`, `table-benos@main`) is a saved build in `dist/<name>`, never rebuilt by `run.mjs`, `run-table.mjs`, `alloc-rows.mjs`, or `run-memory.mjs`. Build one from another commit with `JFB_FRAMEWORK=benos@main pnpm exec vite build --config vite.config.mjs`.
- `cpu-rows.mjs [adapter] [button] [cycles]`: a CPU profile of create-and-clear cycles, self time per function, from an unminified build (`JFB_SOURCE=1` builds Benos from its TypeScript sources).
- `JFB_MEASURE=sync` (existing): click to the DOM settled and laid out, without the frame; far less bimodal than the trace on a loaded machine.
- `ssr-ab.mjs <dir> [rows]` compares whole stacks when `<dir>` holds saved `compiler`, `core`, `dom`, and `server` dist folders.
- `compare-kernel.mjs` adds a column for `KERNEL_BASE_CORE=<saved core dist>`.

#### Row operations (`cc-11d-rows-2026-12-18.json`, trace, 2 + 11 rounds)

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

Geometric mean ÷ the fastest per operation: Benos `main` 1.21×, Benos Phase 11 1.11×, Solid 2 1.08×, Solid 1 1.00×, Svelte 1.60×, Vue 2.58×, React 2.28×. The synchronous harness (`cc-11d-rows-sync-2026-12-18.json`, 3 + 15 rounds) gives `main` 1.27×, Phase 11 1.16×, Solid 2 1.10×.

#### Sortable table (`cc-11d-table-2026-12-18.json`)

Geometric mean over 2/3/5/8 columns × 5k/10k rows, ÷ Solid 1, 2 + 7 rounds: mount — React 0.99×, Solid 1 1.00×, Vue 1.03×, Solid 2 1.12×, **Benos registry 1.37× (`main` 1.68×)**, Benos handwritten 1.42×, Svelte 1.44×; sort — Solid 1 1.00×, Benos handwritten 1.03×, Benos registry 1.07× (`main` 1.08×), Vue 1.07×, Solid 2 1.13×, React 1.56×, Svelte 8.94×.

#### Memory and retained objects (`cc-11d-memory-2026-12-18.json`, `cc-11d-alloc-2026-12-18.json`)

| Case (MB)       | Benos Phase 11 | Benos CV-9d | Solid 2 |   Solid 1 | Svelte |   Vue | React |
| --------------- | -------------: | ----------: | ------: | --------: | -----: | ----: | ----: |
| 21 ready        |           1.92 |        1.92 |    1.86 |  **1.79** |   1.90 |  2.00 |  2.22 |
| 22 run 1k       |           3.91 |        4.67 |    3.20 |  **2.93** |   3.44 |  4.03 |  4.12 |
| 23 update ×5    |           4.11 |        4.83 |    3.55 |  **3.14** |   3.73 |  4.20 |  5.61 |
| 25 run/clear ×5 |           2.37 |        2.35 |    2.31 |  **2.15** |   2.50 |  2.61 |  3.58 |
| 26 run 10k      |          19.37 |       26.67 |   13.06 | **10.77** |  13.95 | 19.68 | 17.65 |

Retained per row: Benos `main` 82.0 JS objects (2,511 B), Phase 11 54.0 (1,771 B); Solid 2 26.9 (1,135 B), Solid 1 31.9 (904 B), Svelte 38.3 (1,200 B), Vue 46.9 (1,817 B). The 20 `NodeList`s per row that only Benos kept are gone (113.8 other native objects, Solid's figure).

#### Server rendering (`benchmarks/results/cc-11d-ssr-{1k,5k}-2026-12-18.json`, 2 + 15 rounds)

| Page                                           | 1k rows (ms) | 5k rows (ms) |
| ---------------------------------------------- | -----------: | -----------: |
| Solid 1.9.20 (hand-lowered, no hydration keys) |     **0.27** |     **1.04** |
| Svelte 5.59.2                                  |         0.30 |         1.15 |
| Vue 3.5.46                                     |         0.32 |         1.17 |
| Solid 2.0.4                                    |         0.71 |         2.73 |
| **Benos Phase 11**                             |         0.72 |         3.30 |
| React 19.3.1 `renderToString`                  |         1.13 |         5.46 |
| React 19.3.1 `renderToPipeableStream`          |         1.99 |         9.73 |

2.4× (1k) and 2.9× (5k) the fastest hydratable renderer, from 4.3× and 5.9× at SR-10e; `ssr-ab.mjs` against `main`'s whole stack in the same session: 0.83× and 0.78×, HTML identical.

#### Kernel and sizes

`compare-kernel.mjs` against `main`'s core, three runs: unchanged within ±3%; `guard-kernel.mjs` 1.06–1.82× Preact. Sizes (minified + gzip): core 4,699 B (4,583 on `main`), core + DOM 12,813 B (11,854), server 9,290 B (8,906), hydrate 4,048 B (unchanged); the row app's main chunk 13,591 B gzip -9 (12,559).

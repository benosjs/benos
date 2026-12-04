# js-framework-benchmark integration

This directory adapts the official [js-framework-benchmark](https://github.com/krausest/js-framework-benchmark) CPU workload IDs `01` through `09` for Benos and four reference frameworks. Solid is measured twice, as Solid 2 and Solid 1. The operation definitions and row counts follow the upstream benchmark: create 1,000 rows, replace 1,000, update every tenth row, select, swap, remove, create 10,000, append 1,000, and clear.

The local runner builds every app with Vite in production mode, starts one server per adapter, and interleaves the frameworks round by round for each operation. It measures the same native click-to-paint boundary in Chromium for every adapter. It records a trace and reports the first post-click `Paint`/`PrePaint`, with explicit `Commit`/`Layout` fallback when those markers are absent. Each result includes the median and its observed minimum/maximum spread. It uses two warmups and three measured samples per operation by default (`JFB_WARMUPS` and `JFB_ROUNDS` can override these). Results are local engineering measurements, not official js-framework-benchmark leaderboard results. The official driver uses more iterations, tracing cases, memory cases, and startup/Lighthouse cases; this adapter intentionally keeps the first integration reproducible in the repository. The Phase 5b checkpoint uses two warmups and seven measured samples, with deterministic labels and keys for cross-framework comparability.

Run from the repository root after building the Benos production packages:

```sh
pnpm bench:jfb
```

For an isolated install and direct run:

```sh
pnpm --dir benchmarks/js-framework-benchmark install --frozen-lockfile --ignore-workspace
pnpm --dir benchmarks/js-framework-benchmark bench
```

The benchmark uses pinned framework versions in `package.json` and writes the raw report to `results/latest.json`. It does not modify the root package dependencies. Every report records the framework and toolchain versions, the commit, and the machine's load average at the start and end.

## Solid 2

Solid 2 renamed its packages (`@solidjs/web`, `@solidjs/vite-plugin`, `@solidjs/signals`), and its `solid-js` would replace Solid 1's in a shared install. Its adapters therefore live in [`solid2/`](./solid2), with their own `package.json`, lockfile, and Vite config:

- `solid2/src/main-solid2.jsx` and `solid2/src/table-solid2.tsx` are the Solid 1 adapters ported to Solid 2. `batch` is gone, because Solid 2 batches writes until the next microtask. The renderer import moved to `@solidjs/web`.
- `solid2/ssr/page.jsx` is the `bench:ssr` page, compiled by Solid's Vite plugin in server mode with hydration keys (`vite.ssr.config.mjs`).
- The root `bench:compare` script measures Solid 2's reactive core from `solid2/node_modules/@solidjs/signals` when it is installed. Its adapter calls `flush()` after each write, because those workloads read immediately after writing.

`frameworks.mjs` tells `run.mjs` and `run-table.mjs` where each adapter is built. Install both directories before running:

```sh
pnpm --dir benchmarks/js-framework-benchmark install --frozen-lockfile --ignore-workspace
pnpm --dir benchmarks/js-framework-benchmark/solid2 install --frozen-lockfile --ignore-workspace
```

`JFB_FRAMEWORKS` (comma-separated) limits a run to some adapters. `JFB_WARMUPS` and `JFB_ROUNDS` apply to `run-table.mjs` as well. `node check-adapters.mjs` builds every row adapter and confirms that each renders the same rows, cell text, and selection after every operation.

## Sortable tables

`run-table.mjs` measures the sortable table in seven variants: the Benos registry component, handwritten Benos, Solid 2, Solid 1, Svelte 5 (runes), Vue 3 (`<script setup>`), and React 19. It covers 2, 3, 5, and 8 columns at 5,000 and 10,000 rows, timing the initial mount and a sort by header click. The adapters share `src/table-data.ts`, `src/table-model.ts`, and the markup of `src/table-solid.tsx`. Svelte's keyed `{#each}` is much slower than the others when the sort fully reverses a long list, because of its keyed update algorithm, not the adapter.

## Streaming and hydration

`stream/run-stream.mjs` serves one page per framework on ports 4350–4354. The page has a 100-row shell, a boundary whose 50 rows wait on 300 ms of server data, and a counter button. In rotated rounds it measures first byte, the shell, the data, and the full response on the server side. In Chromium it measures when the shell and data become visible, when hydration finishes (the button works), and how much JS was sent. It also checks that every page hydrates in place without a client-side data load.

Each framework uses its most direct equivalent: Benos `renderToStream`, Solid 2 `renderToStream` with `Loading`, React `renderToPipeableStream` with `use()`, and Vue `renderToNodeStream`. Vue's stream is in order and cannot send a fallback first. Svelte 5.59.2 cannot stream from `svelte/server`, so its page is rendered after the data and labelled as not streamed. The sources record where an equivalent is not exact.

## Retained memory per row and bundle sizes

`alloc-rows.mjs` takes V8 heap snapshots before and after creating 1,000 and 10,000 rows in each row adapter. It reports the retained JS objects and bytes per row by kind (closures, objects, arrays, other), with DOM nodes and other native objects counted separately. It also reports the marginal cost per row between 1,000 and 10,000 rows. `sizes.mjs` builds every row app and every `hello-*` app (a minimal counter in each framework) and reports the main chunk minified, gzip -9, and brotli.

## Memory and startup

`run-memory.mjs` and `run-startup.mjs` cover the official memory and startup cases for the six row adapters (`benos`, `solid2`, `solid`, `svelte`, `vue`, `react`). Like `run.mjs`, they build every adapter (skip with `--no-build`), interleave the adapters in each round, and rotate the order every round. Each report records versions, commit, and load average from `frameworks.mjs`. `JFB_FRAMEWORKS` limits a run to some adapters.

### Memory (`run-memory.mjs`)

The steps and row checks follow the webdriver-ts memory cases upstream:

| ID                    | Measured after                                                                                                    |
| --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `21_ready-memory`     | page load (no rows)                                                                                               |
| `22_run-memory`       | creating 1,000 rows                                                                                               |
| `23_update5-memory`   | creating 1,000 rows, then clicking "update every 10th row" 5 times (row 1 ends with five ` !!!`, row 2 with none) |
| `25_run-clear-memory` | creating and clearing 1,000 rows 5 times (row 1,000 has id `1000 × cycle`, then 0 rows)                           |
| `26_run-10k-memory`   | creating 10,000 rows                                                                                              |

Every sample uses a fresh page in its own browser context. After the steps, the runner waits two animation frames, forces a full garbage collection with the DevTools protocol (`HeapProfiler.collectGarbage`), waits 40 ms, and reads `JSHeapUsedSize` from `Performance.getMetrics`. That is the used size of the page's main-thread V8 heap, reported in MB (bytes / 1024 / 1024) as median, minimum, maximum, and samples. Each case also records `performance.measureUserAgentSpecificMemory()` as `userAgentSpecificMemory`. The server sends COOP/COEP headers so the page is cross-origin isolated, and Chromium runs with `ForceEagerMeasureMemory` so the measurement resolves right away. `JFB_WARMUPS` (default 1) and `JFB_ROUNDS` (default 5) set the rounds. `JFB_BENCHMARKS` selects cases, and `JFB_MEMORY_OUTPUT` sets the report path (default `results/memory-latest.json`). Servers use ports 4360–4365.

Differences from the official driver:

- The official Puppeteer driver forces GC with `window.gc({type:'major',execution:'sync',flavor:'last-resort'})`. It then reads `performance.measureUserAgentSpecificMemory()`, which counts DOM memory as well as the JS heap. Here the primary value is the JS heap alone, and the official metric is the secondary `userAgentSpecificMemory`. Older official drivers read `JSHeapUsedSize`, as this runner does.
- Cases 23 and 26 are commented out of the official active list. They are measured here with their upstream definitions.
- Clicks go through Playwright, not Puppeteer, in Playwright's Chromium build (full Chromium in new headless mode, because the headless shell lacks `measureUserAgentSpecificMemory()`). Each case gets one warmup round and five measured samples, and the official batching is not used.

### Startup (`run-startup.mjs`)

Each sample starts a fresh Playwright Chromium (`--headless=new`, empty profile, `--remote-debugging-port`) and runs Lighthouse 13 against the adapter. It uses only the performance category and Lighthouse's default settings, as the official runner does: mobile form factor and simulated throttling (150 ms RTT, about 1.6 Mbps, 4× CPU slowdown). Each value is the audit's `numericValue`:

| ID                          | Lighthouse audit                                                                                                                          | Unit |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| `31_startup-ci`             | `interactive` (consistently interactive / time to interactive)                                                                            | ms   |
| `32_startup-bt`             | `bootup-time` (script parse, compile and evaluation, counting only scripts with at least 50 ms of main-thread time, CPU slowdown applied) | ms   |
| `33_startup-mainthreadcost` | `mainthread-work-breakdown` (all main-thread work, including style and layout, CPU slowdown applied)                                      | ms   |
| `34_startup-totalbytes`     | `total-byte-weight` / 1024                                                                                                                | KiB  |

`JFB_STARTUP_ROUNDS` (default 3) sets the rounds. `JFB_STARTUP_OUTPUT` sets the report path (default `results/startup-latest.json`). The static server listens on port 4366 and Chromium's debugging port is 4367. Each sample checks that the adapter's script and stylesheet loaded with status 200.

Differences from the official driver:

- Upstream's current `34_startup-interactive` reads the same `interactive` audit as `31`, so it is not repeated. `34_startup-totalbytes` is the total-byte-weight case from earlier upstream versions.
- The official driver runs Lighthouse once per framework. Here there are several rotated rounds with median, minimum, and maximum.
- The adapters are served uncompressed by `node:http`, so total byte weight is the uncompressed size. Chromium is Playwright's build, not the official driver's Chrome.

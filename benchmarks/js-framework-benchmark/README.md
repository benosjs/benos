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

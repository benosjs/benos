# CV-9a — Upgrade and port the existing benchmarks

**Status:** Phase 9 step 9a, done 2026-11-30 on `bench/current-versions` in the `benos-measure` checkout.

The user approved the brief and this step with "Approve, start 9a", answering "Approve the Phase 9 brief and start CV-9a with the recommended choices?". The recommended choices it accepted:

- keep a Solid 1.9.20 column next to Solid 2
- include the official driver in 9c
- commit each checkpoint locally

CV-0 is committed locally as `a58f45d`. Nothing is pushed.

**What changed:** no framework code. Nothing under `packages/` changed; the step touched `benchmarks/`, the root `package.json` and lockfile (benchmark scripts and two benchmark-only dev dependencies), and documentation.

**No timings in this checkpoint are results.** The one-minute load average was 14–18 throughout, far above the protocol's limit of 3. The smoke runs below only prove that every adapter builds, runs, and checks out. Bundle sizes don't depend on load, so §3 reports them as measured.

## 1. Versions

| Package                       | Before (2026-11-07) | Now                                           |
| ----------------------------- | ------------------- | --------------------------------------------- |
| svelte                        | 5.57.1              | 5.59.2                                        |
| @sveltejs/vite-plugin-svelte  | 7.3.1               | 7.3.2                                         |
| vue                           | 3.5.43              | 3.5.46                                        |
| @vitejs/plugin-vue            | 6.0.9               | 6.0.11                                        |
| react, react-dom              | 19.3.0              | 19.3.1                                        |
| solid-js (Solid 1)            | 1.9.15              | 1.9.20, in the benchmark package and the root |
| vite-plugin-solid (Solid 1)   | 2.11.14             | 2.11.17                                       |
| Vite used to build the apps   | root's 8.3.5        | the benchmark package's own 8.4.0             |
| solid-js (Solid 2)            | —                   | 2.0.4                                         |
| @solidjs/web                  | —                   | 2.0.4                                         |
| @solidjs/signals              | —                   | 2.0.4                                         |
| @solidjs/vite-plugin          | —                   | 3.0.1                                         |
| @preact/signals-core (kernel) | 1.14.4              | 1.14.5                                        |
| alien-signals (kernel)        | 3.2.1               | 3.2.1 (current)                               |
| Benos                         | 0.7.2 runtime       | 0.7.3 (`main` at `ae2802a`; same runtime)     |

Two notes on the table:

- The benchmark apps used to be built by the root's Vite (8.3.5), even though the benchmark package pinned its own Vite. `run.mjs` now builds with the benchmark package's own Vite, so the pinned version is the one that runs.
- `@preact/signals-core` is the peer that the CI kernel guard (`pnpm bench:guard`) compares Benos against. Updating it to 1.14.5 changes the guard's reference by one patch release.

## 2. What was built

### Solid 2 adapters (`benchmarks/js-framework-benchmark/solid2/`)

A separate package with its own lockfile. Solid 2's `solid-js` would replace Solid 1's in a shared install, and both are measured in the same rounds.

| File                   | What it is                                                                                                             |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `src/main-solid2.jsx`  | `src/main-solid.jsx` ported to Solid 2: imports from `@solidjs/web`, no `batch`                                        |
| `src/table-solid2.tsx` | `src/table-solid.tsx` with the renderer import moved; the shared table data and model are imported unchanged           |
| `ssr/page.jsx`         | the `bench:ssr` page, written in Solid 2 and compiled by `@solidjs/vite-plugin` in server mode (`vite.ssr.config.mjs`) |
| `vite.config.mjs`      | client builds, written to `../dist/solid2` and `../dist/table-solid2`                                                  |

### Runners

- **`frameworks.mjs`** (new): where each adapter is built, plus the metadata every result file now records. That metadata is every framework and toolchain version, the commit (marked when there are uncommitted changes), and the load average at the start and end.
- **`run.mjs`**: measures six adapters (`benos`, `solid2`, `solid`, `svelte`, `vue`, `react`). `JFB_FRAMEWORKS` narrows the set.
- **`run-table.mjs`**: adds `table-solid2`. `JFB_WARMUPS`, `JFB_ROUNDS`, and `JFB_FRAMEWORKS` are honored.
  - It passes `--bypass-lock` to `vite preview`, because Vite 8.4 refuses a second preview of one project and this runner previews four builds at once. That lock made the first two smoke runs fail with "server did not start".
  - When a round throws, the runner no longer hangs waiting for servers that have already exited, so the real error is printed.
- **`check-adapters.mjs`** (new): drives every row adapter through run, update, select, swap, remove, append, clear, and create 10k. After each step it compares the row count, a hash of all cell text, and the selected row against Benos.
- **`benchmarks/ssr.mjs`**: renders Benos, Solid 2, and Solid 1 in interleaved rounds with the order rotated (it used to run them back to back). It reports median, min–max, and HTML size; `SSR_OUTPUT` writes JSON.
- **`benchmarks/compare-kernel.mjs`**: adds Solid 2's reactive core from `solid2/node_modules/@solidjs/signals` when it is installed. CI does not install it, so the import is optional and the guard is unaffected.
- **Root scripts**: `bench:jfb`, `bench:table`, and `bench:ssr` install `solid2/` first.

## 3. Bundle sizes (measured 2026-11-30; not affected by load)

These are the main JS chunks of the same apps, from today's builds, gzip -9. Sizes on 2026-11-29 were measured at the old pins.

| App                   | 2026-11-29 (old pins) | 2026-11-30 (current versions) | ÷ Solid 1 |
| --------------------- | --------------------: | ----------------------------: | --------: |
| Solid 1               |        6,413 (1.9.15) |                6,623 (1.9.20) |     1.00× |
| **Benos 0.7.3**       |                12,559 |                        12,562 |     1.90× |
| Solid 2               |                     — |                17,598 (2.0.4) |     2.66× |
| Svelte                |       17,643 (5.57.1) |               21,678 (5.59.2) |     3.27× |
| Vue                   |       25,706 (3.5.43) |               26,528 (3.5.46) |     4.01× |
| React                 |       69,543 (19.3.0) |               69,544 (19.3.1) |    10.50× |
| Table: Solid 1        |                 6,573 |                         6,773 |     1.00× |
| Table: Benos registry |                13,308 |                        13,306 |     1.96× |
| Table: Solid 2        |                     — |                        17,811 |     2.63× |

**Two surprises, to confirm in 9b:**

1. **Solid 2's app is 2.7× Solid 1's.** Its production bundle contains none of Solid's development-only diagnostics, so this is not a development build. The likely cause is that Solid 2's core carries async, transitions, projections, and stores. If this holds, Benos is the second-smallest app of the six, smaller than Solid 2, Svelte, Vue, and React.
2. **Svelte's app grew by 4 KB** between 5.57.1 and 5.59.2. 9b will build both versions to confirm, and check that nothing development-only slipped in.

## 4. Equivalence checks

- **Rows (`check-adapters.mjs`):** all six adapters render identical rows, cell text, and selection after every one of the eight steps. The final line was "All 6 adapters render the same rows after every step."
- **Server page:** all three pages render 1,000 rows. HTML sizes:
  - Benos: 166,847 B, with hydration markers.
  - Solid 2: 91,710 B, with hydration keys (`_hk`) and text markers.
  - Solid 1: 81,737 B, hand-lowered with no hydration keys.
- **Kernel:** all five libraries return the same checksums and effect run counts on all five workloads. The harness throws otherwise.
- **Table:** the runner checks that each page rendered the requested rows and columns, and that sorting puts "Member 1" first. The smoke run passed for all four variants (§5).

## 5. Smoke runs (not results: load average 14–18)

- **Rows:** two warmups and three rounds, all six adapters and nine operations, finished without error. File: `cv9a-smoke-rows.json` in the session scratchpad; not committed.
- **Table:** one warmup and two rounds, all four variants and eight cells, finished without error.
- **Server and kernel:** ran several times while porting.

One signal from the server smoke runs is worth stating, even though it is not a result.

- Measured against **hydratable** Solid 2, Benos's `renderToString` ran about **5–7×** slower.
- Measured against the hand-lowered, **non-hydratable** Solid 1 page that every earlier record used, it ran about **17–20×** slower.

So part of the "17–23× Solid" gap in the records comes from comparing hydratable output with non-hydratable output. 9d will measure this properly. The Phase 10 brief (in `benos-server-speed`) reached the same conclusion independently.

## 6. Solid 2 decisions taken in this step

These follow Solid 2's own documentation (`solid-js/CHEATSHEET.md`). Each can be changed.

1. **No explicit `flush()` in the row adapter's handlers.** Solid 2 batches writes until the next microtask, and the click-to-paint boundary includes that microtask. An idiomatic Solid 2 app doesn't flush in a click handler.
2. **The kernel adapter calls `flush()` after every write.** These five workloads read right after writing, and without a flush Solid 2 returns the previous value. This measures Solid 2 forced into synchronous updates, which is not its default mode. A batched variant would favor it, and could be added in 9b.
3. **Effects in the kernel use `createRenderEffect(fn, () => {})`**, putting the side effect in the compute phase. That matches the Solid 1 adapter's single-function effect. Solid 2's two-phase effect would need a different workload shape.
4. **The server page is compiled with `ssr: true`**, which gives hydratable output, the like-for-like comparison with Benos's hydratable output. The hand-lowered Solid 1 page stays as a third column, so it can be compared with earlier records.

## 7. Checks

- `pnpm lint` (ESLint and Prettier on the whole repository): passed.
- `pnpm exec vitest run benchmarks` (the guard's tests): 3/3 passed.
- `compare-kernel.mjs --json` still produces the `Preact Signals` and `Benos` columns that `guard-kernel.mjs` reads by name.
- `pnpm install --frozen-lockfile` at the root is consistent with the updated lockfile.
- Table smoke run: passed, with all four variants × 8 cells × 3 rounds (96 rows logged, every row and sort check passed). Load average 15.4 at the start and 16.2 at the end.

**Not done here (by design):** Svelte, Vue, and React tables and servers; memory; startup; hydration; and hello world. Those are 9b.

## 8. Decisions for you

1. **Approve CV-9a and start 9b** (table, server, streaming, hydration, memory, startup, allocation, and hello-world harnesses for every framework).
2. **Server-rendering baseline for the scorecard (S7):** use hydratable Solid 2 (recommended, like for like with Benos), with Solid 1 hand-lowered kept only as history. 9b could also add a non-hydratable Solid 2 column.
3. **Solid 2 in the kernel:** keep the synchronous-flush adapter (recommended, because it matches the workloads), or also add a batched variant in 9b.
4. **The two size surprises (§3):** confirm both in 9b before the scorecard uses them (recommended).

CV-9a is committed locally on `bench/current-versions`, as approved for every checkpoint. Nothing is pushed.

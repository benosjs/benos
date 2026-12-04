# CV-9b — Fill the gaps in the benchmark set

**Status:** Phase 9 step 9b, done 2026-11-30 on `bench/current-versions` in `benos-measure`.

The user approved CV-9a and this step with "Approve, start 9b", answering "Approve CV-9a and start 9b with the recommended choices?". The recommended choices it accepted:

- hydratable Solid 2 as the server-rendering baseline (S7)
- keep the synchronous-flush Solid 2 kernel adapter
- confirm the two size surprises before the scorecard uses them

**What changed:** no framework code. Nothing under `packages/` changed. This step found a Benos server bug (§6); it is raised there, not fixed.

**No timing in this checkpoint is a result.** The one-minute load average was 13–25 throughout. Bundle sizes and allocation counts are load-independent, so they are reported as measured.

The step was built by five parallel helpers with separate files and port ranges, then reviewed and integrated here. Before that, commit `8a9b7c5` made `vite.config.mjs` choose each app's entry and compiler from its name, and added Lighthouse 13.6.0.

## 1. What was added (all in `benchmarks/`)

| Harness                 | Files                                                                                                                     | Measures                                                                                                                            | Frameworks                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Sortable tables         | `src/table-svelte.ts` + `TableSvelte.svelte`, `src/table-vue.ts` + `TableVue.vue`, `src/table-react.jsx`, `run-table.mjs` | mount and sort, 2/3/5/8 columns × 5k/10k rows                                                                                       | Benos registry, handwritten Benos, Solid 2, Solid 1, Svelte, Vue, React |
| Server render           | `js-framework-benchmark/ssr/` (Svelte, Vue, React pages + `vite.ssr.config.mjs`), `ssr.mjs`                               | `renderToString` time and HTML size, 1k and 5k rows; React also via `renderToPipeableStream`                                        | Benos, Solid 2, Solid 1, Svelte, Vue, React                             |
| Streaming and hydration | `js-framework-benchmark/stream/`, `solid2/stream/`                                                                        | first byte, shell, data, full response; in Chromium, shell and data visible, hydrated (button works), JS sent                       | Benos, Solid 2, React, Vue, Svelte                                      |
| Memory                  | `run-memory.mjs`                                                                                                          | official cases 21, 22, 23, 25, 26: JS heap after forced GC (CDP), plus `measureUserAgentSpecificMemory`                             | the six row adapters                                                    |
| Startup                 | `run-startup.mjs`                                                                                                         | Lighthouse 13.6 (official defaults): 31 interactive, 32 bootup time, 33 main-thread work, 34 total byte weight                      | the six row adapters                                                    |
| Retained memory per row | `alloc-rows.mjs`                                                                                                          | heap-snapshot deltas per row at 1k and 10k (closures, objects, arrays, other JS; DOM; other native), plus the marginal cost per row | the six row adapters                                                    |
| Hello world and sizes   | `src/hello-*`, `solid2/src/hello-solid2.jsx`, `sizes.mjs`                                                                 | main chunk minified, gzip -9, brotli for 12 apps                                                                                    | all six                                                                 |

**Equivalence checks:**

- Tables: each page's DOM was compared with `table-solid`'s at 4 × 4, initially and after three header clicks. React and Vue are identical. Svelte adds `dir=""` on number cells, which its compiler emits and which behaves the same as no `dir`.
- Server: row-count validation on all seven columns at 1k and 5k rows.
- Streaming: each page must show 100 + 50 rows, with no leftover fallback or template. The server's nodes must be reused after hydration, each click must count exactly once, there must be no completed client-side data load, and there must be no hydration mismatch or console error.
- Memory: the steps are checked against each case's row expectations.

**Documentation:** `js-framework-benchmark/README.md` gained sections on tables, streaming and hydration, memory and startup (including every difference from the official driver), and retained memory and sizes. `benchmarks/README.md` lists the new `bench:ssr` columns. The root `bench:ssr` script now installs the benchmark package as well.

## 2. Bundle sizes (measured 2026-11-30, load-independent)

From `sizes.mjs`: the main JS chunk, in bytes.

| App                    | Minified |    Gzip -9 | Brotli |
| ---------------------- | -------: | ---------: | -----: |
| hello: Solid 1.9.20    |   12,751 |      5,066 |  4,613 |
| **hello: Benos 0.7.3** |   33,024 | **11,464** | 10,380 |
| hello: Solid 2.0.4     |   34,044 |     14,073 | 12,908 |
| hello: Svelte 5.59.2   |   45,441 |     17,474 | 15,872 |
| hello: Vue 3.5.46      |   65,589 |     25,990 | 23,636 |
| hello: React 19.3.1    |  221,305 |     68,821 | 59,388 |
| rows: Solid 1          |   16,173 |      6,605 |  6,055 |
| **rows: Benos**        |   36,435 | **12,544** | 11,401 |
| rows: Solid 2          |   42,789 |     17,580 | 16,070 |
| rows: Svelte           |   56,211 |     21,660 | 19,752 |
| rows: Vue              |   66,613 |     26,510 | 24,101 |
| rows: React            |  222,816 |     69,526 | 60,065 |

Benos is second smallest after Solid 1, in both hello world and the row app. Its hello world is already 91% of its row app, so an app that uses only a signal and a button still ships nearly all of core + DOM. That is the case for Phase 12's compiler-driven elimination.

### The two surprises from CV-9a, confirmed

- **Solid 2 is a production build, and its size is a fixed runtime floor.**
  - Vite builds in production mode, and the exports resolve to `dist/solid.js`, `dist/web.js`, and `@solidjs/signals/dist/prod`. A sourcemap build lists no `dev` or `observe` file.
  - By sourcemap, the 42.8 KB minified row app is about 73% `@solidjs/signals`: `core` 9.7, `scheduler` 6.1, `map` 4.8, `async` 4.4 KB, and so on. `@solidjs/web` is 8.6 KB and the app 1.6 KB.
  - Solid 2's hello world alone is 14.1 KB gzip.
- **Svelte 5.57.1 → 5.59.2 added 4.2 KB gzip, all of it in Svelte's client runtime.**
  - Both versions were built side by side outside the worktree with the same plugin and Vite: 17,507 → 21,660 B gzip. The compiled component changed by only 15 B.
  - The growth is in `runtime.js` (+4.6 KB minified), `batch.js` (+3.3 KB), and `operations.js` (+1.5 KB). It comes from new versioning and abort machinery and from custom-renderer support (`svelte/renderer`), whose DOM calls now go through wrappers.

## 3. Retained memory per row (smoke run, one sample, load-independent counts)

From `alloc-rows.mjs`: the marginal cost per row between 1k and 10k rows. The 1k and 10k runs agree within about 2 objects per row.

| Framework | JS objects |  JS bytes | Closures | Objects | Arrays | DOM nodes | Other native bytes |
| --------- | ---------: | --------: | -------: | ------: | -----: | --------: | -----------------: |
| Solid 2   |       26.9 |     1,134 |       10 |      11 |      0 |        10 |              8,478 |
| Solid 1   |       31.9 |       904 |        8 |      11 |      6 |        10 |              8,478 |
| Svelte    |       38.3 |     1,200 |        6 |      14 |      8 |        10 |              8,366 |
| React     |       39.6 |     1,566 |        2 |      23 |      2 |        10 |              8,814 |
| Vue       |       46.9 |     1,821 |        4 |      21 |      7 |        10 |              8,814 |
| **Benos** |   **82.0** | **2,511** |       18 |      40 |      8 |    **12** |          **9,398** |

**Benos retains the most per row of the six.** Its closures, objects, and arrays (18 / 40 / 8) match the Phase 7 figures from `alloc-p1.mjs`. Two things no other framework has:

- **2 extra `Comment` marker nodes per row.** The text marker is the open RP-7c-1 decision.
- **5 `NodeList`s per row, each with its native `NodeRareData`,** about 960 B of native memory per row. That pattern comes from reading `childNodes`, and it is a concrete, probably cheap target for Phase 11.

## 4. Server rendering (smoke run, 2 rounds, not results)

All seven columns render 1,000 rows. HTML sizes are exact:

| Page                   |  HTML bytes | Hydration markers                     |
| ---------------------- | ----------: | ------------------------------------- |
| Solid 1 (hand-lowered) |      81,737 | none                                  |
| Vue                    |      81,753 | fragment comments around `v-for` only |
| React                  |      81,754 | text separators                       |
| Svelte                 |      81,792 | 6 block comments                      |
| Solid 2                |      91,710 | `_hk` on every row, 4 comments        |
| **Benos**              | **166,847** | **10,012 comments**                   |

The timing order in the smoke run was the same in every run so far: Solid 1, then Svelte and Vue, then Solid 2, then React, then Benos far behind. 9d measures this properly.

**Fairness notes for 9d:**

- Svelte's server compiler folds the initial filter and sort state at build time. That is genuine compiler output, but it skips a little work the others do.
- Svelte bundles its runtime into the page, while Vue and React import theirs.
- The harness sets `NODE_ENV=production` so React and Vue load their production builds.

## 5. Streaming, hydration, memory, startup (smoke runs, not results)

- **Streaming:** all five pass validation.
  - Benos, Solid 2, and React stream out of order: the shell first, then the boundary.
  - Vue streams in order. The shell goes out at once, but everything after the boundary waits for the data, and hydration waits for the whole document.
  - Svelte 5.59.2 cannot stream from `svelte/server`, so its page is sent after the data and is labelled "NOT STREAMED".
  - React has no built-in way to send `use()` data to the client without server components, so its boundary carries the rows in an inline script; the same goes for Vue's `useSSRContext`.
- **Memory:** the five cases run for all six. One sample on the loaded machine had Benos's 10,000-row heap at about 27 MB, against 11–14 MB for Solid and Svelte. That is consistent with §3.
- **Startup:** Lighthouse runs for all six. Time to interactive is dominated by Lighthouse's simulated network (about 752 ms for every framework); total byte weight ranks the same as §2.

## 6. A Benos bug found: inline `<Suspense>` does not stream

**Symptom:** with `@benosjs/server` 0.7.3, a `<Suspense>` written inline in compiled JSX (`safe` or `none`) never streams under `renderToStream`. The shell goes out with a plain `<!--b:0-->` fallback, with no patch and no payload, and the browser loads the data itself. I reproduced it here: with the boundary inline, the streaming harness's Benos page fails validation with "the client loaded the data 1 time(s)" and no data rows from the server.

**Cause (the helper's analysis, consistent with the reproduction):**

1. In the server fast path, mounting the binding that holds the boundary starts the resource, so the binding is kept reactive.
2. Its first run evaluates the inline JSX again and returns a new element, so the boundary mounts a second time.
3. `findStreamed` in `stream.ts` pairs the disposed first mount's stage record and finds nothing to stream.

The existing stream tests use uncompiled `jsx()`, and the dashboard's boundary uses a query, so neither caught it.

**Workaround:** the benchmark page hoists the boundary into a constant, with a comment explaining why. That is the only non-idiomatic line in any adapter.

**Fix:** not part of Phase 9, which changes no framework code. Likely shapes are "don't remount on the fast-path effect's first run" and "`findStreamed` ignores disposed records". It needs its own fix with a compiled-JSX streaming test.

## 7. Other findings to carry into 9d

- **Svelte's keyed `{#each}` is about 20× slower than the others when a sort fully reverses 10,000 rows** (about 2.7–6.5 s in the loaded smoke run).
  - The helper confirmed Svelte performs the same DOM moves as Vue but spends about 3 s in JavaScript, which points at its keyed reconciliation rather than the adapter.
  - 9d will check it on a quiet machine before the scorecard uses it.
- **Memory runner browser:** it uses Playwright's full Chromium (`channel: 'chromium'`), because the headless shell rejects `measureUserAgentSpecificMemory`. `run.mjs` uses the headless shell. Both are recorded in the result files.

## 8. Checks

- `pnpm lint` (ESLint and Prettier, whole repository): passed.
- `node check-adapters.mjs`: all six row adapters identical after every step.
- `ssr.mjs` with 1k and 5k rows: all seven columns validated.
- Smoke runs for `run-table.mjs`, `stream/run-stream.mjs`, `run-memory.mjs`, `run-startup.mjs`, `alloc-rows.mjs`, and `sizes.mjs`: all completed without errors. Their outputs are in the session scratchpad, not committed.
- No preview or stream servers were left running.

## 9. Decisions for you

1. **Approve CV-9b and start 9c**, the official js-framework-benchmark driver. It needs your approval to fetch `krausest/js-framework-benchmark` into a directory outside this checkout.
2. **The inline `<Suspense>` streaming bug (§6):** fix it as its own small track on a branch from `main`, with a compiled-JSX streaming test (recommended), or leave it for Phase 10, which rebuilds the server path anyway.
3. **9d needs a quiet machine.** The load average has been 13–25 all day. 9d only starts when it is below 3, and I'll check before each run.

CV-9b is committed locally on `bench/current-versions`. Nothing is pushed.

# CC-11c — Increments

**Status:** Phase 11 step 11c, 2026-12-18, under the standing goal of 2026-12-11. Each change below was committed on `perf/compiled-components` on its own, built into a saved adapter (`benos@cc<n>`, `table-benos@cc<n>`), and measured against the steps before it in the same interleaved rounds. The design is [performance.md](../architecture/performance.md#phase-11-design--compiled-components-2026-12-18); the decisions are [CC-11b](./cc-11b.md).

## Measuring on a busy machine

Other sessions ran browser suites and builds throughout (one-minute load 4–26; each result file records its own). Two consequences:

- **The trace harness** (click to first paint) put the small operations into a second mode near 22 ms in every framework, and one run (`cc-11c-rows-c`) had spreads of 30–50% for every adapter, Solid included. Its medians are not used to keep or drop anything.
- **The synchronous harness** (`JFB_MEASURE=sync`: click to the DOM settled and laid out, no frame) has no frame boundary in it and gave tight spreads at the same load, so the per-step time comparison below uses it, with 3 warmups and 15 rounds. Retained memory is exact counts and does not depend on load.

## The steps

| Step | Commit    | Change                                                                                     | Core | Core + DOM | Server |
| ---- | --------- | ------------------------------------------------------------------------------------------ | ---: | ---------: | -----: |
| cc1  | `ad3d596` | Component calls with literal props skip the props copy (compiler)                          |    0 |          0 |      0 |
| cc2  | `240a3a8` | Bindings as shared render effects over one instance record; paths walked by sibling links  |  +37 |       +232 |      0 |
| cc3  | `1bd22bd` | Direct reads: one reader per instance instead of a values array and thunks (compiler)      |    0 |        +27 |    +33 |
| ss   | `956f36f` | Server string programs write attributes directly and reuse scratch; `For` rows lighter     |    0 |          0 |   +351 |
| cc4  | `35dc71f` | A direct template's delegated handlers live on their elements                              |    0 |       +291 |      0 |
| cc5  | `dc4a8dc` | A client copy per template: static attributes set once, a Text before each child           |    0 |       +401 |      0 |
| cc6  | `e002d10` | Clone and insert the root element, not a fragment around it                                |    0 |        −11 |      0 |
| cc7  | `5bcddb8` | Clearing a list that fills its parent empties the parent (did not trigger; see cc8)        |    0 |        +30 |      0 |
| cc8  | `38b0ea8` | One removal Range per document; a list followed only by markers is cleared at once         |    0 |        +69 |      0 |
| cc9  | `2abdd1c` | List entry accessors close over the entry alone                                            |    0 |        +46 |      0 |
| cc10 | `fc7e248` | Owners link their computations instead of keeping a `Set` (Phase 7's candidate 6)          |  +79 |        +71 |      0 |
| cc11 | `0aeb9a2` | Mounts walk each client path from the root: cc5's shared-route walker removed              |    0 |       −197 |      0 |

Bytes are minified + gzip from `pnpm size`, each against the step before. In total core is 4,699 B (+116 over `main`'s 4,583), core + DOM 12,813 B (+959 over 11,854), the server 9,290 B (+384 over 8,906); `dom/hydrate` did not change (4,048 B). `componentCall` lives in `@benosjs/dom/internal`, so it is counted in application bundles, not in core + DOM.

## Creating, replacing, appending, and clearing rows

`results/cc-11c-sync-a-2026-12-18.json`, synchronous harness, 3 warmups and 15 rounds, all steps and Solid 1.9.20 in the same rounds (load 12.6 → 7.2). Median [min–max] ms.

| Operation          | `main`              | cc3                 | cc4                 | cc5                 | cc7                 | cc8                 | cc9                 | cc10                | cc11                | Solid 1                 |
| ------------------ | ------------------- | ------------------- | ------------------- | ------------------- | ------------------- | ------------------- | ------------------- | ------------------- | ------------------- | ----------------------- |
| Create 1,000 rows  | 29.8 [29.2–32.4]    | 27.9 [27.2–29.6]    | 27.1 [26.8–29.0]    | 26.7 [26.5–29.6]    | 26.5 [26.2–29.1]    | 26.5 [26.2–28.9]    | 26.6 [26.4–29.1]    | 26.4 [26.2–28.1]    | 26.5 [26.2–29.0]    | **22.0 [21.7–24.1]**    |
| Replace 1,000 rows | 30.9 [30.4–34.7]    | 27.4 [26.6–28.4]    | 27.8 [26.1–29.4]    | 26.6 [26.0–28.5]    | 26.5 [25.2–27.8]    | 26.2 [24.8–27.4]    | 26.6 [25.9–27.8]    | 26.4 [25.7–27.3]    | 26.6 [26.2–32.3]    | **22.2 [21.6–25.5]**    |
| Create 10,000 rows | 275.1 [267.8–294.2] | 247.7 [242.4–264.0] | 243.5 [240.0–260.8] | 240.3 [235.2–261.5] | 236.8 [232.8–256.5] | 238.1 [232.2–257.2] | 236.2 [232.7–246.5] | 237.7 [233.6–256.0] | 237.1 [232.5–252.5] | **207.0 [202.9–223.7]** |
| Append 1,000 rows  | 36.6 [36.2–41.0]    | 33.6 [33.2–37.4]    | 33.2 [32.9–43.2]    | 32.5 [32.3–36.5]    | 32.6 [32.0–43.3]    | 32.7 [32.1–40.7]    | 32.7 [32.0–43.4]    | 32.3 [32.0–44.0]    | 32.8 [32.3–40.1]    | **28.6 [28.4–32.3]**    |
| Clear rows         | 3.7 [1.9–4.0]       | 3.5 [1.8–3.9]       | 4.0 [3.5–4.2]       | 3.7 [3.5–4.3]       | 3.6 [3.4–4.3]       | 3.4 [1.7–3.7]       | 3.4 [1.7–3.6]       | 3.3 [3.2–3.6]       | 3.2 [3.1–3.8]       | **2.4 [2.3–2.9]**       |

cc1 and cc2 were measured with the trace harness before the synchronous runs (`cc-11a-rows`, `cc-11c-rows-a`, 7–11 rounds, load 5–24): cc1 showed no change beyond noise, and cc2 took 5–10% off create, replace, append, and create 10k (for example create 10k 347.7 → 301.2 ms in `rows-a`); cc3 was within noise of cc2 on time.

From `main` to cc11: create 1,000 −11%, replace −14%, create 10,000 −14%, append −10%, clear −14%. Against Solid 1 in the same rounds that is 1.36 → 1.20× (create), 1.39 → 1.20× (replace), 1.33 → 1.15× (10k), 1.28 → 1.15× (append), 1.54 → 1.33× (clear).

## Retained memory per row

`alloc-rows.mjs`, three rounds, identical counts in every round (`cc-11c-alloc-{a,b,c}-2026-12-18.json`):

| Build        | JS objects | JS bytes | Closures / objects / arrays / other | Native objects |
| ------------ | ---------: | -------: | ----------------------------------- | -------------: |
| `main`       |       82.0 |    2,511 | 18 / 40 / 8 / 16                    |          133.8 |
| cc1          |       82.0 |    2,511 | 18 / 40 / 8 / 16                    |          133.8 |
| cc2          |       65.0 |    2,159 | 11 / 28 / 10 / 16                   |          113.8 |
| cc3          |       63.0 |    2,132 | 11 / 28 / 8 / 16                    |          113.8 |
| cc4          |       57.0 |    1,888 | 7 / 24 / 8 / 18                     |          113.8 |
| cc5, cc7, cc8 |      57.0 |    1,889 | 7 / 24 / 8 / 18                     |          113.8 |
| cc9          |       56.0 |    1,855 | 7 / 24 / 8 / 17                     |          113.8 |
| cc10         |       54.0 |    1,815 | 7 / 23 / 7 / 17                     |          113.8 |
| Solid 2      |       26.9 |    1,133 | 10 / 11 / 0 / 5.9                   |          113.8 |
| Solid 1      |       31.9 |      904 | 8 / 11 / 6 / 6.9                    |          113.8 |

cc2 removed the 20 `NodeList`s per row (native objects are now Solid's 113.8). A row keeps 54 objects, a third fewer than `main`, and 2.0× Solid 2's.

## The sortable table

`run-table.mjs`, 2/3/5/8 columns × 5k/10k rows, 2 warmups and 7 rounds; geometric mean ÷ Solid 1 (`cc-11c-table-{b,c}-2026-12-18.json`, load 7–18):

| Variant                  | Mount (run b) | Sort (run b) | Mount (run c) | Sort (run c) |
| ------------------------ | ------------: | -----------: | ------------: | -----------: |
| Registry table, `main`   |         1.53× |        1.07× |         1.63× |        1.02× |
| Registry table, cc7      |         1.32× |        1.12× |         1.42× |        1.00× |
| Registry table, cc10     |             — |            — |         1.40× |        1.05× |
| Handwritten, `main`      |         1.47× |        1.01× |             — |            — |
| Handwritten, cc7 / cc10  |         1.27× |        1.08× |         1.33× |        0.98× |
| Solid 2                  |         1.03× |        1.04× |             — |            — |

The mount is 13–14% faster than `main` in both runs. Sort moved by less than the spread between the two runs (individual 10k-row sort cells are bimodal at this load).

## CPU profile of creating rows

`cpu-rows.mjs benos run 40`, sampled self time per create-and-clear cycle: `main` 8.8 ms, cc5 8.7, cc7 8.5, cc10 8.4. The removal of the fragment (cc6) and the per-row closures shows up as less garbage collection (0.81 → 0.63 ms) and no `nodeAtPath`; clear's `Range.deleteContents` (0.50 ms) became `removeRows` emptying the parent (0.30 ms). What is left of Benos's own JavaScript is the four effects per row and the component layer; the rest is the browser's insertion, cloning, and attribute work, which Solid's profile shows at about a third of Benos's for insertion (`insertBefore` 1.2 against 0.4 ms). A probe that inserted 1,000 such rows before a marker, after a marker, filled and unfilled, took 1.2–1.5 ms for every variant, so the order of filling and inserting is not the cause; it is not explained yet.

## Server rendering

`node --expose-gc benchmarks/ssr-ab.mjs <saved main stack> 1000|5000`, whole stack against `main`, 2 warmup and 7 measured rounds, alternating; HTML identical in every run (81,830 B and 411,411 B):

| Step                                                              | 1,000 rows | 5,000 rows |
| ----------------------------------------------------------------- | ---------- | ---------- |
| cc1–cc3 (compiler and DOM only)                                    | 0.979×     | 1.046×     |
| ss: string programs, scratch reuse, lighter `For` rows, no closures | 0.878×    | 0.639×     |

**Dropped: releasing an empty `For` item owner.** A server row that registered nothing on its owner left the owner tree at once instead of at disposal, through a new internal core entry point. Measured four times against the same build without it: 1.4–6.6% faster, all in the same direction with overlapping spreads. It is a server-only gain whose core entry point every client bundle would carry, so it was removed ([CC-11b](./cc-11b.md), decision 6).

The comparison with the other servers is in [CC-11d](./cc-11d.md).

## Kernel

`compare-kernel.mjs` with `KERNEL_BASE_CORE` set to `main`'s core, three runs each after cc7 and cc10: every workload within ±3% of `main` in every run (for example the 200-effect fanout 2.43 / 2.41 ms and 2.53 / 2.55 ms). The effect fields of cc2 and the owned-computation links of cc10 did not slow the kernel. `guard-kernel.mjs`: at most 1.84× Preact (limit 2×).

## Kept and dropped

- **Kept:** cc1–cc5, cc6, cc8–cc10, ss. cc7 is superseded by cc8 (its fast path never triggered for compiled lists, whose list marker is followed by the template's own marker).
- **Dropped:** the shared-route walker of cc5 (cc11: no measurable difference from walking each path, −197 B), and releasing empty server owners.
- **Kept with a small time gain but a clear memory gain:** cc4 (−6 objects per row, create −2–3%), cc9 (−1 object; stops each row from keeping its reconcile pass's key arrays and maps alive), cc10 (−2 objects, create −1%).

## Tests

Every existing behavior test passes. Expectations changed where the compiled output or a mechanism changed by design:

- three compiler tests that matched `__benos_jsx(Row, {` and `__benos_jsx(Card, {` now match `__benos_component(...)`, and one that evaluated compiled output against the public DOM entry now uses `@benosjs/dom/internal`, which compiled output imports;
- the none/safe rows test counted two `Range.deleteContents` calls (replace and clear); clear now empties the tbody at once, so it counts one.

`pnpm test` ran after each step's own packages; the full list of checks is in [CC-11d](./cc-11d.md).

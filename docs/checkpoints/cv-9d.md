# CV-9d — Scorecard v1

**Status:** Phase 9 step 9d, done 2026-11-30 on `bench/current-versions` in `benos-measure`. This is the last step of Phase 9.

The user approved CV-9c and this step with "Approve, start 9d", answering "Approve CV-9c and run 9d as soon as the machine is quiet?". The recommended choices from CV-9c stand:

- the official driver measures upstream's entries as pinned
- the upstream pull request is opened after 9d, by the user

**What changed:** no framework code. This step adds result files and documentation only.

## 1. How it was measured

- **Order:** one orchestration script ran every measurement in turn between 14:04 and 15:03.
- **Quiet-machine rule:** each run started only when the one-minute load average was below 3 and no other process used more than half a core. The script waited whenever that wasn't true (four short waits, the longest 3 minutes). Start loads were 2.07–2.97.
- **Exception:** the 1k server-rendering file records 3.21 at its own start, because building the pages happens between the check and the timing.
- **Recorded:** each result file holds its load average at start and end, every version, and the commit (`5cff4f8`).
- **Other sessions:** the two other sessions working in this folder were asked to keep CPU-heavy work off the machine during the run, and confirmed they had none running. The app kept the computer awake.

| Measurement                        | File                                                        | Protocol                                                           |
| ---------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------ |
| Row operations, repository harness | `js-framework-benchmark/results/cv-9d-rows-2026-11-30.json` | 6 frameworks, 2 warmups + 11 rounds                                |
| Sortable table                     | `results/cv-9d-table-2026-11-30.json`                       | 7 variants × 8 cells, 2 + 7 rounds                                 |
| Server rendering                   | `benchmarks/results/cv-9d-ssr-{1k,5k}-2026-11-30.json`      | 7 columns, 2 + 15 rounds                                           |
| Signals kernel                     | `benchmarks/results/cv-9d-kernel-{1..5}-2026-11-30.json`    | 5 runs                                                             |
| Streaming and hydration            | `results/cv-9d-stream-2026-11-30.json`                      | 5 frameworks, 1 + 7 rounds                                         |
| Memory                             | `results/cv-9d-memory-2026-11-30.json`                      | official cases 21–26, 1 + 5 rounds                                 |
| Startup                            | `results/cv-9d-startup-2026-11-30.json`                     | Lighthouse 13.6, 3 rounds                                          |
| Retained memory per row            | `results/cv-9d-alloc-2026-11-30.json`                       | 3 rounds                                                           |
| Bundle sizes                       | `results/cv-9d-sizes-2026-11-30.json`                       | 12 apps                                                            |
| Official js-framework-benchmark    | `results/cv-9d-official/` (105 files)                       | upstream `0f4e789`, 7 entries, default 15 CPU iterations, headless |

Every table, with spreads, is in the new [Phase 9 scorecard section](../../benchmarks/README.md#phase-9-scorecard-v1-2026-11-30) of `benchmarks/README.md`.

## 2. Scorecard v1

| #   | Dimension                                      | Benos today                                                                                              | Best competitor                   | Met?                           |
| --- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------ |
| S1  | Row operations, geomean                        | **1.34× Solid on the official driver, 5th of 6**; 1.21× Solid 1 / 1.13× Solid 2 in the repo harness      | Solid 1.9.3 / 1.9.20              | no                             |
| S2  | Each row operation within 1.05× of the fastest | repo harness: partial update fastest (1.00×); others 1.07–1.43×. Official: none                          | Solid                             | no                             |
| S3  | Memory                                         | most JS heap at 1k (4.67 MB) and 10k rows (26.7 MB, 2.5× Solid 1); official run 1k 4.50 MB, worst        | Solid 1                           | no                             |
| S4  | Startup                                        | main-thread work 177.6 ms, 3rd of 6; total bytes 37 KiB, 2nd; time to interactive equal for all          | Solid 1                           | no                             |
| S5  | Table mount / sort                             | 1.61× / 1.08× Solid 1; mount last of seven                                                               | React 0.94× (mount), Solid (sort) | no                             |
| S6  | Retained objects per row                       | 82 vs Solid 2's 27 (3.0×)                                                                                | Solid 2                           | no                             |
| S7  | Server render                                  | 14× the fastest at 1k, 16× at 5k; 4.9–5.2× Solid 2; last of seven                                        | Svelte 5.59 (hydratable)          | no                             |
| S8  | Server HTML size                               | 2.04× the smallest                                                                                       | Vue / Solid 1                     | no                             |
| S9  | Streaming                                      | first byte 2.0 ms, level with Solid 2, React, and Vue (1.5–1.9 ms); requests per second **not measured** | Vue                               | partly measured                |
| S10 | Hydration and JS shipped                       | **hydrated first (16.5 ms), least JS (16.5 KB) of five**                                                 | Benos                             | **yes**, for the measured page |
| S11 | Signals kernel                                 | 1.06–1.86× Preact; faster than Solid 2's core on all 5, Solid 1's on 4                                   | Preact Signals                    | no                             |
| S12 | Row-app bundle                                 | 12,544 B, 2nd of six (1.90× Solid 1); official: 11.0 KB, 3rd                                             | Solid 1                           | no                             |
| S13 | Hello world                                    | 11,464 B, 2nd of six (Solid 1: 5,066 B)                                                                  | Solid 1                           | no                             |

S14–S20 are features, tooling, and ecosystem, and are unchanged.

**Where Benos leads:**

- Hydrating a streamed page (S10).
- Partial update in the repo harness.
- Its reactive core against both Solid cores.
- Bundles smaller than Solid 2, Svelte 5.59, Vue, and React.

**Largest gaps, in order:**

1. Server rendering (S7, S8).
2. Memory per row and the table's first mount (S3, S5, S6).
3. Creating rows (S1, S2).

That matches the order of Phases 10 and 11, so the phase order in [Benos-final-version.md](../Benos-final-version.md) stands. Its §1 and §2 now carry these numbers.

## 3. What changed since the 2026-11-29 picture

- **Row operations look worse on the official driver than in our harness.** The official entries are each framework's most tuned idiomatic code: Solid keeps a signal per row label and uses `createSelector`, and so on. Against them, Benos (1.34× Solid) trails Svelte 5.42 (1.09×) and Vue 3.5.39 (1.19×). In the repo harness Benos looked level with Svelte.
  - **Why Benos's entry pays:** it replaces row objects on update (03: 1.35×) and reads one selection signal per row (04 select: 1.65×).
  - **Possible follow-up:** a Benos entry with a signal per label could be measured, as Solid's does. Whether that is idiomatic Benos is your call.
- **The harnesses disagree on Svelte 5.59.2 and Vue in this repo's runner.** They take about 22 ms on select, swap, and remove, with bimodal spreads whose minimums are near 1 ms. The official driver does not show this for Svelte 5.42.1 or Vue 3.5.39. The repo harness's ranking of Svelte and Vue on those three operations is therefore not reliable until this is explained.
- **Server rendering's gap is smaller against Solid than recorded, but larger against the field.** Against hydratable Solid 2 it is 4.9–5.2×, not "17–23× Solid". The fastest hydratable renderer, though, is Svelte 5.59 (0.23 ms at 1k), and Benos is 14× it. Benos is also slower than React's `renderToString`.
- **The sortable table's mount is now last of seven.** React and Vue mount it faster than Solid; the earlier records only had Solid to compare with.

## 4. The PDF report

[`reports/benos-scorecard-v1-2026-11-30.pdf`](../../../reports/benos-scorecard-v1-2026-11-30.pdf) (in the Benos folder, outside this repository) has 4 pages.

- Benos's shortfalls are marked red: last of the compared frameworks, or more than 1.25× the fastest.
- Every chart cites its result file and date.
- The generator is `reports/build-scorecard-v1.mjs`. The 2026-11-29 report and its generator are kept unchanged beside it.

## 5. Checks

- `pnpm lint` passed. Every result file was produced by the committed harnesses at `5cff4f8`.
- Each result file's load average and versions are recorded inside it.
- Validation:
  - Row adapters are identical: CV-9a/9b checks, and `run.mjs` checks row counts.
  - Every streaming page passed validation.
  - The SSR row counts matched for all seven columns at 1k and 5k.
  - The kernel checksums and effect counts matched for all five libraries in all five runs.
- No server or browser was left running, and ports 8080, 4180–4189, and 4330–4379 are free.

## 6. What Phase 9 did not do

- **S9:** requests per second under load were not measured.
- **The Svelte/Vue small-operation discrepancy** (§3) is unexplained.
- **The official run was headless.** Upstream's published runs are not. A non-headless rerun would take about 40 minutes of visible Chrome for Testing windows.

## 7. Decisions for you

1. **Push and open the Phase 9 pull request** (branch `bench/current-versions`, 6 commits: CV-0, CV-9a, the 9b prep, CV-9b, CV-9c, CV-9d) against `main`, and stop before merging (recommended). Or keep it local.
2. **The upstream js-framework-benchmark pull request:** open it yourself now, citing §2 (recommended), or after a non-headless rerun.
3. **Follow-ups:** explain the Svelte/Vue discrepancy in the repo harness, measure requests per second (S9), and try a signal-per-label Benos entry. Each is its own small step. None blocks Phase 10 or 11.

CV-9d is committed locally on `bench/current-versions`. Nothing is pushed.

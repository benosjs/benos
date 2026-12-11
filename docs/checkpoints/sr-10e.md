# SR-10b to SR-10e — Strings, protocol 2, and verification

**Status:** complete. Approved under the standing goal the user set on 2026-12-11: "keep going until you finish our plan for benos merge whenever needed and after finishing do a final release". Branch `perf/server-render`, rebased on `main` at `0510817` (0.8.1 with the inline-Suspense fix and the faster compiler).

## What changed

| Step          | Change                                                                                                                                                                             | Effect on `bench:ssr` (A/B against `main`, same rounds) |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| SR-10b, early | Escape only when a value has a special character; honour `tearingDown` in every cleanup that unlinks nodes                                                                         | 0.877× (1k), 0.883× (5k); HTML identical                |
| SR-10b        | Settled compiled templates written as one string (`renderString`, `compileProgram`), with hand-over to the tree for components, lists, and pending data                            | 0.301× (1k), 0.273× (5k); HTML identical                |
| SR-10b        | One request lookup and one `untrack` per template; no read record unless the tree takes over; `For` rows merged with their markers                                                 | 0.267× (1k), 0.233× (5k); HTML identical                |
| SR-10c        | Protocol 2: no pair for an element's only dynamic child in a direct template, none for a one-element `For` item; root marker version 2; `hydrate` reads 1 and 2                    | 0.217× (1k), 0.167× (5k); HTML 166,847 → 81,830 B (1k)  |
| SR-10d        | Not built as a separate step: settled templates are now serialized when they mount, so the stream already writes strings for them. First byte unchanged (98.8 ms against 104.8 ms) | —                                                       |

Decision 2 of SR-10a (the pending-data model) is the hybrid (A): the tree remains for content under a pending boundary, and for development, which keeps its late-write checks. Decision 5 of SR-10c (the RP-7c-1 text marker): hydration creates the client's slot marker on claim; the client DOM is unchanged.

## Results against the competitors

`node --expose-gc benchmarks/ssr.mjs 1000|5000`, two warmups, seven interleaved rounds. **Loaded machine** (load 3.4–7; another session was running browser suites), so ratios are indicative; raw files `benchmarks/results/sr-10e-ssr-*-2026-12-11.json`.

| Variant                   | 1,000 rows | 5,000 rows | HTML (1k) |
| ------------------------- | ---------- | ---------- | --------- |
| Benos (this branch)       | 0.99 ms    | 4.93 ms    | 81,830 B  |
| Svelte 5.59               | 0.23 ms    | 0.88 ms    | 81,792 B  |
| Solid 1.9 (hand-lowered)  | 0.26 ms    | 0.84 ms    | 81,737 B  |
| Vue 3.5                   | 0.32 ms    | 1.04 ms    | 81,753 B  |
| Solid 2.0                 | 0.60 ms    | 2.32 ms    | 91,710 B  |
| React 19 `renderToString` | 1.23 ms    | 4.75 ms    | 81,754 B  |
| React 19 stream           | 2.13 ms    | 8.71 ms    | 81,754 B  |

## Scorecard

- **S7 (`renderToString` ≤ 1.00× the fastest): missed.** 4.3× at 1k and 5.9× at 5k, from 14–16×. What it would take: a compiler server output that writes string templates with direct reads, so a row builds no descriptor, no getter array, and no item owner. The runtime cannot remove those on its own. It shares its analysis with Phase 11's compiled components and moves there.
- **S8 (HTML ≤ 1.10× the smallest): met.** 1.001× Solid 1 at both sizes.
- **Streaming first byte:** no regression (98.8 ms; 104.8 ms at SR-10a).

## Checks

- `pnpm test`: 767 tests; the one failure in the first run (`consumer-project.test.ts`) was a port collision with another session's browser run on 4174, re-run below.
- `string-path.production.test.ts`: 12 fixtures × 2 modes, string path against the production tree, whole pages and streamed chunks, plus protocol-2 assertions; a hydration test for protocol 2 and for reading a version 1 page.
- `pnpm lint`, `tsc -b`, `pnpm size` (server 8,906 / 9,216; hydrate 4,048 / 4,096; core + DOM unchanged at 11,854), `test:server-runtime` (Node; Bun is not installed here, CI runs it), `test:dashboard-ssr`, doc examples, public imports, packed metadata, JSX types, flagship, template audit, registry.
- Browser suites in three engines: see the PR.

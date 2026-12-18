# DX-15b — Devtools recorder and profiler: design

**Status:** design for Phase 15, step 15b ([Benos-final-version.md](../Benos-final-version.md#phase-15--developer-experience-beyond-the-others)), written on 2026-12-18 under the user's authorization of 2026-12-11 to finish the plan without further stops ("keep going until you finish our plan for benos merge whenever needed and after finishing do a final release"). It builds on Phase 8 ([architecture/devtools.md](../architecture/devtools.md), [DT-8d](./dt-8d.md), [DT-8f](./dt-8f.md)).

## What Phase 8 already covers, and what is missing

Phase 15's devtools target: _time-travel through recorded writes, a performance profiler per computation, leak detection (effects outliving their owners), and panels for router, query, forms, async, SSR, and Benos Start._

| Target                             | After Phase 8                                                                                                                                                    | Missing                                                                                                                                                                           |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Time travel                        | A non-goal. A recording keeps each write's version, not its value.                                                                                               | Values per write; the state of every written signal at any point; putting the page back to a point and returning to present                                                       |
| Profiler per computation           | The report's table: runs, total, self, average, max per computation                                                                                              | Where the time sits inside a flush (nesting), time by component, and the runs of one computation across the recording                                                             |
| Leaks                              | At report time, while recording: roots made during the recording still alive with subscribed effects (possible leaks), render roots whose host left the document | Effects outliving their _owner_: a root made inside a component that is disposed while the root lives on; disposed components still in memory; any time, not only while recording |
| Router, query, forms, async        | Panels (DT-8e)                                                                                                                                                   | —                                                                                                                                                                                 |
| SSR                                | The Server panel: hydration timing, boundaries, snapshot keys consumed, warnings                                                                                 | Snapshot data the server sent that nothing read                                                                                                                                   |
| Benos Start                        | Nothing                                                                                                                                                          | A panel: the page's embedded loader data, data requests, actions, server functions, islands, event replay                                                                         |
| Recording cost (DT-8f, decision 3) | About 1.5× on the largest update (recreating 5,000 rows)                                                                                                         | Cheaper per-run bookkeeping                                                                                                                                                       |

## Rules carried over

- Production bundles stay byte-identical (`scripts/check-production-unchanged.mjs`); `@benosjs/start` is added to the packages it compares, since this step instruments it.
- Every new runtime site is a standalone `if (development && devtools…)` / `if (devtoolsBuild && devtools)` statement.
- Looking never changes the app. The only new writes are time travel's **Apply** and **Back to present**, explicit actions behind a confirmation, like **Edit**.
- No public API change. The hook, adapter, and protocol stay internal; new adapter methods are optional, so the extension keeps working with 0.8 runtimes (with fewer features).

## 1. Recording cost

Measured before designing (Node, core development build, 10,000 owners with three user effects each, agent connected): recording made the creation flush about 8× the connected level, and a CPU profile put half of the recorder's time in `Agent.id` — a string id, a `Map` entry, a `WeakRef`, and a `WeakMap` entry for every node that runs — and most of the rest in per-run `describe()` objects and source arrays.

Changes, all inside development-only code:

1. **Node ids from kernel ids.** A node's devtools id becomes `n<kernel id>` (`n<runtime>.<kernel id>` for a second runtime), computed without a table. The id-to-node table entry (`WeakRef`) that lets the panel ask about the node later is added after the flush, in an idle callback (or at once, before any question is answered), so the flush pays a push onto an array. Nodes wait in that list for at most one idle period; it is the only place the agent holds app objects strongly, and only between a flush and the next idle callback.
2. **Cheap kernel reads.** Optional core-adapter methods for the hot path: `key(node)` (the kernel id), `version(node)`, `flags(node)` (kind and tier as bits), and `sourceVersions(node, out)` (sources and their versions pushed into a reused array). The agent falls back to `describe()` on runtimes without them.
3. **Less work at flush end.** The warnings pass counts effect runs only when a flush has more runs than nodes it could repeat; the summary's DOM-update count is kept while recording rather than recomputed.

Target: recording at most 1.2× connected on the largest update, measured the same way as DT-8d (`benchmarks/js-framework-benchmark/devtools-cost.mjs`, Chromium, interleaved rounds) and on the dashboard session.

## 2. Profiler

- **Nesting.** Each run records its `depth` (computations running inside it: a computed evaluated inside an effect). A flush's runs form a **flame chart**: one row per depth, bars placed by start and sized by duration, recorder time subtracted.
- **By component.** A recorded node keeps the component that owns it (name and owner id, found at describe time through the owner chain). The report adds time per component (runs, total, self), beside the existing per-computation table.
- **One computation's runs.** `profile(recording, node)` lists every run of a node across the recording (flush, duration, self, changed sources), so a slow binding can be followed from flush to flush.
- All three are pure functions in `recording.ts`, so a saved recording answers them without the page.

## 3. Time travel through recorded writes

- **Values.** Core's development build reports the previous value just before a write (`sink.writing?.(node)`, a new optional sink call next to the existing `sink.write`). The recorder keeps each write's previous and new value in memory (not in the JSON), bounded with the records, and a shallow preview of both in the recording, made when the flush ends.
- **State at a point.** `stateAt(recording, seq)`: for every signal the recording wrote, its value right after write `seq` — its last write at or before `seq`, or the previous value of its first write after it. Pure, so it works on a saved file from the previews.
- **Apply (live pages only).** `travel.apply {seq}` stops the recording, remembers the present value of every signal it is about to change, and writes the target values in one batch through the core adapter (a new optional `batch(fn)`), so the page renders once. **Back to present** (`travel.present`) writes the remembered values back. Only signals created by `signal()` are written (the same rule as **Edit**): renderer-internal state is derived and follows. A disposed signal is skipped and counted.
- **What it cannot restore:** anything not held in a signal (DOM input values, closures, timers, server state), and side effects that the replayed writes start (an effect that fetches will fetch). The panel says so next to **Apply**.

## 4. Leaks: effects outliving their owners

- **Root creators.** The hook records, for every root, the owner that was current when it was made (a `WeakRef`, set where roots are already reported; roots are rare, so this stays within the installed level's budget).
- **`leaks.scan`**, any time, no recording needed:
  - **Outlived its owner** (a leak): a root still alive with subscribed effects whose creating owner was disposed (or collected). Named by the creating component and the root's first effect.
  - **Host removed** (moved from the report): a render root whose host left the document without being disposed.
  - **Made while recording** (possible leak, as today), when a recording exists.
  - **Retained after disposal** (opt-in, **Track retention**): component owners disposed while tracking are registered with a `FinalizationRegistry`; the scan lists, per component, how many were disposed, collected, and still in memory, with the age of the oldest. The panel says to collect garbage (Memory panel) before trusting the count.
- A **Leaks** tab shows the scan, with links into the Inspector; the Recorder's report keeps its leak section.

## 5. Panels: SSR and Benos Start

- **SSR (the Server tab).** The hydration record also lists snapshot keys the server sent that nothing read (`snapshot keys unused`), read live from the hydration's resource and query maps.
- **Benos Start (a Start tab).** `@benosjs/start`'s development builds (client entry, islands entry, and the shared components) register a `start` module through the existing module contract (DT-8e), so the panel needs no new view code. One record per page, shared across the entries through a `Symbol.for` global, holds: the mode (server rendered, client rendered, or islands); the embedded loader data with each entry consumed or not; the last 50 data requests (URL, status, duration, redirect, entries); actions (route, name, outcome, duration); server function calls (id, status, duration); islands (id, root, hydrated); and event replay (captured and replayed counts).

## 6. Protocol additions

Requests: `record.profile {node}`, `record.flame {flush}`, `record.components`, `travel.state {seq}`, `travel.apply {seq}`, `travel.present`, `travel.status`, `leaks.scan`, `leaks.track {on}`. Event: `travel.state`. The recording format stays version 1: the new fields (`depth`, a write's `value` and `previous` previews, a node's `component`) are optional, so recordings saved by 0.8.1 still open.

## 7. Tests

- Unit (Vitest, happy-dom): ids and deferred registration (a node asked about before the idle callback is still found); depth and the flame chart; component times; `profile`; `stateAt` and apply/present on a counter, a list, and a disposed signal; travel never writes internal state; root creators and the outlived-owner leak (and no leak when the root is disposed in the component's cleanup); retention tracking with `--expose-gc`; the Start module's describe for each record kind; unused snapshot keys.
- Panel (Vitest): the flame chart, component table, travel bar, and Leaks tab against canned answers.
- Browser (Playwright, the extension in Chromium): travel to a point and back on the test fixture; the Leaks tab finding a leaked root; the profiler's flame chart for a click.
- The production proof (with `start` added), `pnpm size`, and the dashboard session with findings in [dx-findings.md](../dx-findings.md).

## Steps

| Step     | Content                                                  |
| -------- | -------------------------------------------------------- |
| DX-15b-1 | Recording cost                                           |
| DX-15b-2 | Profiler                                                 |
| DX-15b-3 | Time travel                                              |
| DX-15b-4 | Leaks                                                    |
| DX-15b-5 | SSR and Start panels                                     |
| DX-15b-6 | Validation on the dashboard, documentation, pull request |

## Decisions (recommended options taken; the owner may revisit)

1. **Time travel writes only `signal()` state**, not renderer-internal state, and stops the recording while travelling. Alternative: keep recording travel writes as their own flushes (noisier, and a travelled page would explain itself in terms of the travel).
2. **The deferred id registration holds nodes strongly until the next idle callback.** Alternative: register synchronously (today's cost) or never register fast runs of large flushes (cheaper, but those nodes could no longer be described on demand).
3. **Retention tracking is opt-in**, because it registers every disposed component with a `FinalizationRegistry` while on.
4. **The Start panel uses the module contract**, not a bespoke view.

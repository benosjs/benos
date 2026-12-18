# Devtools findings on the dashboard

Phase 8, step 8f ([DT-8f](./checkpoints/dt-8f.md)). The devtools were used on the dashboard (`examples/dashboard`) the way a developer would use them, through the real extension, and this records what they showed, what was wrong, and what changed because of it.

## How the session ran

`scripts/devtools-session.mjs` loads the unpacked extension (`packages/devtools-extension/dist/chrome`) into Chromium, opens the dashboard's Vite dev server (development builds, the compiler's development output), connects a panel port to the tab, and reloads once with bindings recorded from load, as the panel's banner does. It then records, with stacks on, ten ordinary steps: open Projects; open the Signal runtime project; type into the project name and undo it; open Records; type "core" into the filter one key at a time; sort by name; reverse the sort; clear the filter; open Settings and type a name; return to the overview. Afterwards it reads the recorder's report, the slowest flushes with the chain of their first DOM update, every flush with a warning, and every module panel.

Measured on 2026-12-17 (Chromium 1243 from Playwright 1.63, macOS, development builds, recording with stacks on), after the fixes below:

| Measure                                     | Value                                                          |
| ------------------------------------------- | -------------------------------------------------------------- |
| Steps                                       | 10, each 159–921 ms of wall time including Playwright's typing |
| Flushes                                     | 34: 18 started by a DOM event, 16 by a write                   |
| Writes / runs / DOM updates                 | 84 / 36,382 / 36,274                                           |
| Dropped records                             | 0                                                              |
| Slow flushes (over 16 ms)                   | 4                                                              |
| Repeated writes, render writes, near-cycles | 0, 0 (3 before the fix in finding 3), 0                        |
| Possible leaks                              | 0                                                              |

The four slow flushes, slowest first, with what **why?** showed for each:

| Flush | Trigger                                    | Duration | Recorder's own time | Runs   | Slowest computation           | Chain of the first DOM update                                                                                                     |
| ----- | ------------------------------------------ | -------- | ------------------- | ------ | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| #26   | `input on <input>` (clearing the filter)   | 233.6 ms | 114.1 ms            | 16,004 | `For render effect`, 128 ms   | `<h2#records-title>` child (records.tsx:50) ← `visibleRows` (records.tsx:31) ← write `filter` (records.tsx:28), from input.tsx:34 |
| #17   | navigation away from Records               | 79.1 ms  | 30.4 ms             | 20,031 | `For render effect`, 40 ms    | `<a> aria-current` ← write `router.location`                                                                                      |
| #28   | navigation away from Settings              | 59.9 ms  | 5.8 ms              | 35     | `Outlet render effect`, 55 ms | `<a> aria-current` ← write `router.location`                                                                                      |
| #23   | `input on <input>` (the fourth filter key) | 43.3 ms  | 0 ms                | 4      | `For render effect`, 42 ms    | `<h2#records-title>` child ← `visibleRows` ← write `filter`                                                                       |

Durations are the flush minus the recorder's own time; the recorder adds its own time on top. Across the session the `For` effect of the records table took 224.5 ms in 8 runs, the most of any computation.

## Findings

1. **Rows disposed in a flush lost their names before the report.** The recorder described nodes lazily, when a question was asked. Clearing the records filter recreates thousands of rows and the next navigation disposes them; by the time the report was read, many row effects had been collected and showed as bare ids (`n20288`). **Fixed**: when a flush ends, the recorder now describes its writes, its runs of 0.5 ms or longer, and every run of a flush with at most 500 runs, while the nodes are alive. Fast runs inside a very large flush are still described on demand, so one of them can still appear as a bare id once its row is gone; their timings are kept.
2. **Navigations were triggered by `signal#12`.** The router's own signals were not named, so every navigation's trigger and chain read `signal#12 written`, which says nothing. **Fixed**: development builds of the router name their signals (`router.location`, `router.navigationState`, `router.active`, `router.matches`, …) and each match's `router.params <path>`, `router.search <path>`, and `router.data <path>`, through the hook's `label`. Production bundles are unchanged (the calls sit behind the router's existing development-only guard). Tested in `module-router.test.ts`.
3. **Opening a project warned three times about writes from a render effect.** `RecentActivity` creates its activity query while its Suspense boundary renders, and the query entry's state signals are created and set during that run. Nothing read them yet, so the writes could not make any finished work stale, but they were reported as `signal#290 written by the render effect <div> child`. **Fixed**: a write from a render effect is reported only when the signal already has subscribers. A binding getter that writes state something reads is still reported (`recorder.test.ts` covers both).
4. **The layout route's params are rewritten on every navigation.** With names in place, the trigger of every navigation reads `router.params / written`: the router keeps the layout match and sets its params to a new, equal, empty object, so anything that reads the layout's params runs again. This is a router behavior, and changing it changes production bytes, so it is not fixed here; see the decision in [DT-8f](./checkpoints/dt-8f.md).
5. **The slowest work is the 5,000-row records table, as expected.** Clearing the filter recreates every row (16,004 runs, 233.6 ms in a development build with recording on); narrowing it to a few rows disposes the rest (43.3 ms); leaving the page disposes the table (79.1 ms). These are development-build numbers with the recorder attached; the production cost of the same operations is measured by the benchmarks, not here. No change.
6. **Control flow and package-built bindings have no source location.** `For render effect`, `Outlet render effect`, and the router `Link`'s `<a> aria-current` are created inside Benos packages, which are not compiled with the application's development transform, so they show no `file:line`. The chain from them still reaches the user's write and its line (finding 5's table). Recorded as a limit in [devtools.md](./devtools.md); no change.
7. **The Query panel showed an aborted request faithfully.** The session left the project page about 600 ms after opening it, inside the activity request's simulated 600 ms delay. Afterwards the Query panel showed the `activity` entry for `"signals"` as `pending`, not fetching, with no observers: the request was aborted when its last observer left, and the next visit fetches it again. Correct behavior, shown correctly.

## What the session did not find

- **No leaks.** No root made during the session was left with subscribed effects, and no render root lost its host.
- **No repeated writes and no near-cycles.** No signal was written twice in one flush, and no effect ran more than ten times in one.
- **The module panels matched the page.** At the end, the Router panel showed the overview route idle with no blockers; the Query panel showed the default cache with the `projects`, `project`, and `activity` queries, the first two successful and `activity` pending after its aborted request (finding 7); the Async panel showed no pending resources, boundaries, or transitions on the overview. The project form is created per visit of the project page, so the Forms panel listed it on that page (the end-to-end test checks it there) and not on the overview after it was released.

## Reproducing

```bash
pnpm build
node packages/devtools-extension/scripts/build.mjs --no-zip
pnpm --filter @benosjs/dashboard exec vite --host 127.0.0.1 --port 4174
node scripts/devtools-session.mjs --out session.json
```

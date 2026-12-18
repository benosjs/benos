# DT-8d — "Why did this update?" and the recorder

**Status:** DT-8c was not reviewed at a separate stop. On 2026-12-11 the user authorized finishing the road-to-1.0 plan without further stops: "keep going until you finish our plan for benos merge whenever needed and after finishing do a final release". That quote is the approval for this step. Before building it, the `devtools` branch was rebased onto `main` at `0510817` (0.8.1, the pixel packages, the inline-Suspense stream fix, and the faster JSX compiler); see "Rebase" below. Nothing is pushed yet.

## Delivered

- **The recorder** in the agent (`packages/devtools/src/recorder.ts`), fed by the connected-level sinks DT-8b built (no new core or DOM site):
  - **Flushes** are the unit. Each has its trigger, its writes, the runs of every computation in it (computeds and effects, with time and self time), the DOM updates among them, its duration with the recorder's own time subtracted, and that overhead.
  - **Triggers**: the event the DOM dispatched (`click on <button>`, with the event binding's location), or the first write (`count written`, with its source frame when stacks are on), or `effects and mounts`.
  - **Causes**: a run's changed sources are read from the kernel's edges at run start, plus sources that changed while it ran (an effect's computed sources are refreshed lazily inside its run, so they still look unchanged at its start).
  - **Stacks** (optional): one per write; the first frame outside Benos, the agent, and dependencies is the write's location.
  - **Bounded**: 100,000 writes and runs by default, oldest flushes dropped and counted; nodes are described lazily, at the first question, and forgotten when no kept flush refers to them.
- **"Why did this update?"** (`recording.ts`, pure functions over the recording as JSON): from any DOM update (or any run), the chain back through computeds to the writes, with each write's versions, the computation that made it (an effect that writes), its flush's trigger, and its source frame. Diamonds show a node once. **Original source** resolves a frame through the module's source map, read from the page's own origin only when the user asks (`source.resolve`).
- **Reports**: run count, total, self, average, and maximum time per computation (sortable); **possible leaks** (roots made during the recording still alive with subscribed effects, with the creating stack when stacks are on, and render roots whose host left the document undisposed); **repeated writes** (a signal written more than once in a flush, writes from inside render effects, effects that ran more than ten times in a flush); slow flushes (over 16 ms).
- **Highlight updates**: each updated element's outline flashes in the overlay, blue, yellow, or red by how often it updated in the last second.
- **Performance track** (optional): each flush as a `performance.measure` with Chrome's extensibility `detail`, so it shows on a **Benos** track in the Performance panel.
- **Save and open**: the recording as a local JSON file; an opened file answers every question with the same functions, without the page.
- **The Recorder tab** in the panel: a tab bar (Inspector, Recorder) above the existing Inspector, which stays mounted so a node link in a chain opens there. Record and stop, options (stacks, highlight updates, Performance track), clear, save, open, report; the flush table; a flush's warnings, DOM updates, writes, and other runs; the chain under the selected update.
- **Protocol**: `record.start {stacks, highlight, measure, limit}`, `record.stop`, `record.clear`, `record.status`, `record.flushes`, `record.flush`, `record.chain`, `record.report`, `record.export`, `source.resolve` (the first asynchronous answer; the agent now sends a promise's result when it settles), and the events `record.state` and `record.flush`. The hook gained `observeRoots()` for the leak report. Every answer is shape-checked in the panel, as before.
- **Agent fix found while measuring**: the id table swept collected entries every 1,024 new ids, which is quadratic in a long recording (a full pass over all ids each time); it now sweeps when the table has doubled.

What the Recorder shows for one click on the test app's counter:

```text
 #  Time     Trigger            Writes Runs DOM Duration   │ Flush #3  0.09 ms
 3  1.204 s  click on <button>       1    3   2  0.09 ms   │ click on <button> · devtools-fixture.tsx:14:9
                                                           │ DOM updates 2
                                                           │   <button> child    0.02 ms  why?
                                                           │   <p.double> child  0.01 ms  why?
                                                           │ Why did this update?
                                                           │ └ <button> child (render effect) devtools-fixture.tsx:16:17
                                                           │   └ written count, version 0 → 1 in click on <button>, flush #3
                                                           │     at onClick /tests/browser/devtools-fixture.tsx:14:32 → original source
```

## Recording cost

`benchmarks/js-framework-benchmark/devtools-cost.mjs` gained two variants, `recording` (the agent connected and recording, stacks off) and `recording-stacks`, and `JFB_VARIANTS`/`JFB_CASES` to run a subset. Chromium, development bundles, the compiler's development output at `optimization: 'none'`, rows click-to-paint from a trace, 9 rounds after 2 warmups, variants interleaved in every round; base is `0510817`'s development build. Median [min–max] in milliseconds, ratio against base. **The machine was heavily loaded by other sessions (load average 9–12 throughout)**, so the spreads are wide and the absolute numbers are higher than DT-8b's; read the ratios between columns of the same row.

| Case                  | Base development    | Connected                  | Recording                  | Recording with stacks      | Recording ÷ connected |
| --------------------- | ------------------- | -------------------------- | -------------------------- | -------------------------- | --------------------: |
| Create 1,000 rows     | 52.5 [48.1–61.8]    | 57.1 [54.5–72.4] 1.088×    | 84.5 [80.1–99.1] 1.610×    | 82.0 [76.8–104.4] 1.563×   |  1.48× (stacks 1.44×) |
| Replace 1,000 rows    | 50.5 [49.8–57.8]    | 60.6 [56.4–63.3] 1.201×    | 83.1 [79.3–101.3] 1.644×   | 85.4 [79.8–98.2] 1.691×    |  1.37× (stacks 1.41×) |
| Update every 10th row | 16.0 [14.3–17.3]    | 13.8 [13.0–15.9] 0.863×    | 15.1 [14.8–20.0] 0.941×    | 18.3 [15.9–21.0] 1.140×    |  1.09× (stacks 1.33×) |
| Create 10,000 rows    | 479.2 [457.9–519.9] | 545.4 [507.3–623.2] 1.138× | 775.5 [729.0–846.2] 1.618× | 757.1 [732.2–902.7] 1.580× |  1.42× (stacks 1.39×) |

The raw samples are in `benchmarks/js-framework-benchmark/results/devtools-recording-cost-2026-12-11.json`.

- **Recording costs about 1.4–1.5× the connected level on row creation and replace**, where every run is a new node that gets an id and a record. Updating every 10th row, where nodes already have ids, costs 1.09× (1.33× with stacks, one stack per write). Stacks add little to creation, because the row benchmarks write few signals. There is no budget for recording (decision 2 of DT-8a); it runs only while the user records.
- Two earlier runs of this step, before the id-table fix (same load), put recording at 1.55–1.67× connected on create 1,000 rows and 2.1–2.7× on create 10,000. The doubling sweep took most of the 10,000-row excess; describing nodes lazily instead of on first sight made no difference within the spreads.

## Tests

- **Recorder** (16, Vitest, `packages/devtools/tests/recorder.test.ts`): a diamond (the shared write shown once), nested computeds, a batch (one flush, both writes), an effect that writes (the write names the effect), an event handler (the trigger, the DOM update, and its chain to the write), a timer with stacks (the frame in the test file), repeated writes, a write from a render effect, an effect that runs 15 times in one flush, run counts and times, a leaked `createRoot` with its creating stack (and gone once disposed), a render root whose host was removed, the limit dropping old flushes, events and stop, a saved recording giving the same chains, nothing evaluated while recording, and stack parsing for V8 and Gecko formats.
- **Source maps** (4): a generated position mapped back through the compiler's own map, an inline map, a linked map, and another origin refused.
- **Panel** (6, `packages/devtools-extension/tests/recorder.test.tsx`): recording only on request with the chosen options, the flush table with malformed rows dropped, a flush's warnings, frames, and updates, the chain and its original-source line, the report's leaks, repeated writes, and sortable computations, a chain link opening the Inspector, and a saved recording answered without the page.
- **Browser** (`tests/browser/devtools-agent.spec.ts`, Chromium, Firefox, WebKit): a click recorded, the text update's chain to the write, the highlight overlay, the write's frame in the fixture and its original line through Vite's source map (not in WebKit; see below). **Extension** (`devtools-extension.spec.ts`, Chromium): the Recorder tab records a click and explains the update in the real panel page.

## Checks run

On this step's commit: the devtools package's 78 tests, the 85 panel and sidebar tests, the retention tests (`--expose-gc`), and the 133 core and DOM tests with an agent attached; ESLint, Prettier, and the extension's typecheck; and the devtools browser specs, **25 passed** (the agent in Chromium, Firefox, and WebKit; the extension in Chromium; 14 skipped are the extension tests in Firefox and WebKit). The full set (`pnpm build`, `pnpm test`, `pnpm lint`, `npx tsc -b`, `pnpm size`, the production-bytes proof, the gallery and dashboard builds, and every browser suite) runs on the final branch at [DT-8f](./dt-8f.md); this step adds no production code, and the recorder lives in the agent, which only the extension injects.

## Rebase

`devtools` was rebased from `3ee110d` onto `origin/main` at `0510817`. Conflicts: `tsconfig.json` (both sides added a project reference; both kept), the compiler (main's faster compiler added `typescript: 'preserve'`, which prints the AST without a second Babel pass; the devtools labels are a Babel plugin, so **development output with `preserve` still takes the Babel pass**, without the TypeScript transform, and production output keeps main's fast path; a test covers labels and locations with `preserve`), and the compiler tests (both sides' new blocks kept). `scripts/check-production-unchanged.mjs` now also compares the pixel package's bundles. After the rebase: `pnpm test` 1,055 tests in 86 files, `pnpm lint`, `npx tsc -b`, `pnpm size` unchanged, all 25 runtime production bundles byte-identical to `0510817`, the gallery and dashboard builds, and `pnpm test:browser` 555 passed and 12 skipped.

## Not verified, and limits

- **The panel inside real DevTools** (as at DT-8c): the Recorder tab is tested as the extension's panel page, which reaches the tab through the background exactly as in DevTools, but Playwright cannot open DevTools. The **Performance track** needs DevTools' Performance panel to see; the test only checks that recording with `measure` runs.
- **WebKit and tail calls.** WebKit implements proper tail calls, so a handler such as `() => count.set(count() + 1)` leaves no frame of its own; the write has no user frame there, and the trigger is still named by the event.
- **Leaks are possible leaks.** A `createRoot` made on purpose during the recording (a store) is listed too; the report says what it found, not that it is wrong.
- **DOM updates without binding records.** Elements created before the first panel connection have no binding records (DT-8b), so their updates show as render-effect runs under **Other runs**, still with **why?**. The panel's banner offers the reload that records bindings from load.

## Next

DT-8e: the module panels (router, query, forms, async, server-rendered pages).

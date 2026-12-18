# Developer experience findings (Phase 15)

Findings recorded while building and using Phase 15's tools, per the plan's
step 15g.

## A Suspense boundary that falls back remounts its content and fetches again

Found while testing `@benosjs/testing`'s `controlledLoader` (2026-12-11). When
a resource read with `read()` inside visible `<Suspense>` content changes its
key outside a transition, the boundary disposes the content and stages it
again (`packages/async/src/index.ts`, `observe`). The disposed resource's
request is aborted, and the remounted component starts a second request for
the same key: two requests, and any local state in the content resets.

This matches the documented behavior ("without a transition, the boundary
would switch back to its fallback"), but the second request is waste. Options
for a later change to `@benosjs/async`: keep the content mounted but held (as
hydration already does with `hold()`) and reveal it when its tokens settle, or
let a remounted resource adopt an in-flight request for the same key from its
predecessor. Both change when user code runs, so they are raised first.
`controlledLoader.resolve` settles every pending request for a key, so tests
pass either way.

## Template ids collide when the same file is compiled twice

Found while building the tutorial (2026-12-11). The compiler names a template
`<file>:<position>`, and the DOM runtime caches template prototypes by that id
per document (`packages/dom/src/index.ts`, `templatePrototypes` and
`directTemplatePrototypes`). Two different sources compiled under the same file
name reuse the first one's prototype: the tutorial's lesson 5 rendered into
lesson 1's `<button>`. Apps never compile two sources under one name, and
today's Vite integration reloads the page on edits, so nothing ships broken.
Hot module replacement that keeps the page (15d) must not reuse stale
prototypes: in development the id should include a hash of the template's
markup. The tutorial gives each compile its own file name.

## New packages need a first manual publish

npm only allows trusted publishing on a package that already exists
(`docs/release-checklist.md`). `@benosjs/testing` is new, so its first version
must be published by a maintainer (or a placeholder version published to set up
trusted publishing) before the release workflow can publish it.

## The devtools recorder and profiler on the dashboard (15b)

Phase 15 step 15b ([DX-15b-6](./checkpoints/dx-15b-6.md)) ran
`scripts/devtools-session.mjs` on the dashboard again (2026-12-18, Chromium
from Playwright 1.63, development builds, load average 9–14). The session is
DT-8f's: ten ordinary steps recorded with stacks on, now with retention
tracking on from the start, followed by the profiler, a time-travel round
trip, and a leak scan after three forced garbage collections. 34 flushes,
84 writes, 36,410 runs, 0 dropped, as in DT-8f.

### Recording costs a tenth of what it did on the largest flush

The slowest flush is still #26, clearing the records filter, which recreates
5,000 rows (16,004 runs). It took 173.2 ms with 19.5 ms of recorder time on
top; in DT-8f, on a less loaded machine, it was 233.6 ms with 114.1 ms on top.
The rows benchmark agrees: recording costs 1.05–1.22× the connected level
(1.38–1.53× with the 0.8.1 recorder in the same rounds;
[DX-15b-6](./checkpoints/dx-15b-6.md)). The recorder's own time is now
estimated rather than measured per run, because reading the clock four times
per run cost as much as the bookkeeping.

### Fixed: rows disposed soon after a large flush lost their component

The first run of the new **By component** report put 35,993 computations under
`(no component)`: the bindings of the records table's rows. To keep large
flushes cheap, fast runs are described when the report is read, and by then
the rows had been disposed by the next navigation, which unlinks each row from
its table. The agent now looks a recorded node's component up after the flush
(in an idle callback) or, if a disposal comes first, just before it.
**Partly fixed**; tested with and without the idle callback, and with a
table narrowed, widened, and disposed at once (`profiler.test.ts`). On the
dashboard, the rows of the table's first mount (20,007 computations) are now
counted under `LargeTable`, but the 16,006 bindings of the rows recreated by
clearing the filter are still under `(no component)` when the report is read
after leaving the page. The unit fixtures that imitate this pass, so the cause
on the dashboard is not established; it is left open in
[DX-15b-6](./checkpoints/dx-15b-6.md). The rows' times are still counted, by
computation, and their chains are unaffected.

### The flame chart says the table is all `<For>`

Flush #26's flame chart is one level deep: the `<For>` render effect of
`LargeTable` took 99.3 ms, the next longest run 12.8 ms, and 14,004 of the
16,004 runs (the shortest) are not drawn. Across the session the same effect
ran 8 times for 242.6 ms (**runs**: 55.1 ms when the table first mounts,
67.6 ms when a filter key removes most rows, 99.3 ms when clearing the filter
brings them back). Nothing in user code is nested inside it: the cost is the
rows' creation, which the benchmarks already track. No change.

### Time travel across a navigation shows the old route at the current address

Travelling from the overview back to the write that filtered the records by
"core" rewrote 19 signals and found 8 gone. The page showed the records page
again (the router's `router.location` and match signals were restored), but:

- the address bar still said `/`: travel writes the router's signals, not the
  browser history;
- the table showed all 5,000 rows, not the filtered ones: the records page had
  been disposed, so its `filter` signal was one of the 8 gone, and the page
  was mounted again with a new one.

**Back to present** restored the overview. This is travel doing what it says
(it restores signals that still exist), but across a navigation it is
misleading. Not changed here; the options are a decision in
[DX-15b-6](./checkpoints/dx-15b-6.md).

### No leaks, and nothing retained

The scan found no root outliving its owner, no removed host, and no root left
from the recording. With retention tracked from before the first step and
garbage collected three times before the scan, every one of the 103 components
disposed during the session (20 kinds, from 32 `Card`s to one `SettingsPage`)
had been collected. In the first session, without forcing collection, 38 were still in memory at the scan: the
collector had simply not run yet, which is why the panel says to collect
garbage first.

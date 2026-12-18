# Checkpoint ui-14c — data grid

**Approval:** autonomous work on the plan, authorized by the user on
2026-12-11: “keep going until you finish our plan for benos merge whenever
needed and after finishing do a final release”.

## What changed

| Item / file                       | Notes                                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `data-grid` registry item         | `registry/source/components/data-grid.tsx`, `css/data-grid.css`, `items/data-grid.json`, built into `registry/v1`                          |
| `docs/ui/components/data-grid.md` | API, sorting, selection, windowing, limits, accessibility                                                                                  |
| Gallery                           | `examples/ui-gallery/src/catalog/data-grid.{tsx,css}` (`DataGridSamples`, 10,000 rows, light/dark/RTL panels), two lines in `main.tsx`     |
| `benchmarks/data-grid/`           | Standalone package with its own `package.json` and lockfile; TanStack packages are its devDependencies only; root script `bench:data-grid` |
| `.prettierignore`                 | `benchmarks/data-grid/results`, like the JFB results directory                                                                             |

`DataGrid<Row>` is an ARIA grid (`role="grid"`, rowgroups, rows,
columnheaders, gridcells):

- Typed columns: `key`, `header`, `value(row)`, optional `cell(row)`,
  `numeric`, `width`/`minWidth`, `sortable: false`, `compare`.
- Sticky header inside the scroll container, so horizontal scrolling keeps
  header and body aligned. Columns are a CSS grid template shared by the header
  and every row.
- Sorting: header buttons, three-step cycle, `aria-sort`, stable, empty values
  last in both directions, `Intl.Collator` (numeric) for text. Controlled
  (`sort` + `onSortChange`) or uncontrolled (`defaultSort`). One sort builds a
  `Uint32Array` of row indexes over values read once per row; rows are never
  copied.
- Selection: checkbox column, select-all with indeterminate state, Space on a
  cell, a `Set` of row keys, controlled (`selected` + `onSelectionChange`) or
  uncontrolled (`defaultSelected`). Selection follows rows through sorting.
- Windowing: fixed row height, overscan, body sized to every row so the
  scrollbar is right, `aria-rowcount` and per-row `aria-rowindex`. Rows are
  recycled through a keyed `For` over slots: a position that stays keeps its
  element, an entering position takes over a leaving row's element, so a
  scroll step rewrites a few cells and moves a few elements; DOM order always
  equals display order.
- Keyboard: one tab stop (roving tabindex), arrows (Left/Right follow the
  reading direction), Home/End, Ctrl+Home/End, PageUp/PageDown, Enter/Space on
  headers, Space on cells. The focused row stays rendered (pinned) when it
  scrolls out of the window, so focus is never lost to a recycled row.
- Conventions: getter-backed props through `mergeProps`/`splitProps`,
  callback `ref` (once), `class` passthrough, native `div` attributes with
  every own prop name omitted from the intrinsic type (`rows`, `label`,
  `height`, `selected`, … collide with native attributes), `benos-` BEM
  classes, logical properties, token variables with fallbacks, reduced motion,
  RTL, dark mode through tokens, `dir="auto"` on text cells.

## Tests

- `tests/browser/data-grid.spec.ts` (fixture
  `tests/browser/data-grid-fixture.{html,tsx}`): 15 tests × Chromium,
  Firefox, WebKit = 45, all passing. Axe in light, dark, light RTL and dark
  RTL for the uncontrolled, controlled and empty grids and for a scrolled 10k
  grid; callback ref once; grid semantics and sticky header; sorting by mouse
  (cycle, stability, empty values last, events) and by keyboard (Enter, Space,
  one tab stop) in LTR and RTL; selection (row, select-all, indeterminate,
  Space, accessible names, selection follows rows through sort); controlled
  sort and selection; 10k rows render at most 16 rows, the body is
  320,000 px, scrolling to row 5,000 shows rows whose `aria-rowindex` matches
  their data, sorted in DOM order, right under the header; keyboard
  navigation in LTR and RTL across 10k rows (Ctrl+End to the last row, focus
  kept while the focused row is scrolled out of the window, Tab leaves in one
  step); numeric cells on the inline end in RTL; empty state.
- `tests/ui-data-grid.test.ts` (vitest, `packages` project): 7 tests for the
  pure helpers `dataGridRange`, `sortDataGridIndexes`, `nextDataGridSort`.
- `tests/ui-data-grid.types.ts`, added to `tests/tsconfig.types.json`.
  `pnpm typecheck:types` passes.
- `pnpm registry:build`, `pnpm registry:check` (194 files),
  `pnpm check:doc-examples` (101 files), `pnpm gallery:build`, gallery
  `tsc`, eslint and prettier on the changed files.

## Benchmark

`pnpm bench:data-grid`: Benos `data-grid` against `@tanstack/table-core`
9.3.1 + `@tanstack/virtual-core` 3.22.1 with vanilla DOM rendering; same rows,
columns, row height (36 px), viewport (960 × 600), overscan (4), markup and
stylesheet; Chromium 153 headless; 2 warm-ups, 15 interleaved rounds. Apple
M2, 1-min load average 1.51 → 1.69 (not a loaded machine). Medians (p25–p75),
ms.

| Workload                    | Benos               | TanStack               | Benos / TanStack |
| --------------------------- | ------------------- | ---------------------- | ---------------- |
| mount 10k (work)            | 3.60 (3.50–3.65)    | 4.90 (4.90–5.10)       | 0.73×            |
| mount 10k (to paint)        | 6.80 (5.35–7.25)    | 6.20 (5.95–7.15)       | 1.10×            |
| mount 100k (work)           | 3.70 (3.60–3.75)    | 22.30 (21.90–22.85)    | 0.17×            |
| mount 100k (to paint)       | 4.40 (4.35–18.00)   | 33.80 (32.05–34.65)    | 0.13×            |
| scroll 100 steps (work)     | 96.80 (92.10–98.35) | 91.50 (89.30–94.80)    | 1.06×            |
| scroll 50 jumps (work)      | 88.40 (83.35–91.30) | 94.00 (91.10–95.75)    | 0.94×            |
| sort 100k number (work)     | 43.70 (42.75–44.80) | 133.70 (132.45–136.20) | 0.33×            |
| sort 100k number (to paint) | 44.40 (43.45–45.50) | 150.10 (133.85–151.40) | 0.30×            |
| sort 100k text (work)       | 97.20 (96.70–98.05) | 136.80 (134.95–137.90) | 0.71×            |
| sort 100k text (to paint)   | 97.90 (97.40–98.70) | 151.20 (150.35–151.20) | 0.65×            |

Both grids showed the same rows after every workload. Raw samples:
`benchmarks/data-grid/results/data-grid.json`.

**Where Benos does not win, and what was done.** The first version lost every
scroll workload (small steps 1.27×, jumps 1.48×). Profiling the scroll steps
in Chromium showed two causes, both fixed in the component:

1. Each cell read `rows`, `rowKey`, `rowHeight` and the selection through the
   `splitProps`/`mergeProps` proxies; the merge proxy's `get` runs
   `Reflect.ownKeys(source).includes(key)` per read, which was the largest
   Benos self time and a large share of the garbage. Props are now read once
   through computeds; Benos script time per step fell by about 30%.
2. Rows were keyed by position, so every entering row was built and every
   leaving row disposed. Rows are now recycled through slots, which brought
   jumps to 0.94×.

Small scroll steps remain about 5% slower (1.06×, overlapping ranges in some
runs). Style and layout are about 70% of a step in both grids; the remaining
Benos overhead is the keyed `For` reconcile, which allocates several `Map`s
and `Set`s per update (visible as garbage-collection time), and moving the
recycled rows to keep DOM order equal to display order. Mount-to-paint for
10k rows is within frame-timing noise (overlapping ranges) while the mount
work is 27% lower.

## Deviations and findings

- Framework findings, not changed here (`packages/*` are out of scope):
  - `mergeProps` reads cost `Reflect.ownKeys(...).includes(...)` per access.
    Components that read props in per-cell bindings pay for it; caching
    `ownKeys` per source (or a `has` check) in `packages/dom` would help every
    component.
  - The keyed `For` reconcile allocates `keys`, `seenKeys`, `oldByKey`,
    `used`, `oldIndexByEntry` and LIS arrays on every update. A fast path for
    “same keys, few moved” would remove most of the scroll-step garbage.
  - Event handlers run batched: DOM written by effects is not in place until
    the handler returns. The grid sets a flag and focuses from its tab-stop
    effect after the rows update. A documented “after flush” hook would make
    this pattern simpler.
  - JSX sets `indeterminate` as an attribute, not the property; the grid sets
    the property from an effect.
- Firefox puts scroll containers in the Tab order. The grid element has
  `tabIndex={-1}` (overridable) because its tab stop is the active cell.
- WebKit skips buttons during Tab navigation by default; the fixture's
  “after” button sets `tabIndex={0}`, as in the batch 8 fixture.
- The vitest test stubs `@benosjs/core`, `@benosjs/dom` and the default JSX
  dev runtime, because vitest compiles the registry `.tsx` with React's JSX
  runtime and the registry source does not resolve `@benosjs/core` from the
  root. Only the pure helpers are tested there; the component is covered in
  the browser.
- In the benchmark, TanStack Virtual counts the sticky header's area as part
  of the viewport (the list offset is passed as `scrollMargin`), so its range
  can include one more row at the top than the Benos grid renders. This favours
  neither side measurably and was left as the library computes it.
- Playwright’s Chromium build for this checkout (1243) was being downloaded by
  another session when work started; the specs ran once it finished. Firefox
  and WebKit were installed by another session and were run as well.

## Open questions (recommended option taken)

1. **Scroll small steps at 1.06×.** The Phase 14 target says the grid beats
   TanStack. Options: (a) accept, record the `For` and `mergeProps` findings
   above as framework follow-ups (recommended, taken); (b) recycle rows in
   blocks of several rows so the list reconcile runs on fewer entries, at the
   cost of more rows in the DOM and slower jumps; (c) give up DOM order
   equal to display order (fewer moves, but worse for screen-reader browse
   mode). Not done: (b) and (c).
2. **Columns are read once.** `columns` and `selectable` are fixed for a
   grid's lifetime (as `SortableTable` reads its columns once); a new grid is
   needed to change them. Recommended: keep for 14c, revisit with column
   visibility/resizing if a block needs it.
3. **Shift-click range selection** is not built in. Recommended: add with the
   data-table block in 14d if it needs it.

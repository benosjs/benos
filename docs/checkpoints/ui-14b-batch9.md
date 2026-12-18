# Checkpoint ui-14b batch 9 — app shell

**Approval:** autonomous work on the plan, authorized by the user on
2026-12-11: “keep going until you finish our plan for benos merge whenever
needed and after finishing do a final release”.

## What changed

Eight registry components, each with TSX, CSS, an item JSON, a docs page, a
gallery tile in the light, dark and RTL panels, type assertions and browser
tests. All are written on `@benosjs/core` and `@benosjs/dom` only:

| Item              | Notes                                                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `sidebar`         | `nav` landmark with labelled groups, `aria-current`, group disclosures, and a rail mode with hidden labels kept as names           |
| `resizable`       | APG window splitter: focusable `separator`s with values and limits, arrows, Home/End, Enter collapse/restore, pointer drag, RTL    |
| `carousel`        | APG carousel: named region, slides as groups with position labels, off-screen slides `inert`, scroll snapping, RTL arrow keys      |
| `menubar`         | APG menubar: roving focus, menus with wrap, Home/End, type-ahead, neighbour menus, Escape/Tab, hover switch, `aria-keyshortcuts`   |
| `navigation-menu` | disclosure navigation (not an ARIA menu): one panel at a time, Escape returns focus, closes on focus leave and outside click       |
| `chart`           | dependency-free SVG bar, line and area chart; `role="img"` with a summary, an always-present data table, token colours, RTL mirror |
| `item`            | media/title/description/actions row; `ItemGroup` as a list; `href` makes only the title a link stretched over the item             |
| `typography`      | `Prose`, `Heading` (level separate from size) and `Text`; logical borders and indents                                              |

`chart` covers the plan's “Charts” target. Series keys and the x key are
checked against the row type.

## Tests

- `tests/browser/batch9.spec.ts`: 37 tests × Chromium, Firefox, WebKit = 111,
  all passing. Axe in light, dark, light RTL and dark RTL for every
  component and callback ref once; sidebar axe with the rail collapsed,
  landmark, current page, rail names, group disclosure and inline-start
  placement in LTR and RTL; resizable semantics, keyboard and pointer drag in
  LTR and RTL; carousel roles, hidden slides, arrow keys and scrolling in the
  reading direction; menubar axe with each menu open, roving focus, menu
  navigation, switching, selection, pointer behaviour; navigation-menu axe
  with a panel open, disclosure, Escape, focus leave and outside click; chart
  axe with the table shown, name and description, table values, bar heights,
  RTL mirroring, token colours in dark mode; item list semantics and
  stretched link; typography levels, sizes and blockquote border.
- `tests/ui-batch9.types.ts` in `pnpm typecheck:types`. Two
  `@ts-expect-error` lines in the chart series check were on the wrong line
  while the file was being edited; they are fixed and the whole types project
  passes.
- `pnpm registry:check`, `pnpm check:doc-examples`, `pnpm gallery:build`,
  eslint and prettier.

## Deviations and findings

- The menubar and navigation-menu popups open below their buttons and are
  not portaled, so an ancestor with `overflow: hidden` clips them; both docs
  pages say so. Recommended: keep this for now and portal them through
  `overlay-host` if a block needs it.
- Framework finding, not changed here: JSX elements created inside an
  expression within `<svg>` are not given the SVG namespace by the renderer.
  `chart` therefore draws its marks with `createElementNS` in an effect.
  Together with the SVG attribute typing gap recorded in batch 5, this
  belongs in `packages/dom`.

## Catalog count

50 → 58 of 59 shadcn/ui entries. The last entry, data table, is closed by the
14c data grid.

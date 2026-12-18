# Phase 14 — Blocks and UI: brief

**Branch:** `feat/ui-catalog`, cut from `origin/main` at 0510817.
**Plan source:** [Benos-final-version.md, Phase 14](./Benos-final-version.md#phase-14--blocks-and-ui).
**Approval:** the user authorized autonomous work on the plan on
2026-12-11: “keep going until you finish our plan for benos merge whenever
needed and after finishing do a final release”. Under that approval each step
below gets its own commit and checkpoint instead of a stop; the pull request is
the review point. This branch is not merged, tagged, or published from here.
**Status:** all steps done (2026-12-17); outcome and open questions in
[UI-14e](./checkpoints/ui-14e.md).

## Gap

The default (non-pixel) registry style has 19 components plus the `field`
stylesheet and the `overlay-host` support item. shadcn/ui's catalog has 59
entries. Blocks are not built yet. The data table is a sortable table without
virtualization.

## Targets

| Target                                                             | How it is checked                                                |
| ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| Component catalog at least equal to shadcn/ui's                    | Gap list in [ui/catalog-gap.md](./ui/catalog-gap.md), re-counted |
| Blocks: auth, dashboard, settings, data table, marketing, checkout | Registry items that build in the gallery                         |
| Virtualized data grid that beats TanStack Table + Virtual          | `benchmarks/data-grid`, same data, same browser, same rounds     |
| Charts                                                             | A `chart` registry item with an accessible table fallback        |
| Accessible in Chromium, Firefox, WebKit, with RTL and dark mode    | axe + keyboard Playwright specs per batch                        |

## Steps

- **14a — Gap list.** Every shadcn/ui entry, what Benos has, and the batch
  that closes the gap. Ordered by how often the component is used.
- **14b — Components in batches of five to eight.** Each batch adds, for every
  component: `registry/source/components/<name>.tsx`,
  `registry/source/css/<name>.css`, `registry/source/items/<name>.json`, a
  docs page in `docs/ui/components/`, a gallery section rendered in the light,
  dark and RTL panels, a type test, and a Playwright spec (axe in light, dark
  and RTL; keyboard in LTR and RTL) that runs in Chromium, Firefox and WebKit.
- **14c — Data grid.** `data-grid` registry item: fixed header, sorting, row
  selection, windowed rendering. `benchmarks/data-grid` compares it with
  `@tanstack/table-core` + `@tanstack/virtual-core` (devDependencies of that
  benchmark package only) on the same rows: mount 10k and 100k rows, scroll,
  sort.
- **14d — Blocks.** Registry items built from the components, `@benosjs/forms`
  and `@benosjs/router` where they apply.
- **14e — Gallery, docs, registry check, changelog.**

## Conventions kept

- Components follow the existing items exactly: getter-backed props through
  `mergeProps`/`splitProps`, a callback `ref`, `class` passthrough, `benos-`
  BEM class names, logical CSS properties, token variables with fallbacks,
  `prefers-reduced-motion`, `dir="auto"` on user text.
- Interactive behaviour reuses `@benosjs/primitives` where an existing
  primitive fits (dialog, menu, popover). Simple WAI-ARIA patterns
  (disclosure, toggle buttons, radio-like toolbars, listbox combobox, grid
  calendar) are written in the component so that no new Zag machine, peer
  dependency or primitive export is needed. Adding Zag machines to the
  published primitives package is a public API change and is left as a
  follow-up where noted.
- Blocks use `registry:component`. A new `registry:block` type would make
  every released CLI (0.2.x–0.8.x) reject the whole index, because the CLI
  validates each index entry's type.
- No changes to `packages/core`, `packages/dom`, `packages/server`,
  `packages/compiler` or `packages/vite`. Framework needs found on the way are
  written into the checkpoints.

## Risks

- The machine is shared with other sessions; benchmark numbers taken with a
  one-minute load average above 3 are labelled “loaded machine”.
- Browser ports 4173–4175 are shared; every Playwright run takes the
  scratchpad lock first.

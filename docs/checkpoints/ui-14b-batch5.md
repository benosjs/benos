# Checkpoint ui-14b batch 5 — display components

**Approval:** autonomous work on the plan, authorized by the user on
2026-12-11: “keep going until you finish our plan for benos merge whenever
needed and after finishing do a final release”.

## What changed

Eight registry components, each with TSX, CSS, an item JSON, a docs page, a
gallery tile in the light, dark and RTL panels, type assertions and browser
tests:

| Item           | Notes                                                                                     |
| -------------- | ----------------------------------------------------------------------------------------- |
| `alert`        | info, success, warning, danger; static by default, `live` announces with `alert`/`status` |
| `avatar`       | image with initials fallback on missing or failed `src`; same accessible name either way  |
| `breadcrumb`   | `nav` landmark, ordered list, `aria-current="page"`, hidden separators                    |
| `skeleton`     | text, rect, circle; `aria-hidden`; pulse stops under reduced motion                       |
| `progress`     | labelled `progressbar`, clamped values, `valueText`, indeterminate state, RTL fill        |
| `spinner`      | `role="status"` with a label, or hidden when labelled elsewhere                           |
| `kbd`          | `Kbd` and `KbdGroup` (nested `<kbd>`), LTR key order inside RTL text                      |
| `aspect-ratio` | CSS `aspect-ratio` box for media                                                          |

Shared scaffolding for later batches: `examples/ui-gallery/src/catalog/`
(one section file and one stylesheet per batch, wired into every gallery
panel), and `tests/browser/catalog-helpers.ts` (fixture rendering and the
axe check).

## Tests

- `tests/browser/batch5.spec.ts`: 26 tests × Chromium, Firefox, WebKit = 78,
  all passing. Every component runs axe in light, dark, light RTL and dark
  RTL, and checks its callback ref runs once. Behaviour tests cover live
  roles, the RTL accent border, image fallback names, breadcrumb landmark and
  Tab order, progress values/clamping/updates/RTL fill, spinner names, kbd
  order in RTL, and the aspect ratio.
- `tests/ui-batch5.types.ts` in `pnpm typecheck:types`.
- `pnpm check:doc-examples` (65 files), `pnpm registry:check`,
  `pnpm gallery:build`, gallery `tsc`, eslint and prettier on changed files.

## Deviations and findings

- WebKit skips links during sequential Tab navigation by default (already
  recorded in `docs/ui-plan.md`). The breadcrumb Tab-order assertion runs in
  Chromium and Firefox; WebKit checks the links are focusable.
- Framework typing gap, not changed here: Benos's generated JSX types model
  SVG elements with HTML attribute names, so presentation attributes such as
  `fill`, `stroke-width`, `focusable` and the path `d` attribute are not
  accepted. The spinner sets `fill` and `stroke-width` in CSS instead. A fix
  belongs in `packages/dom`'s JSX type generator.

## Catalog count

21 → 29 of 59 shadcn/ui entries.

# Checkpoint ui-14d — blocks

**Approval:** autonomous work on the plan, authorized by the user on
2026-12-11: “keep going until you finish our plan for benos merge whenever
needed and after finishing do a final release”.

## What changed

Six blocks. Each one is a `registry:component` item (not `registry:block`, so
released CLIs still accept the index) with TSX, CSS, an item JSON whose
`registryDependencies` lists every registry component it imports, a docs page
in the new `docs/ui/blocks/` (with a README index), a gallery tile in the
light, dark and RTL panels, type assertions and browser tests:

| Item               | Built from                                                                                 | Notes                                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth-block`       | alert, button, card, checkbox, input, field + `@benosjs/forms`, `@benosjs/query`           | sign-in/sign-up, error summary that takes focus and links to fields, forgot-password link, `onSubmit`; server `issues` map to fields           |
| `dashboard-block`  | avatar, badge, button, card, chart, sidebar, table                                         | sidebar shell, stat cards with spoken trend text, chart with a "Show data table" toggle, activity table; `onNavigate` for client routing       |
| `settings-block`   | alert, alert-dialog, button, card, input, separator, switch, tabs, textarea, field + forms | profile form, notification switches, danger zone confirmed in an alert dialog; controlled `tab` for URL sync; save status in a `status` region |
| `data-table-block` | checkbox, input, label, pagination, table                                                  | text filter, `aria-sort` header buttons, page-scoped select-all (mixed state), row selection, pagination, `status` with counts                 |
| `marketing-block`  | accordion, badge, button, card, separator                                                  | hero with link CTAs, feature grid, pricing cards (link or `onChoosePlan` button), FAQ accordion, footer nav                                    |
| `checkout-block`   | alert, button, card, input, native-select, separator, field + forms                        | order summary with `Intl` money, contact/shipping/payment fieldsets, Luhn + expiry checks, error summary; layout only, no payment integration  |

Shared choices:

- Every visible string is a `copy` prop with English defaults (exported as
  `<block>Copy`), so the gallery's RTL panel renders the blocks in Arabic.
- The form blocks validate with a small Standard Schema written in the block
  (`rules()`), so no Zod/Valibot dependency is added. Callbacks go through a
  `mutation()` so `form.submitting()`, `form.error()` and server-side
  `issues` work as documented in `docs/forms.md`.
- `dir` is passed to the Zag-backed parts (tabs, alert dialog, accordion) so
  arrow keys follow RTL.
- Prop types are `Omit<JSX.IntrinsicElements[root], keyof OwnProps |
'children'> & OwnProps`, which removes every collision with the generated
  shared attribute names (`title`, `rows`, `columns`, `items`, …).

Other files:

- `examples/ui-gallery/src/catalog/blocks.{tsx,css}` and two lines in
  `examples/ui-gallery/src/main.tsx` (after the data-grid section).
- Root `package.json` devDependencies: `@benosjs/forms` and `@benosjs/query`
  (workspace), plus the lockfile. Registry sources live at the root, so the
  gallery's Vite build resolves their imports from the root `node_modules`,
  the same reason `@benosjs/router` and `@benosjs/primitives` are already
  root devDependencies. Adding them to the gallery's own `package.json` would
  not have helped.
- `tests/tsconfig.types.json`: paths for `@benosjs/forms` and
  `@benosjs/query` (source, like router), and `ui-blocks.types.ts` in the
  include list.
- `pnpm check:doc-examples` already covers `docs/ui/**`, so no script change.

## Tests

- `tests/browser/blocks.spec.ts`: 32 tests × Chromium, Firefox, WebKit = 96,
  all passing; Chromium also 128/128 with `--repeat-each=4`. Every block runs axe in light, dark, light RTL and
  dark RTL and checks its callback ref runs once. Behaviour: auth empty
  submit focuses the summary, links move focus to fields, the summary follows
  edits, sign-in and sign-up submit, password pair and terms validation,
  server issues under a field; data table filter, sort both ways, row and
  page selection (mixed state), pagination, empty state, keyboard sort,
  selection and paging in LTR and RTL with mirrored columns; settings tabs
  with arrow keys in LTR and RTL, switch save, profile focus on the first
  invalid field and saved values kept, danger-zone dialog starting on Cancel,
  Escape and confirm returning focus to the trigger (LTR and RTL, with axe on
  the open dialog); checkout summary of 10 problems, card checksum, expired
  card, link focus, successful submit with totals, failed submit alert, LTR
  card fields in RTL; dashboard `onNavigate` on click and Enter without
  leaving the page, table toggle, sidebar at the inline start in RTL; marketing
  plan callback, FAQ keyboard, footer links.
- The spec first ran in Chromium only, while Firefox and WebKit were not
  installed; once another session installed them, the full catalog run
  covered all three. Port 4173 was held by an unrelated local server, so the
  runs used a scratch Playwright config with the same Vite config on port 4176.
- `tests/ui-blocks.types.ts` (copy keys, discriminated submissions, chart
  series keyed to the row type, required props).
- `pnpm registry:build` / `pnpm registry:check` (194 files),
  `pnpm check:doc-examples` (101 files), `pnpm gallery:build`, gallery `tsc`,
  a smoke load of the built gallery (all three panels render every block, no
  console errors), eslint and prettier on changed files.
- `pnpm typecheck:types` passes.

## Deviations and findings

- **Benos Start does not exist yet** (Phase 13 has not started; it appears
  only in `docs/Benos-final-version.md`). The blocks are built on
  `@benosjs/forms` and plain `href`s with optional router hooks; a Benos
  Start loader can supply the same props later.
- **Router integration is optional, not a dependency.** The dashboard takes
  `href`s plus `onNavigate(item, event)`, called on plain left clicks and
  Enter (modifier clicks still open new tabs); the docs show it with
  `router.href()` and `router.navigate()`. The settings block exposes a
  controlled `tab` and `onTabChange` for URL state. `@benosjs/router` reaches
  projects only through `@benosjs/forms`' own dependency. A `Link`-component
  prop was rejected because `Sidebar` renders its own anchors and the router
  only navigates to typed route targets, not strings.
- The blocks do not depend on `data-grid`; the data table works on the rows
  passed in and the docs point to a virtualized grid for very large sets.
- The Benos compiler rejects `await` inside JSX attribute functions ("await
  and yield are not supported in JSX bindings"). The auth docs example
  defines its async handler outside JSX. Worth a line in the compiler docs.
- Button colours transition for 120 ms after a theme switch; axe run during
  the transition can report a false contrast failure. The blocks spec waits
  for `document.getAnimations()` to finish before axe. Earlier batch specs
  do not, and could flake the same way.
- The checkbox and switch inputs sit under their drawn control, so
  Playwright's `check()` cannot click them; the spec uses the keyboard.
- The gallery bundle is now 560 kB minified (Vite's 500 kB warning), because
  forms, query and router join it. The gallery is a demo page, so it is left
  as one chunk.
- No existing component was changed and no bugs were found in them.

## Open questions

- **Copy vs. i18n library.** Blocks take a `copy` object per block rather
  than integrating a translation library. Recommended and done: keep `copy`;
  it has no dependency and maps onto any library.
- **Error summary duplication.** `auth-block` and `checkout-block` each carry
  a small `ErrorSummary`, so each block stays one file. A shared
  `form-error-summary` registry item could replace both; recommended to wait
  until a third user appears.
- **Blocks depend on batch 6–9 items** (`table`, `pagination`, `sidebar`,
  `chart`, `alert-dialog`, `native-select`), committed earlier on this branch;
  they land in the same pull request.

## Catalog count

Blocks: 0 → 6 of the six named in the Phase 14 targets.

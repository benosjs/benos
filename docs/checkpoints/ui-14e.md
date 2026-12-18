# Checkpoint ui-14e — gallery, documentation, registry release

**Approval:** autonomous work on the plan, authorized by the user on
2026-12-11: “keep going until you finish our plan for benos merge whenever
needed and after finishing do a final release”.

## What changed

- **Gallery.** Every Phase 14 section (batches 5–9, the data grid and the
  blocks) renders in the light, dark and RTL panels.
  `tests/browser/gallery-catalog.spec.ts` loads the gallery and checks that
  every page in `docs/ui/components/` (57) and `docs/ui/blocks/` (6) is
  linked once per panel, with no page errors, console errors or failed
  requests (the gallery's public logo files, which the fixture server does
  not serve, are ignored).
- **Documentation.** `docs/ui/README.md` lists the whole catalog in six
  groups (foundations, form controls, feedback and display, overlays,
  navigation and layout, data) plus the blocks guide.
  `docs/ui/catalog-gap.md` gains a “Status after Phase 14” section (59 of
  59). `docs/plan.md` records the Phase 14 outcome; `docs/ui-catalog-plan.md`
  points at this checkpoint.
- **Registry release.** `pnpm registry:build --release 0.8.1`: the index and
  every item URL now point at the `v0.8.1` tag. Before this, the 36 new items
  pointed at `v0.8.0`, where they do not exist, so the release workflow's
  `check-registry-urls.mjs` would have failed at the `v0.8.1` tag and the
  0.8.1 CLI (which reads the index from its own tag) could not have installed
  them. Minimum Benos versions stay at 0.8.0; no item needs 0.8.1 APIs.
- **CHANGELOG.** A “UI catalog (Phase 14)” section under 0.8.1, and the
  “registry stays at 0.8.0” line now says it moves to 0.8.1.

## Tests

- `gallery-catalog.spec.ts`: 1 test × Chromium, Firefox, WebKit, passing
  (also with `--repeat-each=2`).
- After merging `origin/main` (Phases 13, 15, 16 and the devtools):
  `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint`,
  `pnpm typecheck:types`, `pnpm registry:check` (194 files),
  `pnpm check:doc-examples` (111 files), `pnpm check:llms`,
  `pnpm gallery:build` and `pnpm test` (1,270 passed, 1 skipped, 120 files)
  all pass.
- Browser suites, Chromium, Firefox and WebKit, with the dashboard built
  for its specs: 1,215 of 1,218 passed. The three failures were one test in
  `batch2.spec.ts` (the gallery's primitive samples) whose locators expected
  one checkbox, switch and tabs per panel; the blocks now add more, so the
  test takes the first (the primitive samples come first). It then passed in
  all three engines with `--repeat-each=2`. `devtools-extension.spec.ts`
  hardcodes port 4173, which an unrelated local server held, so it was not
  run here.

## Phase 14 targets

| Target                                                               | Result                                                                                               |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Catalog at least equal to shadcn/ui's                                | Met: 59 of 59 entries                                                                                |
| Blocks: auth, dashboards, settings, data tables, marketing, checkout | Met: six registry items                                                                              |
| Virtualized data grid that beats TanStack Table + Virtual            | Partly met: faster at mount, sort and scroll jumps; 1.06× on small scroll steps ([14c](./ui-14c.md)) |
| Charts                                                               | Met: `chart` (bar, line, area) with a data-table fallback                                            |
| Accessible in Chromium, Firefox, WebKit, with RTL and dark           | Met for every new item: axe in light, dark and RTL plus keyboard tests in all three engines          |

## Open questions (recommended option taken)

1. **Registry release version.** Built as 0.8.1 so the catalog ships with
   the pending 0.8.1 packages. If the owner prefers to ship the catalog as
   0.9.0, rerun `pnpm registry:build --release 0.9.0` and move the CHANGELOG
   section.
2. **Data grid small scroll steps (1.06×).** Accepted; the `For` reconcile
   and `mergeProps` findings in 14c are framework follow-ups.
3. **Deferred features:** two-thumb slider, portaled menubar and navigation
   menu popups, data grid column changes and Shift-click range selection.
   Recommended: add when a block needs them.

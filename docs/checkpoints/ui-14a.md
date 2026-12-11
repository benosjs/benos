# Checkpoint ui-14a — catalog gap list

**Approval:** autonomous work on the plan, authorized by the user on
2026-12-11: “keep going until you finish our plan for benos merge whenever
needed and after finishing do a final release”.

## What changed

- `docs/ui-catalog-plan.md`: the Phase 14 brief (targets, steps, conventions,
  risks).
- `docs/ui/catalog-gap.md`: every shadcn/ui catalog entry (59), what the
  default Benos style has, the pixel-set equivalent where one exists, and the
  batch that closes the gap.

## Findings

- Before Phase 14 the default style covers 21 of 59 entries. Data table and
  table are only partly covered by `sortable-table`.
- 38 entries are missing. They are split into five batches (5–9) of six to
  eight components, plus the 14c data grid.
- The pixel set already has static markup for 27 of the missing roles, but
  those are stylesheet items in a different visual style, so they do not count
  toward parity.

## Decisions

- New interactive components reuse the existing dialog, menu and popover
  primitives, or implement small WAI-ARIA patterns in the component. No new
  Zag machine is added to `@benosjs/primitives` in this phase; doing so is a
  public API change and a release-coordination step.
- Blocks use the `registry:component` type. Released CLIs validate the type of
  every index entry and would reject the whole index if a `registry:block`
  entry appeared.

## Tests

Documentation only. `pnpm lint` (prettier) covers the two new files.

## Open questions

None for this step.

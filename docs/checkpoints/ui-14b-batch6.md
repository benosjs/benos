# Checkpoint ui-14b batch 6 — overlays and disclosure

**Approval:** autonomous work on the plan, authorized by the user on
2026-12-11: “keep going until you finish our plan for benos merge whenever
needed and after finishing do a final release”.

## What changed

Six registry components, each with TSX, CSS, an item JSON, a docs page, a
gallery tile in the light, dark and RTL panels, type assertions and browser
tests:

| Item           | Built on                    | Notes                                                                                                         |
| -------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `alert-dialog` | `@zag-js/dialog` primitive  | `role="alertdialog"`, focus starts on Cancel, outside clicks do not dismiss, Action at the inline end         |
| `sheet`        | `@zag-js/dialog` primitive  | modal panel from a logical side (`start`, `end`, `top`, `bottom`), close button, backdrop click, focus return |
| `drawer`       | `@zag-js/dialog` primitive  | bottom panel, scrollable body reachable by keyboard, drag the handle down to dismiss (pointer only)           |
| `hover-card`   | `@zag-js/popover` primitive | opens after a hover delay or on keyboard focus without moving focus; stays open over the card; Escape closes  |
| `context-menu` | `@zag-js/menu` primitive    | right-click, long-press, Shift+F10 and the Menu key; opens at the pointer; disabled items skipped             |
| `collapsible`  | written in the component    | disclosure button with `aria-expanded`/`aria-controls`, controlled or uncontrolled, disabled, chevron at end  |

Every overlay portals into the shared `overlay-host`, copies the panel's
theme and direction into the portal, removes its animation under reduced
motion, and cleans up its portal host when the owner is disposed while open.

`tests/browser/catalog-helpers.ts` gains `settleAnimations()`: axe waits for
finite animations and transitions (button colours easing after a theme
switch) so it measures the final colours. Endless animations are skipped.

## Tests

- `tests/browser/batch6.spec.ts`: 31 tests × Chromium, Firefox, WebKit = 93,
  all passing (batch 6 file also run with `--repeat-each=3`). Axe in light,
  dark, light RTL and dark RTL, closed and open, for every component;
  callback ref once; theme and direction copied into the portal; alert dialog
  focus, trap, Escape and action in LTR and RTL; sheet sides, dismissal,
  backdrop and trap; drawer body, close, Escape, drag to dismiss and settle
  back; hover-card delay, keyboard focus and Escape; context menu keyboard
  opening in LTR and RTL, pointer position and disabled items; collapsible
  semantics, keyboard, controlled and disabled; reduced motion; portal
  cleanup on dispose.
- `tests/ui-batch6.types.ts` in `pnpm typecheck:types`.
- `pnpm registry:check`, `pnpm check:doc-examples`, `pnpm gallery:build`,
  eslint and prettier.

## Deviations and findings

- Two tests measured geometry while an animation ran (the context menu's
  enter scale, the drawer settling back after a short drag) and failed
  intermittently by a few pixels. They now wait for `settleAnimations()`.
- A temporary probe for a suspected `aria-hidden`/scroll-lock leak when an
  open overlay is disposed found no leak in any browser and was removed; the
  “portal host on dispose” test stays.

## Catalog count

29 → 35 of 59 shadcn/ui entries.

# Checkpoint ui-14b batch 7 — form controls

**Approval:** autonomous work on the plan, authorized by the user on
2026-12-11: “keep going until you finish our plan for benos merge whenever
needed and after finishing do a final release”.

## What changed

Eight registry components, each with TSX, CSS, an item JSON, a docs page, a
gallery tile in the light, dark and RTL panels, type assertions and browser
tests. None adds a dependency beyond `@benosjs/core` and `@benosjs/dom`; the
patterns are written in the components:

| Item            | Notes                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `slider`        | native range input with a label, filled track, optional value display and `aria-valuetext`; submits and resets with forms |
| `toggle`        | button with `aria-pressed`, controlled or uncontrolled                                                                    |
| `toggle-group`  | labelled group, single (deselect allowed) or multiple, roving focus with arrows/Home/End in LTR and RTL, form values      |
| `input-otp`     | one labelled input with `autocomplete="one-time-code"` drawn as slots; filtering, Backspace, paste, completion callback   |
| `native-select` | styled `<select>` with sizes, option groups and an invalid state; chevron at the inline end                               |
| `input-group`   | input with start/end addons as descriptions and an optional trailing button; clicking an addon focuses the input          |
| `button-group`  | named `group` that joins buttons horizontally or vertically with mirrored corners in RTL                                  |
| `combobox`      | APG editable combobox with list autocomplete: case- and accent-insensitive filter, Alt+ArrowDown, Escape, disabled items  |

## Tests

- `tests/browser/batch7.spec.ts`: 38 tests × Chromium, Firefox, WebKit = 114,
  all passing. Axe in light, dark, light RTL and dark RTL for every component
  and callback ref once; slider keyboard, RTL fill and thumb, form submit and
  reset; toggle and toggle-group keyboard and form values; input-otp typing,
  filtering, paste, slots kept left to right in RTL; native-select label,
  groups and chevron side; input-group addons and focus ring; button-group
  corners; combobox ARIA wiring, filtering, keyboard in LTR and RTL, pointer
  selection, unmatched text restored on blur, popup width and position in
  RTL.
- `tests/ui-batch7.types.ts` in `pnpm typecheck:types`.
- `pnpm registry:check`, `pnpm check:doc-examples`, `pnpm gallery:build`,
  eslint and prettier.

## Deviations and findings

- WebKit's native range input keeps ArrowRight as “increase” in RTL although
  its track is mirrored; Chromium and Firefox follow the visual direction.
  The slider uses the native control, so this is browser behaviour; the test
  expects each engine's native mapping and the docs page says so.
- Firefox ignores `clipboardData` passed to the `ClipboardEvent`
  constructor, so the paste test defines `clipboardData` on the event before
  dispatching it.
- One-time codes stay left to right inside RTL text (`dir="ltr"` on the slot
  row), as codes are read in that order.
- A two-thumb range slider is not provided (shadcn/ui's slider accepts an
  array). Recommended: add it as a separate `range-slider` when a block needs
  it.

## Catalog count

35 → 43 of 59 shadcn/ui entries.

# Checkpoint ui-14b batch 8 — data and navigation

**Approval:** autonomous work on the plan, authorized by the user on
2026-12-11: “keep going until you finish our plan for benos merge whenever
needed and after finishing do a final release”.

## What changed

Seven registry components, each with TSX, CSS, an item JSON, a docs page, a
gallery tile in the light, dark and RTL panels, type assertions and browser
tests:

| Item          | Notes                                                                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `table`       | styled native table parts (`Table`, header, body, footer, row, head, cell, caption); a wide table's container becomes a named, focusable region  |
| `pagination`  | `nav` landmark, windowed page list with ellipses, `aria-current="page"`, disabled ends, button mode or link mode (`href` per page), RTL arrows   |
| `scroll-area` | focusable, labelled region with thin themed scrollbars; vertical, horizontal or both                                                             |
| `empty`       | centred empty state: heading level, hidden icon, text and actions                                                                                |
| `calendar`    | APG date grid: arrows, Home/End, Page Up/Down, Shift+Page Up/Down, `min`/`max`/`isDateDisabled`, locale names and week start, DST-safe stepping  |
| `date-picker` | trigger button showing the chosen date; opens the calendar in a `@zag-js/popover` dialog; keyboard pick returns focus                            |
| `command`     | combobox search over a grouped listbox, keywords, shortcuts, disabled items; `CommandDialog` puts it in a `@zag-js/dialog` palette with a hotkey |

`table` and `scroll-area` handle Left and Right arrows on the focused region
themselves (40 px a press, skipped when the area does not overflow
sideways or hides that overflow), because WebKit only scrolls a focused
element vertically. Chromium and Firefox did this natively; with the handler
all three engines behave the same.

## Tests

- `tests/browser/batch8.spec.ts`: 36 tests × Chromium, Firefox, WebKit = 108,
  all passing (also with `--repeat-each=2`). Axe in light, dark, light RTL
  and dark RTL for every component and callback ref once; table region name
  and focus, keyboard scroll sideways in LTR and RTL, numeric cells at the
  inline end; pagination landmark, ellipses, disabled ends, Tab order, RTL
  arrows, link mode; scroll-area keyboard scrolling in both axes; empty
  heading and actions; calendar semantics, APG keyboard in LTR and RTL,
  `min`/`max`, every day once across DST changes in `America/Santiago` and
  `America/New_York`; date-picker keyboard pick and focus return in LTR and
  RTL, axe with the calendar open; command filtering and listbox navigation
  in LTR and RTL, axe with a filter, dialog trigger, shortcut, Escape and
  focus return.
- `tests/ui-batch8.types.ts` in `pnpm typecheck:types`.
- `pnpm registry:check`, `pnpm check:doc-examples`, `pnpm gallery:build`,
  eslint and prettier.

## Deviations and findings

- **WebKit sideways keyboard scrolling.** Headless WebKit (Playwright 2359)
  does not scroll a focused overflow region with Left/Right, so a keyboard
  user could not reach the end of a wide table. The first version skipped the
  check in WebKit; the components now handle the two keys, and the check runs
  in all three engines.
- WebKit skips buttons during sequential Tab navigation by default. Fixture
  buttons that a Tab test lands on (the empty state's action, the button
  after the calendar) set `tabIndex={0}`, as in batch 5.
- Playwright treats `aria-disabled` as not enabled, so the tests click
  the disabled previous link and a disabled calendar day with `force` to check that the
  component ignores them.

## Catalog count

43 → 50 of 59 shadcn/ui entries (`table` moves from partial to covered).

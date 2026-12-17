# DatePicker

`DatePicker` is a labelled button that shows the chosen date and opens a
calendar in a popover.

**API:** `label` is required and is rendered as the visible label.
`value`/`defaultValue` hold the selected `Date` or `null`, and
`onValueChange` receives the picked date. `placeholder` (default "Pick a
date") shows when nothing is selected, and `format` (default
`{ dateStyle: 'long' }`) formats the chosen date with `locale`. `name` adds a
hidden input carrying the date as `YYYY-MM-DD`. `dialogLabel` names the
popup (default: the label). `min`, `max`, `isDateDisabled`, `weekStartsOn`,
`today`, `previousLabel` and `nextLabel` are passed to the calendar.
`open`/`defaultOpen`/`onOpenChange`, `positioning`, `dir`, `disabled`,
`class`, `id` and a callback `ref` (to the root) are supported. The popup
opens below the trigger aligned to its inline start and flips or shifts to
stay in the viewport.

```tsx
import { DatePicker } from '@/components/ui/date-picker'

export function DueDateField() {
  return (
    <form>
      <DatePicker
        label="Due date"
        name="due"
        isDateDisabled={(date) => date.getDay() === 0}
        onValueChange={(date) => console.log(date)}
      />
    </form>
  )
}
```

**Accessibility:** the label is associated with the trigger, whose name
combines the label and the current value or placeholder. The trigger reports
`aria-expanded`; the popup is a non-modal `dialog` named by `dialogLabel`.
Opening moves focus to the selected day (else today, else the first of the
month), and the calendar keys from [Calendar](calendar.md) apply. Picking a day with Enter, Space or a
click closes the popup; Escape and clicking outside close it without a
change. Focus returns to the trigger either way. Placement and arrow keys
follow the reading direction in RTL, and the entry animation is off under
reduced motion.

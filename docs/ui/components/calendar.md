# Calendar

`Calendar` shows one month as a grid of days for picking a single date.

**API:** `value`/`defaultValue` hold the selected `Date` or `null`, and
`onValueChange` receives the picked date; only the local year, month and day
are used. `month`/`defaultMonth` control the visible month (any date inside
it) and `onMonthChange` receives the first day of a newly shown month. `min`,
`max` and `isDateDisabled` mark days that cannot be picked. `locale` sets
month, weekday and day names (default: the browser locale), and
`weekStartsOn` (0 = Sunday) defaults to the locale's first day when the
engine reports it, otherwise Sunday. `today` overrides the current date,
`headingLevel` (2–6, default 2) sets the month caption, and `previousLabel`
/ `nextLabel` default to "Previous month" and "Next month". Div attributes,
`class`, `id` and a callback `ref` are supported. The module also exports
`toISODate`, `fromISODate` and `calendarDateKey`.

```tsx
import { signal } from '@benosjs/core'
import { Calendar } from '@/components/ui/calendar'

export function DeliveryDay() {
  const day = signal<Date | null>(null)
  return (
    <Calendar
      value={day()}
      onValueChange={(date) => day.set(date)}
      isDateDisabled={(date) => date.getDay() === 0}
    />
  )
}
```

**Accessibility:** follows the grid in the WAI-ARIA APG date picker dialog
pattern. The month heading is a polite live region and names the `grid`;
weekday headers carry the full day name in `abbr`. Each day is a button
named with its full date; the selected cell has `aria-selected="true"`,
today has `aria-current="date"`, and unavailable days have
`aria-disabled="true"` and ignore clicks. Only one day is in the Tab order:
the focused, selected or current day, else the first of the month. Arrow
keys move by day and week, Home/End to the start and end of the week, Page
Up/Down by month and Shift+Page Up/Down by year, changing the visible month
when needed and stopping at `min` and `max`. Enter and Space pick the
focused day. Left and right arrows follow the reading direction in RTL and
the chevrons are mirrored. Day stepping works across daylight-saving
changes. The hover transition is removed under reduced motion.

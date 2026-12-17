# Sheet

`Sheet` opens a modal panel that slides in from an edge of the viewport, for
navigation, filters, or secondary forms.

**API:** `title`, `trigger`, and `children` are required. `side` is `start`,
`end` (default), `top`, or `bottom`; `start` and `end` are logical, so `start`
is the left edge in LTR and the right edge in RTL. `description`,
`closeLabel` (the icon button's accessible name, default `Close`),
`triggerVariant`, `triggerSize`, `triggerClass`, `open`/`onOpenChange`,
`defaultOpen`, `closeOnEscape`, `closeOnInteractOutside`, `dir`, `class`,
`id`, and a callback `ref` are supported.

```tsx
import { Sheet } from '@/components/ui/sheet'

export function Filters() {
  return (
    <Sheet
      trigger="Filters"
      title="Filters"
      description="Narrow the results."
      side="start"
    >
      <label>
        <input type="checkbox" /> Only open issues
      </label>
    </Sheet>
  )
}
```

**Accessibility:** the sheet is a modal `dialog` named by its title. Focus
moves inside and is trapped, the background is inert and does not scroll,
and Escape, the close button, or a click on the backdrop close it and return
focus to the trigger. The slide animation follows the logical side in RTL and
is off under reduced motion.

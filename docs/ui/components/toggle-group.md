# Toggle group

`ToggleGroup` renders a labelled set of toggle buttons with single or
multiple selection.

**API:** `label` (the group's accessible name) and `items`
(`{ value, label, disabled? }`) are required. `type` is `single` (default) or
`multiple`. `value`/`defaultValue` are arrays of pressed values and
`onValueChange` receives the new array; in `single` mode it has at most one
entry. In `single` mode pressing the pressed item clears it unless
`required` is set. `orientation` is `horizontal` (default) or `vertical`;
`loop` (default `true`) wraps arrow-key focus. `variant`, `size` and
`disabled` match `Toggle`. With `name`, each pressed value is submitted as a
hidden input. Div attributes, `class`, `id` and a callback `ref` are
supported.

```tsx
import { ToggleGroup } from '@/components/ui/toggle-group'

export function AlignmentPicker() {
  return (
    <ToggleGroup
      label="Text alignment"
      name="align"
      variant="outline"
      defaultValue={['start']}
      items={[
        { value: 'start', label: 'Start' },
        { value: 'center', label: 'Center' },
        { value: 'end', label: 'End' },
      ]}
    />
  )
}
```

**Accessibility:** `role="group"` with `aria-label`, and each item is a
button with `aria-pressed`, as in Radix ToggleGroup (single mode does not
switch to radio semantics). The group is one Tab stop with a roving
`tabindex`: the last focused item, else the pressed one, else the first.
Arrow keys move focus (Left/Right are mirrored in RTL; Up/Down work in both
orientations), Home and End jump to the ends, disabled items are skipped, and
Space or Enter presses the focused item.

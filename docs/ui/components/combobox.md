# Combobox

`Combobox` renders an editable combobox whose list filters as you type.

**API:** `label` and `items` (`{ value, label, disabled? }`) are required.
`value`/`defaultValue` hold the selected value or `null`, and
`onValueChange` receives it. `emptyMessage` (default "No results.") is shown
when nothing matches; `toggleLabel` (default "Show options") names the
button. `invalid` and `disabled` are supported, and `name` submits the
selected value through a hidden input. Input attributes such as
`placeholder`, `id` and the callback `ref` go to the text input; `class` goes
to the root. The popup is positioned under the input, not portaled, so avoid
`overflow: hidden` on its ancestors.

```tsx
import { Combobox } from '@/components/ui/combobox'

export function CityPicker() {
  return (
    <Combobox
      label="City"
      name="city"
      placeholder="Search cities"
      items={[
        { value: 'beirut', label: 'Beirut' },
        { value: 'bogota', label: 'Bogotá' },
        { value: 'montreal', label: 'Montréal' },
      ]}
      onValueChange={(value) => console.log(value)}
    />
  )
}
```

**Accessibility:** follows the WAI-ARIA APG editable combobox with list
autocomplete. The input has `role="combobox"`, `aria-expanded`,
`aria-controls` and `aria-activedescendant`; the popup is a `listbox` of
`option`s, and the option with visual focus has `aria-selected="true"`.
Typing filters case- and accent-insensitively ("montre" matches
"Montréal"). ArrowDown/ArrowUp open the list or move through enabled
options (wrapping), Alt+ArrowDown opens without moving, Enter and Tab accept
the highlighted option, Home/End return to editing, and Escape closes the
list, then clears the field. Leaving the field restores the selected label
if the typed text was not chosen. The toggle button is out of the Tab order.
The empty message is a status region. Layout and text alignment follow RTL;
the chevron turn is removed under reduced motion.

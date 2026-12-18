# Native select

`NativeSelect` renders a styled native `<select>`.

**API:** pass `<option>` children, or `options` with entries
`{ value, label, disabled? }` and groups `{ label, options, disabled? }`.
`size` is `sm`, `md` (default) or `lg`. `value` with `onValueChange`, or
`defaultValue`, choose the selected option. `invalid` sets `aria-invalid`.
Select attributes such as `id`, `name`, `required` and `disabled`, and the
callback `ref`, go to the select; `class` goes to the wrapper that draws the
chevron.

```tsx
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'

export function RegionField() {
  return (
    <>
      <Label for="region">Region</Label>
      <NativeSelect
        id="region"
        name="region"
        defaultValue="eu"
        options={[
          { value: 'us', label: 'United States' },
          { value: 'eu', label: 'Europe' },
          { label: 'Asia', options: [{ value: 'jp', label: 'Japan' }] },
        ]}
      />
    </>
  )
}
```

**Accessibility:** the platform select keeps its role, keyboard behaviour,
mobile picker and form submission. Label it with a `<label for>` or
`aria-label`. The chevron is decorative and sits at the inline end, so it
moves to the left in RTL. Prefer it to `Select` for long lists and mobile
forms.

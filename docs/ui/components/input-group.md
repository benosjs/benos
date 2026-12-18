# Input group

`InputGroup` renders an input with start and end addons and an optional
trailing button, inside one bordered field.

**API:** `start` and `end` take text or an icon. `action` adds a button:
`{ label, onClick(input), 'aria-label'?, type? }`. `type` and `size` (`sm`,
`md` default, `lg`) match `Input`. `invalid` sets `aria-invalid`; `disabled`
disables the input and the button. Input attributes, `id` and the callback
`ref` go to the input; `class` goes to the group. Addons get the ids
`<id>-start` and `<id>-end`.

```tsx
import { Label } from '@/components/ui/label'
import { InputGroup } from '@/components/ui/input-group'

export function WebsiteField() {
  return (
    <>
      <Label for="website">Website</Label>
      <InputGroup
        id="website"
        start="https://"
        end=".com"
        aria-describedby="website-start website-end"
        action={{
          label: 'Check',
          onClick: (input) => console.log(input.value),
        }}
      />
    </>
  )
}
```

**Accessibility:** addons are not part of the input's accessible name. Label
the input with a `<label for>` or `aria-label`, and when an addon carries
meaning (a prefix, unit or currency) reference its id from
`aria-describedby`. Hide decorative icons with `aria-hidden`. Clicking an
addon focuses the input. The whole group shows the focus ring while the input
has keyboard focus; the button has its own. Start and end follow the reading
direction in RTL.

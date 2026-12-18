# Button group

`ButtonGroup` joins related buttons into one labelled group.

**API:** `label` is required and becomes the group's `aria-label`.
`orientation` is `horizontal` (default) or `vertical`. Put `Button`
components (or other `.benos-button` elements) inside. Div attributes,
`class`, `id` and a callback `ref` are supported.

```tsx
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'

export function Pager() {
  return (
    <ButtonGroup label="Pagination">
      <Button variant="outline">Previous</Button>
      <Button variant="outline">Next</Button>
    </ButtonGroup>
  )
}
```

**Accessibility:** `role="group"` with `aria-label` tells screen readers the
buttons belong together; each button stays in the Tab order. Use
`ToggleGroup` instead when the buttons hold pressed state. Joined borders and
outer corners use logical properties, so the rounded corners follow the
reading direction in RTL. The focused button is raised so its focus ring is
not covered by its neighbours.

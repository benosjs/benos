# Collapsible

`Collapsible` shows and hides a section of content with a disclosure
button.

**API:** `trigger` (a label, or a render callback that spreads the supplied
props onto a custom button) and `children` are required. `open` with
`onOpenChange` makes it controlled; `defaultOpen` sets the initial state when
uncontrolled. `disabled`, `triggerClass`, div attributes, `class`, `id`, and
a callback `ref` are supported.

```tsx
import { Collapsible } from '@/components/ui/collapsible'

export function Advanced() {
  return (
    <Collapsible trigger="Advanced settings">
      <p>These options are rarely needed.</p>
    </Collapsible>
  )
}
```

**Accessibility:** follows the WAI-ARIA disclosure pattern: the trigger is a
native button with `aria-expanded` and `aria-controls`, toggled with Enter or
Space, and the content is removed from the accessibility tree with `hidden`
while closed. The chevron is decorative, its rotation stops animating under
reduced motion, and the label follows the reading direction in RTL.

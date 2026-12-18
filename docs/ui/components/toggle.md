# Toggle

`Toggle` renders a two-state button, such as Bold in a toolbar.

**API:** use `pressed` with `onPressedChange` for a controlled toggle, or
`defaultPressed` (default `false`). `variant` is `default` or `outline`;
`size` is `sm`, `md` (default) or `lg`. Button attributes, `class`, `id` and a
callback `ref` are supported. The pressed state is also exposed as
`data-state="on"`/`"off"` for styling.

```tsx
import { Toggle } from '@/components/ui/toggle'

export function BoldToggle() {
  return (
    <Toggle
      aria-label="Bold"
      variant="outline"
      onPressedChange={(on) => console.log(on)}
    >
      <strong aria-hidden="true">B</strong>
    </Toggle>
  )
}
```

**Accessibility:** a native button with `aria-pressed`, so Space and Enter
toggle it and screen readers announce "pressed". Keep its name constant
(do not change "Bold" to "Not bold"); the pressed state carries the change.
Give icon-only toggles an `aria-label`. Pressed styling does not rely on
colour alone: the background and border change. Transitions are removed under
reduced motion.

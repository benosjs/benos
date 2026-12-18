# Drawer

`Drawer` opens a modal panel from the bottom of the screen with a drag
handle, a scrollable body, and a close button — a good fit for touch
layouts.

**API:** `title`, `trigger`, and `children` are required. `description`,
`footer` (extra actions placed before the close button), `closeLabel`
(default `Close`), `dragToDismiss` (default `true`), `triggerVariant`,
`triggerSize`, `triggerClass`, `open`/`onOpenChange`, `defaultOpen`,
`closeOnEscape`, `closeOnInteractOutside`, `dir`, `class`, `id`, and a
callback `ref` are supported. The panel is at most 85% of the viewport
height; longer content scrolls inside the body.

```tsx
import { Drawer } from '@/components/ui/drawer'

export function ShareDrawer() {
  return (
    <Drawer
      trigger="Share"
      title="Share this page"
      description="Send a link to your team."
    >
      <p>Anyone with the link can view this page.</p>
    </Drawer>
  )
}
```

**Accessibility:** the drawer is a modal `dialog` named by its title; focus
is trapped inside, the background is inert, and Escape, the close button, or
a backdrop click close it and return focus to the trigger. Dragging the
handle down is a pointer shortcut only: the handle is hidden from assistive
technology and every way of closing works without it. The body is in the
Tab order so it can be scrolled with the keyboard even when it holds no
controls. Text follows the
reading direction in RTL; the slide animation is off under reduced motion.

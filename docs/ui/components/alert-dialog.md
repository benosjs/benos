# AlertDialog

`AlertDialog` asks the user to confirm an important action in a modal
dialog with Cancel and Action buttons.

**API:** `title`, `description`, and `trigger` are required. `actionLabel`
(default `Continue`), `cancelLabel` (default `Cancel`), `actionVariant` (any
Button variant, default `primary`; use `danger` for destructive actions),
`onAction`, optional `children`, `triggerVariant`, `triggerSize`,
`triggerClass`, `open`/`onOpenChange`, `defaultOpen`, `closeOnEscape`, `dir`,
`class`, `id`, and a callback `ref` are supported. `trigger` is a label or a
render callback that spreads the supplied props onto a custom Button.

```tsx
import { AlertDialog } from '@/components/ui/alert-dialog'

export function DeleteProject(props: { onDelete: () => void }) {
  return (
    <AlertDialog
      trigger="Delete project"
      triggerVariant="danger"
      title="Delete this project?"
      description="This removes the project and its deployments. It cannot be undone."
      actionLabel="Delete project"
      actionVariant="danger"
      onAction={() => props.onDelete()}
    />
  )
}
```

**Accessibility:** the panel uses `role="alertdialog"`, labelled by the title
and described by the description. Focus moves to Cancel, the least
destructive choice, and is trapped inside; the background is inert and does
not scroll. Clicking outside does not dismiss it; Escape and Cancel close it
without running the action, and focus returns to the trigger. Buttons follow
the reading direction in RTL, and the entry animation is off under reduced
motion.

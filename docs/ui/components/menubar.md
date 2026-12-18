# Menubar

`Menubar` renders a horizontal bar of drop-down command menus, like the menu
bar of a desktop application.

**API:** `label` (the menubar name) and `menus` are required. Each menu has a
`label`, an optional `value` (defaults to the label), and `items` of
`{ value, label, shortcut?, disabled? }`. `onSelect` receives the menu value
and the item value. `shortcut` is displayed beside the label but does not
bind the key; handle the shortcut yourself. List attributes, `class`, `id`,
and a callback `ref` are supported. Menus open below their trigger and are
not portaled, so avoid `overflow: hidden` on ancestors.

```tsx
import { Menubar } from '@/components/ui/menubar'

export function EditorMenus() {
  return (
    <Menubar
      label="Editor"
      menus={[
        {
          label: 'File',
          value: 'file',
          items: [
            { value: 'new', label: 'New file', shortcut: 'Ctrl+N' },
            { value: 'print', label: 'Print', disabled: true },
          ],
        },
        {
          label: 'Edit',
          value: 'edit',
          items: [
            { value: 'undo', label: 'Undo' },
            { value: 'redo', label: 'Redo' },
          ],
        },
      ]}
      onSelect={(menu, value) => console.log(menu, value)}
    />
  )
}
```

**Accessibility:** follows the WAI-ARIA APG menubar pattern. The root is a
`menubar` whose triggers are `menuitem`s with `aria-haspopup="menu"` and
`aria-expanded`; each popup is a `menu` named by its trigger. Only one
trigger is in the Tab order (roving tabindex). On the bar, ArrowLeft and
ArrowRight move between triggers (wrapping), Home and End go to the ends,
ArrowDown, Enter and Space open a menu on its first item, and ArrowUp opens it
on its last. Inside a menu, ArrowUp and ArrowDown wrap, Home and End jump,
typing a letter moves to the next item starting with it, Enter or Space runs
the item and returns focus to the trigger, and ArrowLeft/ArrowRight open the
neighbouring menu. Escape closes and returns focus; Tab closes and moves on.
Disabled items have `aria-disabled` and stay focusable. Shortcuts are exposed
as `aria-keyshortcuts`. Hovering another trigger while a menu is open
switches to it, and clicking outside closes it. In RTL the horizontal arrow
keys are mirrored; the opening animation is removed under reduced motion.

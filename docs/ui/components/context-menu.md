# ContextMenu

`ContextMenu` shows a menu of actions when the user right-clicks or
long-presses an area, or opens it from the keyboard.

**API:** `label` (the area's accessible name), `items` (`value`, `label`,
optional `disabled`), and `children` (the area content) are required.
`instructions` (a screen reader hint, default “Press Shift+F10 or the Menu
key to open the context menu.”), `onSelect`, `onOpenChange`, `closeOnSelect`,
`loopFocus`, `typeahead`, `dir`, `class`, `id`, and a callback `ref` are
supported.

```tsx
import { ContextMenu } from '@/components/ui/context-menu'

export function FileCard() {
  return (
    <ContextMenu
      label="Report.pdf"
      items={[
        { value: 'open', label: 'Open' },
        { value: 'rename', label: 'Rename' },
        { value: 'delete', label: 'Delete', disabled: true },
      ]}
      onSelect={(details) => console.log(details.value)}
    >
      Right-click the file
    </ContextMenu>
  )
}
```

**Accessibility:** the area is a focusable, named group whose description
explains the keyboard shortcut. Shift+F10 and the Menu key open the menu with
the first item highlighted; the menu supports arrow keys, Home/End,
typeahead, and Enter, and Escape or a selection returns focus to the area.
Offer the same actions elsewhere too (for example a toolbar or a
DropdownMenu): context menus are hard to discover. The menu opens toward the
inline end and mirrors in RTL; the entry animation is off under reduced
motion.

# Command

`Command` is a search box that filters a grouped list of commands;
`CommandDialog` shows it in a modal palette.

**API:** `label` (names the search box and the list) and `groups`
(`{ heading, items }`) are required. Each item has `value` and `label`, plus
optional `keywords`, `shortcut` (a visible hint), `disabled` and its own
`onSelect`. `onSelect` on the component receives the chosen item.
`search`/`defaultSearch`/`onSearchChange` hold the query; `filter` replaces
the default case-insensitive match on label, value and keywords
(`defaultCommandFilter`). `placeholder` defaults to "Type a command or
search…", `emptyMessage` to "No results found.", and `loop` (default
`false`) wraps the arrow keys. `CommandDialog` takes the same props plus
`title` (default "Command palette"), an optional `trigger` button with
`triggerVariant` (default `outline`) and `triggerSize` (default `md`),
`shortcut` (default `false`) to toggle with Ctrl+K or ⌘K, `closeOnSelect`
(default `true`), `open`/`defaultOpen`/`onOpenChange`, `dir` and
`dialogClass`. Div attributes, `class`, `id` and a callback `ref` are
supported; on `CommandDialog`, `class` goes to the menu inside the dialog
and `ref` and `dialogClass` to the wrapper around the trigger.

```tsx
import { CommandDialog } from '@/components/ui/command'

export function Palette() {
  return (
    <CommandDialog
      label="Commands"
      trigger="Search commands"
      shortcut
      groups={[
        {
          heading: 'Navigation',
          items: [
            { value: 'home', label: 'Go home' },
            { value: 'settings', label: 'Open settings', shortcut: '⌘,' },
          ],
        },
        {
          heading: 'Account',
          items: [{ value: 'sign-out', label: 'Sign out' }],
        },
      ]}
      onSelect={(item) => console.log(item.value)}
    />
  )
}
```

**Accessibility:** the input is a `combobox` with `aria-expanded="true"`,
`aria-controls` and `aria-activedescendant`; focus never leaves it. The list
is a `listbox` of `option`s in labelled `group`s, and the active option has
`aria-selected="true"`. The first enabled match is active after each
keystroke; ArrowDown/ArrowUp move through enabled options (stopping at the
ends unless `loop` is on), Home/End jump to the first and last, and Enter
runs the active command. Disabled items are skipped and cannot be chosen.
The empty message is a status region. In `CommandDialog` the palette is a
modal dialog that traps focus, focuses the search box on open, closes on
Escape or an outside click, and returns focus to the trigger. Text uses
`dir="auto"` and layout follows RTL; the dialog animation is off under
reduced motion.

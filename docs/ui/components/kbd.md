# Kbd

`Kbd` marks up a keyboard key; `KbdGroup` marks up a key combination.

**API:** `Kbd` takes children. `KbdGroup` takes `keys` (for example
`['Ctrl', 'K']`) and an optional `separator` (default `+`, hidden from
assistive technology).

```tsx
import { Kbd, KbdGroup } from '@/components/ui/kbd'

export function Shortcut() {
  return (
    <p>
      Open the command menu with <KbdGroup keys={['Ctrl', 'K']} /> or{' '}
      <Kbd>/</Kbd>.
    </p>
  )
}
```

**Accessibility:** uses the native `<kbd>` element; a combination is an outer
`<kbd>` holding one `<kbd>` per key, as HTML recommends. Combinations keep
left-to-right key order in RTL text.

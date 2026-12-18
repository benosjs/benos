# HoverCard

`HoverCard` previews the content behind a link when a sighted user hovers
over it or focuses it with the keyboard.

**API:** `href`, `trigger` (the link text), and `children` (the card) are
required. `openDelay` (default 600 ms), `closeDelay` (default 300 ms),
`open`/`onOpenChange`, `defaultOpen`, `positioning`, `triggerClass`, `dir`,
`class`, `id`, and a callback `ref` are supported. The card opens below the
link aligned to its inline start and flips when there is no room.

```tsx
import { HoverCard } from '@/components/ui/hover-card'

export function AuthorLink() {
  return (
    <HoverCard href="/people/amina" trigger="Amina Saleh">
      <p>Design systems lead. Joined in 2021.</p>
    </HoverCard>
  )
}
```

**Accessibility:** the card is supplemental. It is not announced and is not
the only way to reach its information: the link destination must offer the
same content, and touch input does not open it. It opens on keyboard focus as
well as hover, stays open while the pointer moves from the link onto the
card, never takes focus, and closes on Escape. Placement follows the reading
direction in RTL, and the entry animation is off under reduced motion.

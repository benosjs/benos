# Avatar

`Avatar` shows a person's or entity's image and falls back to initials when
there is no image or it fails to load.

**API:** `name` is required and is the text alternative. `src` is optional.
`fallback` overrides the initials derived from `name`. `size` is `sm`, `md`
(default), or `lg`; `shape` is `circle` (default) or `square`. `decorative`
hides the avatar when the name is already visible beside it. The `initials`
helper is exported.

```tsx
import { Avatar } from '@/components/ui/avatar'

export function Author() {
  return <Avatar name="Amina Saleh" src="/avatars/amina.png" size="lg" />
}
```

**Accessibility:** the image uses `alt={name}`; the fallback uses
`role="img"` with `aria-label={name}`, so the avatar has the same name either
way. Use `decorative` next to a visible name to avoid repeating it.

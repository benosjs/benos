# Skeleton

`Skeleton` is a decorative loading placeholder.

**API:** `shape` is `text` (default, one line high), `rect`, or `circle`.
`width` and `height` take CSS lengths. Div attributes, `class`, `id`, and a
callback `ref` are supported.

```tsx
import { Skeleton } from '@/components/ui/skeleton'

export function ProfileLoading() {
  return (
    <div role="group" aria-busy="true" aria-label="Loading profile">
      <Skeleton shape="circle" />
      <Skeleton width="12rem" />
      <Skeleton width="8rem" />
    </div>
  )
}
```

**Accessibility:** every skeleton has `aria-hidden="true"`. Label the loading
region and set `aria-busy="true"` on it until the content arrives. The pulse
stops when the user prefers reduced motion.

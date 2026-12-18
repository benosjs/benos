# Breadcrumb

`Breadcrumb` renders a navigation landmark with an ordered list of links to
the current page.

**API:** `items` is a list of `{ label, href? }`. The last item is the current
page: it is rendered as text with `aria-current="page"`. `label` names the
landmark (default `Breadcrumb`). `separator` replaces the default `/` and is
hidden from assistive technology.

```tsx
import { Breadcrumb } from '@/components/ui/breadcrumb'

export function SettingsTrail() {
  return (
    <Breadcrumb
      items={[
        { label: 'Home', href: '/' },
        { label: 'Projects', href: '/projects' },
        { label: 'Settings' },
      ]}
    />
  )
}
```

**Accessibility:** follows the WAI-ARIA breadcrumb pattern. The `/` separator
reads the same in both directions; if you pass a chevron icon, mirror it in
RTL with `transform: scaleX(-1)` under `[dir='rtl']`.

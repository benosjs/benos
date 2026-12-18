# ScrollArea

`ScrollArea` is a scroll container with thin scrollbars that follow the
theme.

**API:** `label` is required and names the region. `orientation` is
`vertical` (default), `horizontal` or `both`. `maxHeight` and `maxWidth`
accept a CSS length or a number of pixels and set the maximum block and
inline size. Div attributes, `class`, `id` and a callback `ref` are
supported; `role`, `tabIndex` and `aria-label` are set by the component.

```tsx
import { ScrollArea } from '@/components/ui/scroll-area'

export function ReleaseNotes() {
  return (
    <ScrollArea label="Release notes" maxHeight={240}>
      <h3>0.8.0</h3>
      <p>Adds the command menu, calendar and date picker.</p>
      <h3>0.7.0</h3>
      <p>Adds sheets, drawers and hover cards.</p>
    </ScrollArea>
  )
}
```

**Accessibility:** the container is a `region` named by `label` with
`tabindex="0"`, so keyboard users can focus it and scroll with the arrow,
Page Up/Down, Home and End keys, and it shows a focus ring. It uses native
scrolling, so assistive technology and touch behave as usual. Left and
Right scroll a horizontal area in every engine: the region handles them
itself, because WebKit does not scroll a focused element sideways.
Horizontal scrolling follows the reading direction in RTL. Smooth scrolling is applied
only when the user has not asked for reduced motion.

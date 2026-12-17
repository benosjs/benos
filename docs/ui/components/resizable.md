# Resizable

`Resizable` lays out panels side by side or stacked, separated by handles that
resize the neighbouring panels.

**API:** `panels` is required. Each panel has `content` and a `defaultSize` in
percent; sizes are normalised so they add up to 100. `minSize` (default 0) and
`maxSize` (default 100) bound a panel, `label` names it and the handle after
it, and `id` sets the panel element's id. `direction` is `horizontal`
(default, side by side) or `vertical` (stacked). `step` (default 5) is the
percentage moved per arrow key, and `onLayout` receives every panel's size
after each resize. Div attributes, `class`, `id`, and a callback `ref` are
supported. Give the group a block size when it is vertical.

```tsx
import { Resizable } from '@/components/ui/resizable'

export function EditorLayout() {
  return (
    <Resizable
      panels={[
        { label: 'Files', content: 'File tree', defaultSize: 25, minSize: 10 },
        { label: 'Editor', content: 'Editor', defaultSize: 75, minSize: 30 },
      ]}
      onLayout={(sizes) => console.log(sizes)}
    />
  )
}
```

**Accessibility:** each handle follows the WAI-ARIA window splitter pattern: a
focusable `separator` with `aria-controls` pointing at the panel before it,
`aria-valuenow` holding that panel's size, and `aria-valuemin`/
`aria-valuemax` reflecting both its own limits and its neighbour's. It is
named by the panel's `label`, or "Panel 1", "Panel 2"… when there is none.
Arrow keys resize along the group's axis, Home and End jump to the minimum
and maximum, and Enter collapses the panel to its minimum and restores it on
the next press. Horizontal groups follow the reading direction: in RTL the
first panel sits on the right, ArrowLeft grows it, and pointer drags are
mirrored. Dragging focuses the handle.

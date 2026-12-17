# Empty

`Empty` shows a centred placeholder when a list, search or page has nothing
to display yet.

**API:** `title` is required. `headingLevel` (2–6, default 3) sets the
heading element for the title. `description` is optional text under it,
`icon` is a decorative image or glyph, and `actions` holds buttons or links
that help fill the space. `children` render between the description and the
actions. Div attributes, `class`, `id` and a callback `ref` are supported.

```tsx
import { Empty } from '@/components/ui/empty'

export function NoProjects() {
  return (
    <Empty
      title="No projects yet"
      description="Create a project to start tracking work."
      icon="📁"
      actions={<button type="button">New project</button>}
    />
  )
}
```

**Accessibility:** the wrapper has `role="none"` and adds no landmark; the
title is a real heading, so pick the level that fits the surrounding outline.
The icon container is hidden from assistive technology. Empty states are not
announced; when one appears after a search, pair it with a status message if
the change needs to be heard. Title and description use `dir="auto"` and the
content stays centred in RTL.

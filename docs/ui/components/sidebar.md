# Sidebar

`Sidebar` renders a side navigation landmark of grouped links and buttons that
can fold into a narrow icon rail.

**API:** `label` (the landmark name) and `groups` are required. Each group has
`items` and an optional `label`; a labelled group with `collapsible` gets a
disclosure button, and `defaultOpen: false` starts it closed. Each item has a
`label`, an optional `href` (a link; without it the item is a button), an
`onSelect` callback, an `icon` (the label's first letter is used when
omitted), a `badge`, and `current`. `collapsed`/`defaultCollapsed` (default
`false`) control the rail and `onCollapsedChange` receives the new state.
`collapsible` (default `true`) shows the rail toggle, named by `toggleLabel`
(default "Sidebar"). `header` and `footer` are optional slots. Nav attributes,
`class`, `id`, and a callback `ref` are supported. The width comes from
`--benos-sidebar-width` and `--benos-sidebar-rail-width`.

```tsx
import { Sidebar } from '@/components/ui/sidebar'

export function AppNav() {
  return (
    <Sidebar
      label="Workspace"
      header="Acme"
      groups={[
        {
          label: 'Overview',
          items: [
            { label: 'Dashboard', href: '/', current: true },
            { label: 'Inbox', href: '/inbox', badge: 3 },
          ],
        },
        {
          label: 'Settings',
          collapsible: true,
          items: [{ label: 'Billing', href: '/billing' }],
        },
      ]}
      onCollapsedChange={(collapsed) => console.log(collapsed)}
    />
  )
}
```

**Accessibility:** the root is a `nav` landmark named by `label`. A labelled
group's list is named by its heading, and `current` sets
`aria-current="page"`. The rail toggle and group disclosures are buttons with
`aria-expanded` and `aria-controls`. In the rail, labels are visually hidden
but remain the accessible names, items show the label as a `title` tooltip,
and collapsible groups stay open so every item is reachable. Icons are hidden
from assistive technology. The sidebar sits on the inline-start side, so it
moves to the right in RTL and the chevrons flip; the width and chevron
transitions are removed under reduced motion.

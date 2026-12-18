# NavigationMenu

`NavigationMenu` renders site navigation where top-level buttons reveal panels
of links with optional descriptions.

**API:** `label` (the landmark name) and `items` are required. An item with
`href` is a plain top-level link (`current` marks it); an item with `links`
becomes a button that shows a panel of `{ label, href, description?,
current? }` links. `value` controls which panel is open (an item index, or
`null`) and `onValueChange` receives changes; uncontrolled menus start
closed. Nav attributes, `class`, `id`, and a callback `ref` are supported.
Panels open below their button and are not portaled.

```tsx
import { NavigationMenu } from '@/components/ui/navigation-menu'

export function SiteNav() {
  return (
    <NavigationMenu
      label="Site"
      items={[
        {
          label: 'Products',
          links: [
            {
              label: 'Analytics',
              href: '/analytics',
              description: 'Dashboards and reports',
            },
            { label: 'Automation', href: '/automation' },
          ],
        },
        { label: 'Pricing', href: '/pricing' },
      ]}
    />
  )
}
```

**Accessibility:** this is a disclosure navigation, not an ARIA menu, so links
keep their normal roles and Tab moves through them. The root is a `nav`
landmark named by `label`; panel buttons use `aria-expanded` and
`aria-controls`, and `current` sets `aria-current="page"`. Enter or Space
toggles a panel, opening one panel closes the others, and Escape anywhere in
the menu closes the open panel and returns focus to its button. A panel also
closes when focus moves outside the menu or the user clicks outside it.
Panels are aligned to the inline-start edge of their button, so they follow
RTL; the chevron turn and panel animation are removed under reduced motion.

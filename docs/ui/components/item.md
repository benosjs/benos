# Item

`Item` renders a row with optional media, a title, a description, and
trailing actions; `ItemGroup` turns a set of items into a list.

**API:** `title` is required. `variant` is `default`, `outline`, or `muted`,
and `size` is `md` (default) or `sm`. `media` is a leading icon, avatar, or
image, styled by `mediaVariant` (`icon` default, `avatar`, or `image`).
`description` adds secondary text, `children` add content below it, and
`actions` adds trailing controls. `href` turns the title into a link whose
hit area covers the whole item while `actions` stay outside it and remain
clickable. `ItemGroup` accepts `separated` (default `false`) to draw lines
between items. Both accept div attributes, `class`, `id`, and a callback
`ref`.

```tsx
import { Item, ItemGroup } from '@/components/ui/item'

export function NotificationSettings() {
  return (
    <ItemGroup separated>
      <Item
        variant="outline"
        title="Email alerts"
        description="A message for every new comment."
        href="#alerts"
        actions={<button type="button">Mute</button>}
      />
      <Item title="Weekly digest" description="Sent every Monday." />
    </ItemGroup>
  )
}
```

**Accessibility:** a standalone `Item` is a plain group of content. Inside
`ItemGroup` the wrapper has `role="list"` and each item becomes a `listitem`,
so screen readers announce the count. With `href`, only the title is a link,
so its accessible name stays short and actions are never nested inside it;
the link's focus ring is drawn around the whole item. Mark decorative media
`aria-hidden` and give meaningful images alt text. Title and description use
`dir="auto"`, and spacing uses logical properties so the layout mirrors in
RTL.

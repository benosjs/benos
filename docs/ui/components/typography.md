# Typography

`Prose`, `Heading`, and `Text` apply the token type scale to headings, body
text, and long-form content.

**API:** `Prose` styles the headings, paragraphs, lists, block quotes, code,
`kbd`, tables, and rules placed inside it; use it around rendered Markdown or
CMS content. `Heading` requires `level` (1 to 4, which renders `h1`–`h4`);
`size` (`xl`, `lg`, `md`, or `sm`) changes only the look and defaults to the
level's size. `Text` has `variant` `default`, `lead`, `muted`, or `small`, and
renders a paragraph unless `inline` (default `false`) asks for a `span`. Each
accepts its element's attributes, `class`, `id`, and a callback `ref`.

```tsx
import { Heading, Prose, Text } from '@/components/ui/typography'

export function ReleaseNotes() {
  return (
    <article>
      <Heading level={1}>Release notes</Heading>
      <Text variant="lead">What changed in version 2.</Text>
      <Heading level={2} size="sm">
        Changes
      </Heading>
      <Prose>
        <ul>
          <li>Faster start-up.</li>
        </ul>
        <blockquote>Upgrade when you are ready.</blockquote>
      </Prose>
    </article>
  )
}
```

**Accessibility:** choose `level` from the document outline and use `size`
for appearance, so the heading structure stays correct when a section needs a
smaller title. `muted` text is lower in emphasis; avoid it for essential
content. Block quote borders, list indents, and table
alignment use logical properties, so they move to the right edge in RTL.

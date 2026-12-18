# Pagination

`Pagination` renders previous and next controls around a windowed list of
page numbers.

**API:** `page` (starting at 1) and `pageCount` are required.
`onPageChange` receives the requested page. Controls are buttons by default;
pass `href` (a function from page to URL) to render links instead, and
`onPageChange` still runs on click for client-side routing. `siblings`
(default 1) sets how many pages show on each side of the current one and
`boundaries` (default 1) how many always show at each end; gaps become an
ellipsis. Labels default to `label` "Pagination", `previousLabel`
"Previous", `nextLabel` "Next", `moreLabel` "More pages" and `pageLabel`
"Page N". Nav attributes, `class`, `id` and a callback `ref` are supported.
The `paginationItems` helper returns the same page and ellipsis list for
custom layouts.

```tsx
import { signal } from '@benosjs/core'
import { Pagination } from '@/components/ui/pagination'

export function ResultsPages() {
  const page = signal(1)
  return (
    <Pagination
      page={page()}
      pageCount={12}
      onPageChange={(next) => page.set(next)}
    />
  )
}
```

**Accessibility:** the list sits in a `nav` landmark named by `label`. The
current page has `aria-current="page"` and each page control is named by
`pageLabel`. On the first and last page the previous or next control gets
`aria-disabled="true"` and ignores activation; as a button it stays
focusable, while in link mode it loses its `href` and leaves the Tab order.
The ellipsis glyph is hidden from assistive technology and replaced by
`moreLabel` as visually hidden text. Tab order follows the visual order; in
RTL the controls run right to left and the chevrons are mirrored. Hover
transitions are removed under reduced motion.

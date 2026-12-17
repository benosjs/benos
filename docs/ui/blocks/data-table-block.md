# Data table block

`DataTableBlock` adds a text filter, sortable columns, row selection and
pagination to the registry `table`. It works on the rows you pass in; for
tens of thousands of rows use a virtualized grid instead.

```sh
npx benos add data-table-block
```

**API:** `caption`, `rows`, `rowKey(row)` and `rowLabel(row)` (names the
row's checkbox, "Select {row}") are required. `columns` are
`{ key, label, value(row), type?, sortable?, render? }`: `value` is used for
filtering, sorting and display, `type: 'number'` aligns to the inline end and
sorts numerically, and `render` replaces the cell content. `pageSize`
(default 10); `selectable` (default `true`); `selected` / `defaultSelected` /
`onSelectionChange(keys)`; `defaultSort` / `onSortChange(sort)`; `toolbar`
(content beside the filter, such as bulk actions); `copy`; `dir`; `id`,
`class`, callback `ref` (the root `div`).

```tsx
import { signal } from '@benosjs/core'
import { Badge } from '@/components/ui/badge'
import { DataTableBlock } from '@/components/ui/data-table-block'

interface Member {
  id: string
  name: string
  role: string
  projects: number
}
declare const members: Member[]

export function Members() {
  const selected = signal<string[]>([])
  return (
    <DataTableBlock
      caption="Team members"
      rows={members}
      rowKey={(member) => member.id}
      rowLabel={(member) => member.name}
      pageSize={20}
      selected={selected()}
      onSelectionChange={(keys) => selected.set(keys)}
      columns={[
        { key: 'name', label: 'Name', value: (member) => member.name },
        {
          key: 'role',
          label: 'Role',
          value: (member) => member.role,
          render: (member) => <Badge>{member.role}</Badge>,
        },
        {
          key: 'projects',
          label: 'Projects',
          value: (member) => member.projects,
          type: 'number',
        },
      ]}
    />
  )
}
```

**Accessibility:** the table keeps native table semantics with a caption.
Sortable headers contain a button and expose `aria-sort` (ascending, then
descending, then unsorted). Each row's checkbox is named "Select {row}"; the
header checkbox selects the rows on the current page and is mixed when only
some are selected. Selected rows are highlighted and the count and visible
range are read from a `status` region. The filter is a labelled search field
that returns to page 1. Pagination is a named `nav` with
`aria-current="page"`, hidden when there is one page. Columns, numbers and
pagination arrows mirror in RTL.

Builds on `checkbox`, `input`, `label`, `pagination` and `table`.

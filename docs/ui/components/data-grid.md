# DataGrid

`DataGrid<Row>` renders large data sets as an ARIA grid with a sticky header,
sortable columns, optional row selection and windowed rows. Only the rows in
view, plus `overscan` rows above and below, are in the DOM, so 100,000 rows
mount as fast as a few dozen.

**API:** `label`, `rows`, `rowKey` and `columns` are required.

| Prop                                               | Notes                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------ |
| `label`                                            | Accessible name of the grid.                                             |
| `rows`, `rowKey`                                   | The data and a stable key per row (`string \| number`).                  |
| `columns`                                          | Column descriptors, read once when the grid mounts (see below).          |
| `rowHeight`                                        | Fixed row height in px. Default `36`.                                    |
| `height`                                           | Height of the scrolling grid, header included. Default `400` (px).       |
| `overscan`                                         | Extra rows rendered above and below the viewport. Default `4`.           |
| `sort`, `defaultSort`, `onSortChange`              | Controlled or uncontrolled `{ key, direction }`, or `null` for unsorted. |
| `selectable`                                       | Adds a checkbox column with a select-all header checkbox.                |
| `selected`, `defaultSelected`, `onSelectionChange` | Controlled or uncontrolled selection as a `Set` of row keys.             |
| `rowLabel`, `selectAllLabel`                       | Accessible names of the checkboxes.                                      |
| `emptyMessage`                                     | Text shown when `rows` is empty.                                         |
| `class`, `ref`, native `div` attributes            | Passed to the grid element (the scroll container).                       |

Each column has `key`, `header` and `value(row)`. Optional fields: `cell(row)`
for custom content, `numeric` to align to the inline end with tabular figures
and sort numerically, `width` for a fixed width, `minWidth` for a flexible
column's minimum (default `6rem`), `sortable: false`, and `compare(a, b)` for
a custom ascending comparator.

**Variants:** none. Numeric columns align to the logical end, so they sit on
the left in RTL.

```tsx
import { signal } from '@benosjs/core'
import { DataGrid } from '@/components/ui/data-grid'
import type { DataGridColumn, DataGridRowKey } from '@/components/ui/data-grid'

type Order = { id: number; customer: string; total: number }

const orders: Order[] = Array.from({ length: 10_000 }, (_, index) => ({
  id: index + 1,
  customer: 'Customer ' + (index + 1),
  total: (index * 37) % 1000,
}))

const columns: readonly DataGridColumn<Order>[] = [
  {
    key: 'id',
    header: 'Order',
    value: (order) => order.id,
    numeric: true,
    width: 96,
  },
  { key: 'customer', header: 'Customer', value: (order) => order.customer },
  {
    key: 'total',
    header: 'Total',
    value: (order) => order.total,
    numeric: true,
    cell: (order) => <strong>{'$' + order.total.toFixed(2)}</strong>,
  },
]

export function Orders() {
  const selected = signal<ReadonlySet<DataGridRowKey>>(new Set())
  return (
    <DataGrid
      label="Orders"
      rows={orders}
      rowKey={(order) => order.id}
      columns={columns}
      height={480}
      selectable
      selected={selected()}
      onSelectionChange={(next) => selected.set(next)}
    />
  )
}
```

**Sorting** cycles ascending, descending, unsorted. It is stable (equal values
keep their input order) and empty values sort last in both directions. Text
uses `Intl.Collator` with numeric collation; numbers compare numerically. The
grid sorts an index array once per sort change; rows are not copied.

**Selection** is a `Set` of row keys, so it follows rows through sorting.
The header checkbox is checked when every row is selected and indeterminate
when some are.

**Windowing:** the body is as tall as every row together, so the scrollbar is
correct, and each rendered row is placed at its offset. Rows are keyed by
display position: scrolling adds and removes a few rows, and sorting updates
the text of the rendered rows in place.

**Limits:** rows have one fixed height. `columns`, `selectable` and the
column set are read when the grid mounts; to change them, mount a new grid.
Shift-click range selection is not built in.

**Accessibility:** the grid uses the WAI-ARIA grid pattern. `aria-rowcount`
counts every row plus the header and each rendered row has its
`aria-rowindex`, so screen readers announce positions in the full data set.
Sortable headers are buttons inside `columnheader` cells with `aria-sort`;
rows carry `aria-selected` when the grid is selectable. One element of the
grid is in the Tab order. Arrow keys move between cells (Left and Right follow
the reading direction in RTL), Home/End go to the first or last cell of the
row, Ctrl+Home/Ctrl+End to the first or last row, PageUp/PageDown by a
viewport, Enter or Space on a header sorts, and Space on a cell toggles the
row's selection. The focused row stays rendered when it scrolls out of view,
so focus is never lost to a recycled row. Controls inside custom `cell`
content should set `tabIndex={-1}`; the grid moves focus to them with the
arrow keys. Text cells use automatic direction.

# Table

`Table` styles a native HTML table and keeps wide tables scrollable inside a
horizontal container.

**API:** `Table` is composed with `TableCaption`, `TableHeader`, `TableBody`,
`TableFooter`, `TableRow`, `TableHead` and `TableCell`, which render the
matching native elements and accept their attributes, `class`, `id` and a
callback `ref`. On `Table`, `striped` (default `false`) shades every other
body row, `containerClass` goes to the scroll container, and `label` names
the scroll region; without it the region is named by the caption.
`TableCaption` takes `side`, `top` (default) or `bottom`. `TableRow` takes
`selected` (default `false`), exposed as `data-state="selected"` for styling
only. `TableHead` defaults to `scope="col"`; `TableHead` and `TableCell` take
`numeric` (default `false`) to align a column to the inline end with
tabular figures.

```tsx
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

export function Invoices() {
  return (
    <Table striped>
      <TableCaption>Recent invoices</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Invoice</TableHead>
          <TableHead>Status</TableHead>
          <TableHead numeric>Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>INV-001</TableCell>
          <TableCell>Paid</TableCell>
          <TableCell numeric>$250.00</TableCell>
        </TableRow>
        <TableRow>
          <TableCell>INV-002</TableCell>
          <TableCell>Pending</TableCell>
          <TableCell numeric>$90.00</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  )
}
```

**Accessibility:** the markup stays a real `<table>`, so screen readers get
row and column navigation for free; give every table a caption or a `label`.
The scroll container is measured with a `ResizeObserver`: only while the
table is wider than its container does it become a `region` with
`tabindex="0"` and an accessible name, so keyboard users can focus it and
scroll with the arrow keys. The region handles Left and Right itself,
because WebKit does not scroll a focused element sideways. A selected row has no selection semantics; also
show the selection in the row's content, such as a checked checkbox. Text
cells use `dir="auto"`, numeric columns sit on the inline end in RTL, and the
row hover transition is removed under reduced motion.

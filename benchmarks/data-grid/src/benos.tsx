import { render } from '@benosjs/dom'
import { DataGrid } from '../../../registry/source/components/data-grid.js'
import type { DataGridColumn } from '../../../registry/source/components/data-grid.js'
import '../../../registry/source/css/data-grid.css'
import './page.css'
import { OVERSCAN, ROW_HEIGHT, VIEWPORT_HEIGHT, columns } from './data.js'
import { installHarness } from './harness.js'

type Row = {
  id: number
  name: string
  city: string
  age: number
  score: number
}

// The registry component, used as an app would use it.
const gridColumns: DataGridColumn<Row>[] = columns.map((column) => ({
  key: column.key,
  header: column.header,
  numeric: column.numeric,
  width: column.width,
  value: (row: Row) => row[column.key as keyof Row],
}))

installHarness('benos', (host: HTMLElement, rows: Row[]) => {
  render(
    () => (
      <DataGrid
        label="People"
        rows={rows}
        rowKey={(row) => row.id}
        columns={gridColumns}
        rowHeight={ROW_HEIGHT}
        height={VIEWPORT_HEIGHT}
        overscan={OVERSCAN}
        selectable
      />
    ),
    host,
  )
})

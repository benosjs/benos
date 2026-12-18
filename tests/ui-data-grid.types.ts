import { expectTypeOf } from 'expect-type'
import type { Child } from '@benosjs/dom'
import type {
  DataGridColumn,
  DataGridProps,
  DataGridRange,
  DataGridRowKey,
  DataGridSort,
  DataGridSortDirection,
  DataGridValue,
} from '../registry/source/components/data-grid.js'
import {
  DataGrid,
  dataGridRange,
  nextDataGridSort,
  sortDataGridIndexes,
} from '../registry/source/components/data-grid.js'

type Person = { id: number; name: string; age: number | null }

expectTypeOf<DataGridSortDirection>().toEqualTypeOf<
  'ascending' | 'descending'
>()
expectTypeOf<DataGridRowKey>().toEqualTypeOf<string | number>()
expectTypeOf<DataGridValue>().toEqualTypeOf<
  string | number | null | undefined
>()
expectTypeOf<DataGridSort>().toEqualTypeOf<{
  key: string
  direction: DataGridSortDirection
}>()

expectTypeOf<DataGridColumn<Person>['value']>().toEqualTypeOf<
  (row: Person) => DataGridValue
>()
expectTypeOf<DataGridColumn<Person>['cell']>().toEqualTypeOf<
  ((row: Person) => Child) | undefined
>()
expectTypeOf<DataGridColumn<Person>['numeric']>().toEqualTypeOf<
  boolean | undefined
>()
expectTypeOf<DataGridColumn<Person>['width']>().toEqualTypeOf<
  number | string | undefined
>()
expectTypeOf<DataGridColumn<Person>['compare']>().toEqualTypeOf<
  ((left: Person, right: Person) => number) | undefined
>()

expectTypeOf<DataGridProps<Person>['label']>().toEqualTypeOf<string>()
expectTypeOf<DataGridProps<Person>['rows']>().toEqualTypeOf<readonly Person[]>()
expectTypeOf<DataGridProps<Person>['rowKey']>().toEqualTypeOf<
  (row: Person) => DataGridRowKey
>()
expectTypeOf<DataGridProps<Person>['height']>().toEqualTypeOf<
  number | string | undefined
>()
expectTypeOf<DataGridProps<Person>['rowHeight']>().toEqualTypeOf<
  number | undefined
>()
expectTypeOf<DataGridProps<Person>['sort']>().toEqualTypeOf<
  DataGridSort | null | undefined
>()
expectTypeOf<DataGridProps<Person>['onSortChange']>().toEqualTypeOf<
  ((sort: DataGridSort | null) => void) | undefined
>()
expectTypeOf<DataGridProps<Person>['selected']>().toEqualTypeOf<
  ReadonlySet<DataGridRowKey> | undefined
>()
expectTypeOf<DataGridProps<Person>['defaultSelected']>().toEqualTypeOf<
  Iterable<DataGridRowKey> | undefined
>()
expectTypeOf<DataGridProps<Person>['onSelectionChange']>().toEqualTypeOf<
  ((selected: ReadonlySet<DataGridRowKey>) => void) | undefined
>()
expectTypeOf<DataGridProps<Person>['ref']>().toEqualTypeOf<
  ((element: HTMLDivElement) => void) | undefined
>()
// Native div attributes pass through; colliding names are the grid's own.
expectTypeOf<DataGridProps<Person>['id']>().toEqualTypeOf<
  DataGridProps<Person>['title']
>()

expectTypeOf(dataGridRange).returns.toEqualTypeOf<DataGridRange>()
expectTypeOf(nextDataGridSort).returns.toEqualTypeOf<DataGridSort | null>()
expectTypeOf(sortDataGridIndexes<Person>).returns.toEqualTypeOf<Uint32Array>()

const columns: readonly DataGridColumn<Person>[] = [
  { key: 'id', header: 'ID', value: (person) => person.id, numeric: true },
  { key: 'name', header: 'Name', value: (person) => person.name },
]
const rows: Person[] = [{ id: 1, name: 'Amina', age: 30 }]

DataGrid({ label: 'People', rows, rowKey: (person) => person.id, columns })
DataGrid({
  label: 'People',
  rows,
  rowKey: (person) => person.name,
  columns,
  selectable: true,
  defaultSelected: [1, 'two'],
  sort: null,
  height: '50vh',
  class: 'extra',
  'aria-describedby': 'help',
})

// @ts-expect-error label is required
DataGrid({ rows, rowKey: (person: Person) => person.id, columns })
DataGrid({
  label: 'People',
  rows,
  // @ts-expect-error keys are strings or numbers
  rowKey: (person) => ({ person }),
  columns,
})
DataGrid({
  label: 'People',
  rows,
  rowKey: (person) => person.id,
  columns,
  // @ts-expect-error sort direction is ascending or descending
  defaultSort: { key: 'id', direction: 'up' },
})
DataGrid({
  label: 'People',
  rows,
  rowKey: (person) => person.id,
  columns: [
    // @ts-expect-error value must return a string, number or nothing
    { key: 'x', header: 'X', value: (person: Person) => [person.id] },
  ],
})

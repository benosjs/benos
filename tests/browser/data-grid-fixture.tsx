import { render } from '@benosjs/dom'
import { signal } from '@benosjs/core'
import { DataGrid } from '../../registry/source/components/data-grid.js'
import type {
  DataGridColumn,
  DataGridRowKey,
  DataGridSort,
} from '../../registry/source/components/data-grid.js'
import '../../examples/ui-gallery/src/ui.css'
import '../../registry/source/css/data-grid.css'
import type { JSX } from '@benosjs/dom'

export const dataGridNames = [
  'data-grid',
  'data-grid-large',
  'data-grid-controlled',
  'data-grid-empty',
] as const
type FixtureName = (typeof dataGridNames)[number]

declare global {
  interface Window {
    __benosDataGrid: {
      render: (
        name: FixtureName,
        theme: 'light' | 'dark',
        direction: 'ltr' | 'rtl',
      ) => void
      refId: () => string | undefined
      refCount: () => number
      events: () => string[]
      setSort: (sort: DataGridSort | null) => void
    }
  }
}

type Person = {
  id: number
  name: string
  city: string
  age: number
  score: number | null
}

const names = ['Amina', 'Daniel', 'مريم', 'Omar', 'Lina', 'Yusuf', 'Sara']
const cities = ['Beirut', 'Cairo', 'Dubai', 'Amman', 'Tunis']

function people(count: number): Person[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: (names[index % names.length] as string) + ' ' + (index + 1),
    city: cities[(index * 7) % cities.length] as string,
    age: 20 + ((index * 13) % 50),
    score: index % 11 === 5 ? null : (index * 37) % 1000,
  }))
}

const small = people(12)
const large = people(10_000)

const columns: readonly DataGridColumn<Person>[] = [
  {
    key: 'id',
    header: 'ID',
    value: (person) => person.id,
    numeric: true,
    width: 72,
  },
  { key: 'name', header: 'Name', value: (person) => person.name },
  {
    key: 'city',
    header: 'City',
    value: (person) => person.city,
    sortable: false,
  },
  {
    key: 'age',
    header: 'Age',
    value: (person) => person.age,
    numeric: true,
    width: 80,
  },
  {
    key: 'score',
    header: 'Score',
    value: (person) => person.score,
    numeric: true,
    cell: (person) => <strong>{person.score ?? 'n/a'}</strong>,
  },
]

const host = document.querySelector<HTMLElement>('#app')
if (!host) throw new Error('Data grid fixture host is missing')

let dispose: (() => void) | undefined
let lastRef: Element | undefined
let refsCalled = 0
let events: string[] = []
const controlledSort = signal<DataGridSort | null>({
  key: 'age',
  direction: 'descending',
})
const controlledSelection = signal<ReadonlySet<DataGridRowKey>>(new Set([2]))

function recordRef(element: Element): void {
  refsCalled++
  lastRef = element
}

const fixtures: Record<FixtureName, () => JSX.Element> = {
  'data-grid': () => (
    <DataGrid
      id="grid-small"
      ref={recordRef}
      label="People"
      rows={small}
      rowKey={(person) => person.id}
      columns={columns}
      height={260}
      rowHeight={32}
      overscan={2}
      selectable
      onSortChange={(sort) =>
        events.push('sort:' + (sort ? sort.key + ':' + sort.direction : 'none'))
      }
      onSelectionChange={(selected) =>
        events.push('selection:' + [...selected].join(','))
      }
    />
  ),
  'data-grid-large': () => (
    <div class="field-stack">
      <DataGrid
        id="grid-large"
        ref={recordRef}
        label="Ten thousand people"
        rows={large}
        rowKey={(person) => person.id}
        columns={columns}
        height={320}
        rowHeight={32}
        overscan={3}
        selectable
      />
      <button id="after-grid" type="button" tabIndex={0}>
        After
      </button>
    </div>
  ),
  'data-grid-controlled': () => (
    <DataGrid
      id="grid-controlled"
      ref={recordRef}
      label="Controlled people"
      rows={small}
      rowKey={(person) => person.id}
      columns={columns}
      height={260}
      sort={controlledSort()}
      onSortChange={(sort) => {
        events.push('sort:' + (sort ? sort.key + ':' + sort.direction : 'none'))
      }}
      selectable
      selected={controlledSelection()}
      onSelectionChange={(selected) => {
        events.push('selection:' + [...selected].join(','))
      }}
    />
  ),
  'data-grid-empty': () => (
    <DataGrid
      id="grid-empty"
      ref={recordRef}
      label="Nobody"
      rows={[] as Person[]}
      rowKey={(person) => person.id}
      columns={columns}
      height={160}
      selectable
      emptyMessage="No people yet."
    />
  ),
}

window.__benosDataGrid = {
  render(name, theme, direction) {
    dispose?.()
    refsCalled = 0
    lastRef = undefined
    events = []
    controlledSort.set({ key: 'age', direction: 'descending' })
    controlledSelection.set(new Set([2]))
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.dir = direction
    const Fixture = fixtures[name]
    dispose = render(() => <Fixture />, host)
  },
  refId: () => lastRef?.id,
  refCount: () => refsCalled,
  events: () => [...events],
  setSort: (sort) => controlledSort.set(sort),
}

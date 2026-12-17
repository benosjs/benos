import { describe, expect, it, vi } from 'vitest'

// Only the pure helpers are tested here. The registry source resolves
// `@benosjs/*` in the consumer's project and its JSX is compiled by the Benos
// plugin, so the runtime imports (and the default JSX runtime vitest picks for
// .tsx) are stubbed; the component itself is covered by the browser spec.
vi.mock('@benosjs/core', () => ({}))
vi.mock('@benosjs/dom', () => ({}))
vi.mock('react/jsx-dev-runtime', () => ({}))
import {
  dataGridRange,
  nextDataGridSort,
  sortDataGridIndexes,
} from '../registry/source/components/data-grid.js'

type Row = { id: number; name: string | null; score: number | null }

const rows: Row[] = [
  { id: 1, name: 'b', score: 3 },
  { id: 2, name: 'a', score: null },
  { id: 3, name: 'item 10', score: 1 },
  { id: 4, name: null, score: 3 },
  { id: 5, name: 'item 9', score: 2 },
  { id: 6, name: 'B', score: 3 },
]
const ids = (order: Uint32Array) =>
  [...order].map((index) => (rows[index] as Row).id)

describe('dataGridRange', () => {
  it('covers the viewport plus overscan, clamped to the rows', () => {
    expect(dataGridRange(0, 100, 20, 1000, 2)).toEqual({ start: 0, end: 7 })
    expect(dataGridRange(400, 100, 20, 1000, 2)).toEqual({ start: 18, end: 27 })
    expect(dataGridRange(410, 100, 20, 1000, 0)).toEqual({ start: 20, end: 26 })
    expect(dataGridRange(19_990, 100, 20, 1000, 3)).toEqual({
      start: 996,
      end: 1000,
    })
  })

  it('handles empty data, negative overscroll and zero heights', () => {
    expect(dataGridRange(0, 100, 20, 0, 2)).toEqual({ start: 0, end: 0 })
    expect(dataGridRange(-50, 100, 20, 10, 0)).toEqual({ start: 0, end: 5 })
    expect(dataGridRange(0, 100, 0, 10, 0)).toEqual({ start: 0, end: 0 })
  })
})

describe('sortDataGridIndexes', () => {
  const score = { value: (row: Row) => row.score }
  const name = { value: (row: Row) => row.name }

  it('sorts numbers stably with empty values last in both directions', () => {
    expect(ids(sortDataGridIndexes(rows, score, 'ascending'))).toEqual([
      3, 5, 1, 4, 6, 2,
    ])
    expect(ids(sortDataGridIndexes(rows, score, 'descending'))).toEqual([
      1, 4, 6, 5, 3, 2,
    ])
  })

  it('sorts text with numeric collation, case-insensitively and stably', () => {
    expect(ids(sortDataGridIndexes(rows, name, 'ascending'))).toEqual([
      2, 1, 6, 5, 3, 4,
    ])
    expect(ids(sortDataGridIndexes(rows, name, 'descending'))).toEqual([
      3, 5, 1, 6, 2, 4,
    ])
  })

  it('uses a custom comparator and reverses it for descending', () => {
    const byId = {
      value: (row: Row) => row.id,
      compare: (left: Row, right: Row) => (left.id % 2) - (right.id % 2),
    }
    expect(ids(sortDataGridIndexes(rows, byId, 'ascending'))).toEqual([
      2, 4, 6, 1, 3, 5,
    ])
    expect(ids(sortDataGridIndexes(rows, byId, 'descending'))).toEqual([
      1, 3, 5, 2, 4, 6,
    ])
  })

  it('does not reorder or copy the rows', () => {
    const before = rows.map((row) => row.id)
    const order = sortDataGridIndexes(rows, score, 'ascending')
    expect(order).toBeInstanceOf(Uint32Array)
    expect(order).toHaveLength(rows.length)
    expect(rows.map((row) => row.id)).toEqual(before)
  })
})

describe('nextDataGridSort', () => {
  it('cycles ascending, descending, unsorted', () => {
    const ascending = nextDataGridSort(null, 'name')
    expect(ascending).toEqual({ key: 'name', direction: 'ascending' })
    const descending = nextDataGridSort(ascending, 'name')
    expect(descending).toEqual({ key: 'name', direction: 'descending' })
    expect(nextDataGridSort(descending, 'name')).toBeNull()
    expect(nextDataGridSort(descending, 'age')).toEqual({
      key: 'age',
      direction: 'ascending',
    })
  })
})

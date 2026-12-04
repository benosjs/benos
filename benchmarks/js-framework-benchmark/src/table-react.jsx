/* global URLSearchParams, location, requestAnimationFrame */

import { useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { makeTableRows } from './table-data'
import { makeColumns, orderRows } from './table-model'
import './table-bench.css'

const size = Number(new URLSearchParams(location.search).get('rows') ?? 5_000)
const columnCount = Number(
  new URLSearchParams(location.search).get('columns') ?? 3,
)
const rows = makeTableRows(size)
const columns = makeColumns(columnCount)
const started = performance.now()

function App({ rows, columns }) {
  const [direction, setDirection] = useState(null)
  const ordered = useMemo(() => orderRows(rows, direction), [rows, direction])
  const activate = () =>
    setDirection((current) =>
      current === null
        ? 'ascending'
        : current === 'ascending'
          ? 'descending'
          : null,
    )
  return (
    <table className="benos-sortable-table">
      <caption className="benos-sortable-table__caption">
        Benchmark rows
      </caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              aria-sort={
                column.key === 'column-0' ? (direction ?? 'none') : 'none'
              }
              dir="auto"
            >
              <button
                className="benos-sortable-table__sort"
                type="button"
                onClick={activate}
              >
                {column.label}
                <span
                  aria-hidden="true"
                  className="benos-sortable-table__indicator"
                >
                  {column.key === 'column-0'
                    ? direction === 'ascending'
                      ? '↑'
                      : direction === 'descending'
                        ? '↓'
                        : '↕'
                    : '↕'}
                </span>
              </button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ordered.map((row) => (
          <tr key={row.id}>
            {columns.map((column) => (
              <td
                key={column.key}
                dir={column.type === 'number' ? undefined : 'auto'}
                className={
                  column.type === 'number'
                    ? 'benos-sortable-table__number'
                    : 'benos-sortable-table__text'
                }
              >
                {column.value(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const host = document.querySelector('#main')
if (!host) throw new Error('Table benchmark mount is missing')
createRoot(host).render(<App rows={rows} columns={columns} />)
window.__benosTableBench = {
  initial: new Promise((resolve) => {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => resolve(performance.now() - started)),
    )
  }),
  sort: async () => {
    const button = document.querySelector('.benos-sortable-table__sort')
    if (!button) throw new Error('Sortable Name header was not rendered.')
    const start = performance.now()
    button.click()
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await new Promise((resolve) => requestAnimationFrame(resolve))
    return {
      elapsed: performance.now() - start,
      count: document.querySelectorAll('tbody tr').length,
      firstName: document.querySelector('tbody tr td')?.textContent,
    }
  },
}

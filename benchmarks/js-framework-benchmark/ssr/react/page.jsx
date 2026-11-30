import { useMemo, useState } from 'react'
import { renderToPipeableStream, renderToString } from 'react-dom/server'
import { Buffer } from 'node:buffer'
import { Writable } from 'node:stream'

// The `bench:ssr` page (benchmarks/ssr.mjs) in React 19, with JSX compiled by
// Vite's transform to the automatic runtime (vite.ssr.config.mjs).
function App({ rows }) {
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState('id')
  const [descending] = useState(false)
  const visible = useMemo(() => {
    const query = filter.trim().toLowerCase()
    const key = sort
    const direction = descending ? -1 : 1
    return rows
      .filter((row) => !query || row.name.toLowerCase().includes(query))
      .slice()
      .sort(
        (a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * direction,
      )
  }, [rows, filter, sort, descending])
  return (
    <main className="records">
      <h1>Records</h1>
      <form className="filters" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="filter">Filter</label>
        <input
          id="filter"
          value={filter}
          onChange={(event) => setFilter(event.currentTarget.value)}
        />
        {filter ? (
          <p className="hint">{visible.length} rows match</p>
        ) : (
          <p className="hint">Showing all {visible.length} rows</p>
        )}
      </form>
      <table className="records-table">
        <thead>
          <tr>
            <th aria-sort={sort === 'id' ? 'ascending' : 'none'}>
              <button type="button" onClick={() => setSort('id')}>
                ID
              </button>
            </th>
            <th aria-sort={sort === 'name' ? 'ascending' : 'none'}>
              <button type="button" onClick={() => setSort('name')}>
                Name
              </button>
            </th>
            <th>Team</th>
            <th aria-sort={sort === 'value' ? 'ascending' : 'none'}>
              <button type="button" onClick={() => setSort('value')}>
                Value
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {visible.map((row) => (
            <tr key={row.id} className={row.value > 500 ? 'high' : 'low'}>
              <td>{row.id}</td>
              <td>{row.name}</td>
              <td>{row.team}</td>
              <td>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  )
}

export function render(rows) {
  return renderToString(<App rows={rows} />)
}

// The streaming renderer, consumed to the end: onAllReady waits for the whole
// shell, then the stream is piped into a sink that collects the chunks.
export function renderStream(rows) {
  return new Promise((resolve, reject) => {
    const chunks = []
    const sink = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(chunk)
        callback()
      },
    })
    sink.on('finish', () => resolve(Buffer.concat(chunks).toString('utf8')))
    sink.on('error', reject)
    const { pipe } = renderToPipeableStream(<App rows={rows} />, {
      onAllReady() {
        pipe(sink)
      },
      onShellError: reject,
      onError: reject,
    })
  })
}

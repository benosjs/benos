import { Suspense, use, useState } from 'react'
import { inlineJson, shellRows } from '../shared/data.js'

// React 19 without a framework has no data transfer for `use()`: the server
// suspends on its own promise, and the browser needs the same value when it
// hydrates the boundary. The boundary's content therefore carries its data
// as an inline script that hands the rows to the client's promise (see
// client.jsx), the pattern streaming data libraries use on plain React.
function DataRows({ rows }) {
  const data = use(rows)
  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html: `self.__streamRows=${inlineJson(data)};self.__streamRowsReady&&self.__streamRowsReady()`,
        }}
      />
      <ul id="data">
        {data.map((row) => (
          <li key={row.id} className="data-row">
            {row.label}
          </li>
        ))}
      </ul>
    </>
  )
}

export function App({ rows }) {
  const [count, setCount] = useState(0)
  return (
    <main id="page">
      <h1>Streaming benchmark</h1>
      <button
        id="counter"
        type="button"
        onClick={() => setCount((value) => value + 1)}
      >
        {count}
      </button>
      <ul id="shell">
        {shellRows.map((row) => (
          <li key={row.id} className="shell-row">
            {row.label}
          </li>
        ))}
      </ul>
      <section id="boundary">
        <Suspense fallback={<p id="loading">Loading…</p>}>
          <DataRows rows={rows} />
        </Suspense>
      </section>
    </main>
  )
}

/** @jsxImportSource @benosjs/dom */
import { signal } from '@benosjs/core'
import { For } from '@benosjs/dom'
import { resource, Suspense } from '@benosjs/async'
import { loadRows, shellRows } from '../shared/data.js'

// The rows opt in to serialization: the server waits for them inside the
// boundary, streams them as a patch, and the browser seeds the resource from
// that patch instead of loading again.
const rowsCodec = {
  id: 'rows',
  key: (key) => key,
  serialize: (rows) => rows,
  deserialize: (raw) => raw,
}

// The resource is created inside the boundary, as the dashboard's activity
// feed is: the boundary's content owns its data.
function DataRows() {
  const rows = resource(
    () => 'rows',
    () => loadRows(),
    { ssr: rowsCodec },
  )
  return (
    <ul id="data">
      <For each={rows.read() ?? []} by={(row) => row.id}>
        {(row) => <li class="data-row">{row().label}</li>}
      </For>
    </ul>
  )
}

export function App() {
  const count = signal(0)
  // Workaround, not style: with @benosjs/server 0.7.3 a <Suspense> written
  // inline in compiled JSX never streams. Its template binding is mounted,
  // the mount starts the resource, and the server fast path (which keeps a
  // binding reactive while data is pending) re-evaluates it at once; inline
  // JSX yields a new element, so the boundary mounts a second time, the
  // stream pairs the disposed first mount, and the shell goes out with a
  // plain fallback, no patch, and a client-side load. Hoisting the element
  // makes the re-evaluation return the same value, so it is kept.
  const boundary = (
    <Suspense fallback={<p id="loading">Loading…</p>}>
      <DataRows />
    </Suspense>
  )
  return (
    <main id="page">
      <h1>Streaming benchmark</h1>
      <button id="counter" type="button" onClick={() => count.set(count() + 1)}>
        {count()}
      </button>
      <ul id="shell">
        <For each={shellRows} by={(row) => row.id}>
          {(row) => <li class="shell-row">{row().label}</li>}
        </For>
      </ul>
      <section id="boundary">{boundary}</section>
    </main>
  )
}

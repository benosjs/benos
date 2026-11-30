import { For, Loading, createMemo, createSignal } from 'solid-js'
import { loadRows, shellRows } from '../../stream/shared/data.js'

// Solid 2: the rows are an async memo, read under <Loading>. The server
// streams the fallback, then the resolved rows with their serialized value;
// hydration adopts that value instead of asking again.
function DataRows(props) {
  return (
    <ul id="data">
      <For each={props.rows()}>
        {(row) => <li class="data-row">{row.label}</li>}
      </For>
    </ul>
  )
}

export function App() {
  const [count, setCount] = createSignal(0)
  const rows = createMemo(() => loadRows())
  return (
    <main id="page">
      <h1>Streaming benchmark</h1>
      <button
        id="counter"
        type="button"
        onClick={() => setCount((value) => value + 1)}
      >
        {count()}
      </button>
      <ul id="shell">
        <For each={shellRows}>
          {(row) => <li class="shell-row">{row.label}</li>}
        </For>
      </ul>
      <section id="boundary">
        <Loading fallback={<p id="loading">Loading…</p>}>
          <DataRows rows={rows} />
        </Loading>
      </section>
    </main>
  )
}

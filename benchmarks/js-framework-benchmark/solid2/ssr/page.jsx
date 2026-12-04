import { For, Show, createMemo, createSignal } from 'solid-js'
import { renderToString } from '@solidjs/web'

// The `bench:ssr` page (benchmarks/ssr.mjs) written for Solid 2 and compiled
// by Solid's own compiler in server mode, with hydration keys, as an app
// server-rendered for hydration would be. Built by vite.ssr.config.mjs.
function App(props) {
  const [rows] = createSignal(props.rows)
  const [filter, setFilter] = createSignal('')
  const [sort, setSort] = createSignal('id')
  const [descending] = createSignal(false)
  const visible = createMemo(() => {
    const query = filter().trim().toLowerCase()
    const key = sort()
    const direction = descending() ? -1 : 1
    return rows()
      .filter((row) => !query || row.name.toLowerCase().includes(query))
      .slice()
      .sort(
        (a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * direction,
      )
  })
  return (
    <main class="records">
      <h1>Records</h1>
      <form class="filters" onSubmit={(event) => event.preventDefault()}>
        <label for="filter">Filter</label>
        <input
          id="filter"
          value={filter()}
          onInput={(event) => setFilter(event.currentTarget.value)}
        />
        <Show
          when={filter()}
          fallback={<p class="hint">Showing all {visible().length} rows</p>}
        >
          <p class="hint">{visible().length} rows match</p>
        </Show>
      </form>
      <table class="records-table">
        <thead>
          <tr>
            <th aria-sort={sort() === 'id' ? 'ascending' : 'none'}>
              <button type="button" onClick={() => setSort('id')}>
                ID
              </button>
            </th>
            <th aria-sort={sort() === 'name' ? 'ascending' : 'none'}>
              <button type="button" onClick={() => setSort('name')}>
                Name
              </button>
            </th>
            <th>Team</th>
            <th aria-sort={sort() === 'value' ? 'ascending' : 'none'}>
              <button type="button" onClick={() => setSort('value')}>
                Value
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <For each={visible()}>
            {(row) => (
              <tr class={row.value > 500 ? 'high' : 'low'}>
                <td>{row.id}</td>
                <td>{row.name}</td>
                <td>{row.team}</td>
                <td>{row.value}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </main>
  )
}

export function render(rows) {
  return renderToString(() => <App rows={rows} />)
}

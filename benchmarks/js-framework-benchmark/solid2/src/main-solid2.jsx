import { For, createSignal } from 'solid-js'
import { render } from '@solidjs/web'
import { buildData } from '../../src/data.js'
import '../../src/styles.css'

// The Solid 1 adapter (src/main-solid.jsx) ported to Solid 2: `batch` is gone
// because writes are batched until the next microtask, and the DOM renderer
// moved to @solidjs/web. A keyed <For> passes the row itself.
function App() {
  const [rows, setRows] = createSignal([])
  const [selected, setSelected] = createSignal(0)
  const removeRow = (id) =>
    setRows((value) => value.filter((row) => row.id !== id))
  const update = () =>
    setRows((value) =>
      value.map((row, index) =>
        index % 10 === 0 ? { ...row, label: `${row.label} !!!` } : row,
      ),
    )
  const swapRows = () =>
    setRows((value) => {
      if (value.length <= 998) return value
      const next = value.slice()
      ;[next[1], next[998]] = [next[998], next[1]]
      return next
    })
  return (
    <div class="container">
      <h1>Solid keyed benchmark</h1>
      <div class="toolbar">
        <button id="run" onClick={() => setRows(buildData(1000))}>
          Create 1,000 rows
        </button>
        <button id="runlots" onClick={() => setRows(buildData(10000))}>
          Create 10,000 rows
        </button>
        <button
          id="add"
          onClick={() => setRows((value) => value.concat(buildData(1000)))}
        >
          Append 1,000 rows
        </button>
        <button id="update" onClick={update}>
          Update every 10th row
        </button>
        <button id="clear" onClick={() => setRows([])}>
          Clear
        </button>
        <button id="swaprows" onClick={swapRows}>
          Swap rows
        </button>
      </div>
      <table>
        <tbody>
          <For each={rows()}>
            {(row) => (
              <tr class={selected() === row.id ? 'selected' : ''}>
                <td>{row.id}</td>
                <td>
                  <a onClick={() => setSelected(row.id)}>{row.label}</a>
                </td>
                <td>
                  <button
                    data-remove={row.id}
                    onClick={() => removeRow(row.id)}
                  >
                    remove
                  </button>
                </td>
                <td />
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  )
}

render(() => <App />, document.querySelector('#main'))
window.__jfbReady = true

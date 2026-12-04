/** @jsxImportSource @benosjs/dom */
import { batch, signal } from '@benosjs/core'
import { For, render } from '@benosjs/dom'

const adjectives = ["pretty", "large", "big", "small", "tall", "short", "long", "handsome", "plain", "quaint", "clean", "elegant", "easy", "angry", "crazy", "helpful", "mushy", "odd", "unsightly", "adorable", "important", "inexpensive", "cheap", "expensive", "fancy"] // prettier-ignore
const colors = ["red", "yellow", "blue", "green", "pink", "brown", "purple", "brown", "white", "black", "orange"] // prettier-ignore
const nouns = ["table", "chair", "house", "bbq", "desk", "car", "pony", "cookie", "sandwich", "burger", "pizza", "mouse", "keyboard"] // prettier-ignore

const random = (max) => Math.round(Math.random() * 1000) % max

let nextId = 1

// Rows are plain values; <For> keys them by id, and an update replaces a row
// object under the same key, which Benos turns into a text update.
function buildData(count) {
  const data = new Array(count)
  for (let i = 0; i < count; i++)
    data[i] = {
      id: nextId++,
      label: `${adjectives[random(adjectives.length)]} ${colors[random(colors.length)]} ${nouns[random(nouns.length)]}`,
    }
  return data
}

const rows = signal([])
const selected = signal(0)

const run = () => rows.set(buildData(1000))
const runLots = () => rows.set(buildData(10000))
const add = () => rows.update((value) => value.concat(buildData(1000)))
const update = () =>
  batch(() =>
    rows.update((value) =>
      value.map((row, index) =>
        index % 10 === 0 ? { ...row, label: row.label + ' !!!' } : row,
      ),
    ),
  )
const clear = () => rows.set([])
const swapRows = () =>
  rows.update((value) => {
    if (value.length <= 998) return value
    const next = value.slice()
    const item = next[1]
    next[1] = next[998]
    next[998] = item
    return next
  })
const remove = (id) =>
  rows.update((value) => value.filter((row) => row.id !== id))

function Button(props) {
  return (
    <div class="col-sm-6 smallpad">
      <button
        id={props.id}
        class="btn btn-primary btn-block"
        type="button"
        onClick={props.onClick}
      >
        {props.text}
      </button>
    </div>
  )
}

function Row(props) {
  return (
    <tr class={selected() === props.row().id ? 'danger' : ''}>
      <td class="col-md-1">{props.row().id}</td>
      <td class="col-md-4">
        <a onClick={() => selected.set(props.row().id)}>{props.row().label}</a>
      </td>
      <td class="col-md-1">
        <a onClick={() => remove(props.row().id)}>
          <span class="glyphicon glyphicon-remove" aria-hidden="true" />
        </a>
      </td>
      <td class="col-md-6" />
    </tr>
  )
}

function App() {
  return (
    <div class="container">
      <div class="jumbotron">
        <div class="row">
          <div class="col-md-6">
            <h1>Benos</h1>
          </div>
          <div class="col-md-6">
            <div class="row">
              <Button id="run" text="Create 1,000 rows" onClick={run} />
              <Button
                id="runlots"
                text="Create 10,000 rows"
                onClick={runLots}
              />
              <Button id="add" text="Append 1,000 rows" onClick={add} />
              <Button
                id="update"
                text="Update every 10th row"
                onClick={update}
              />
              <Button id="clear" text="Clear" onClick={clear} />
              <Button id="swaprows" text="Swap Rows" onClick={swapRows} />
            </div>
          </div>
        </div>
      </div>
      <table class="table table-hover table-striped test-data">
        <tbody>
          <For each={rows()} by={(row) => row.id}>
            {(row) => <Row row={row} />}
          </For>
        </tbody>
      </table>
      <span class="preloadicon glyphicon glyphicon-remove" aria-hidden="true" />
    </div>
  )
}

render(() => <App />, document.getElementById('main'))

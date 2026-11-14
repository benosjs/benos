// A small development app for the devtools extension tests: a counter with a
// computed, and a keyed list.
import { computed, signal } from '@benosjs/core'
import { For, render } from '@benosjs/dom'

function Counter() {
  const count = signal(0)
  const double = computed(() => count() * 2)
  return (
    <section class="counter">
      <button
        type="button"
        class="increment"
        onClick={() => count.set(count() + 1)}
      >
        Count: {count()}
      </button>
      <p class="double">Double: {double()}</p>
    </section>
  )
}

function Item(props: { label: string }) {
  return <li class="item">{props.label}</li>
}

function App() {
  const items = signal(['alpha', 'beta', 'gamma'])
  return (
    <main>
      <Counter />
      <ul>
        <For each={items()}>{(item) => <Item label={item()} />}</For>
      </ul>
    </main>
  )
}

const host = document.querySelector<HTMLElement>('#app')
if (!host) throw new Error('Devtools fixture host is missing')
render(() => <App />, host)

// The devtools extension's profiler, time travel, and leak tests (DX-15b): a
// counter, and a `Ticker` whose `createRoot` outlives it when it is hidden.
import { computed, createRoot, effect, signal } from '@benosjs/core'
import { render, Show } from '@benosjs/dom'

const tick = signal(0)

function Ticker() {
  // Never disposed: the root outlives the component.
  createRoot(() => {
    effect(function follow() {
      tick()
    })
  })
  return <p class="ticker">ticking</p>
}

function App() {
  const count = signal(0)
  const double = computed(() => count() * 2)
  const shown = signal(true)
  return (
    <main>
      <button
        type="button"
        class="increment"
        onClick={() => count.set(count() + 1)}
      >
        Count: {count()}
      </button>
      <p class="double">Double: {double()}</p>
      <button type="button" class="hide" onClick={() => shown.set(false)}>
        Hide ticker
      </button>
      <Show when={shown()}>
        <Ticker />
      </Show>
    </main>
  )
}

const host = document.querySelector<HTMLElement>('#app')
if (!host) throw new Error('Devtools leak fixture host is missing')
render(() => <App />, host)

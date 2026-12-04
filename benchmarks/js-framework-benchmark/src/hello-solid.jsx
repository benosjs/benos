import { createSignal } from 'solid-js'
import { render } from 'solid-js/web'

// Hello-world size baseline: one component, one counter, one button.
function Counter() {
  const [count, setCount] = createSignal(0)
  return (
    <button onClick={() => setCount((value) => value + 1)}>
      Count: {count()}
    </button>
  )
}

render(() => <Counter />, document.querySelector('#main'))

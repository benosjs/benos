/** @jsxImportSource @benosjs/dom */
import { signal } from '@benosjs/core'
import { render } from '@benosjs/dom'

// Hello-world size baseline: one component, one counter, one button.
function Counter() {
  const count = signal(0)
  return (
    <button onClick={() => count.update((value) => value + 1)}>
      Count: {count()}
    </button>
  )
}

const host = document.querySelector('#main')
if (!(host instanceof HTMLElement)) throw new Error('Missing #main')
render(() => <Counter />, host)

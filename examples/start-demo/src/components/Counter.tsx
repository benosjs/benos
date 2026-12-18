import { signal } from '@benosjs/core'
import { island } from '@benosjs/start'

function CounterView(props: { start: number; label: string }) {
  const count = signal(props.start)
  return (
    <button
      type="button"
      class="counter"
      onClick={() => count.set(count() + 1)}
    >
      {props.label}: {count()}
    </button>
  )
}

/** An island: on an islands route it is the only JavaScript the page loads. */
export const Counter = island(CounterView)

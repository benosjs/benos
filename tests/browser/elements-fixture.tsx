import { onCleanup } from '@benosjs/core'
import type { Child } from '@benosjs/dom'
import { defineElement, getElementHost } from '@benosjs/elements'

interface CounterProps {
  count: number
  label: string
  open: boolean
  config: { step: number }
  children?: Child
}

const stats = { setups: 0, cleanups: 0 }

function Counter(props: CounterProps) {
  stats.setups++
  onCleanup(() => stats.cleanups++)
  const host = getElementHost()
  return (
    <div class="counter">
      <span class="text">
        {props.label} {props.count} {props.open ? 'open' : 'closed'}{' '}
        {props.config.step}
      </span>
      <button
        type="button"
        onClick={() =>
          host.dispatchEvent(
            new CustomEvent('increment', {
              detail: props.count + props.config.step,
              bubbles: true,
              composed: true,
            }),
          )
        }
      >
        +
      </button>
      <div class="slot">{props.children}</div>
    </div>
  )
}

defineElement('x-counter', Counter, {
  props: {
    count: { type: 'number', reflect: true, default: 0 },
    label: { default: 'Count' },
    open: { type: 'boolean', reflect: true, default: false },
    config: { type: 'json', default: { step: 1 } },
  },
  styles: '.counter { color: rgb(1, 2, 3) } :host { display: block }',
})

function Light(props: { name: string }) {
  return (
    <p class="light">
      Hello {props.name}
      <button
        type="button"
        onClick={(event) => {
          const button = event.currentTarget
          button.textContent = 'clicked'
        }}
      >
        light
      </button>
    </p>
  )
}

function defineLate(): void {
  defineElement('x-late', (props: { value: number }) => <b>{props.value}</b>, {
    props: { value: { type: 'number', reflect: true } },
    shadow: false,
  })
}

defineElement('x-light', Light, {
  props: { name: { default: 'world' } },
  shadow: false,
})

declare global {
  interface Window {
    __benosElements?: { stats: typeof stats; defineLate: () => void }
  }
}

window.__benosElements = { stats, defineLate }

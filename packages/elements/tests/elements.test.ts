// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { onCleanup } from '@benosjs/core'
import { jsx } from '@benosjs/dom'
import type { Child } from '@benosjs/dom'
import { defineElement, getElementHost } from '../src/index.js'

afterEach(() => {
  document.body.replaceChildren()
})

const tick = () => new Promise<void>((resolve) => queueMicrotask(resolve))

interface CounterProps {
  count: number
  label: string
  open: boolean
  config: { step: number }
  children?: Child
}

let setups = 0
let cleanups = 0
function Counter(props: CounterProps): Child {
  setups++
  onCleanup(() => cleanups++)
  const host = getElementHost()
  return jsx('div', {
    class: 'counter',
    children: [
      jsx('span', {
        class: 'text',
        get children() {
          return `${props.label} ${props.count} ${props.open ? 'open' : 'closed'} ${props.config.step}`
        },
      }),
      jsx('button', {
        onClick: () =>
          host.dispatchEvent(
            new CustomEvent('increment', { detail: props.count + 1 }),
          ),
        children: '+',
      }),
      jsx('div', {
        class: 'slot',
        get children() {
          return props.children
        },
      }),
    ],
  })
}

const UnitCounter = defineElement('unit-counter', Counter, {
  props: {
    count: { type: 'number', reflect: true, default: 0 },
    label: { default: 'Count' },
    open: { type: 'boolean', reflect: true, default: false },
    config: { type: 'json', default: { step: 1 } },
  },
  styles: '.counter { color: red }',
})

function text(element: Element): string | undefined {
  return element.shadowRoot?.querySelector('.text')?.textContent ?? undefined
}

describe('defineElement', () => {
  it('maps attributes to typed props and reflects property writes', () => {
    const element = new UnitCounter()
    document.body.append(element)
    expect(text(element)).toBe('Count 0 closed 1')
    element.setAttribute('count', '3')
    element.setAttribute('label', 'Clicks')
    element.setAttribute('open', '')
    element.setAttribute('config', '{"step":5}')
    expect(element.count).toBe(3)
    expect(text(element)).toBe('Clicks 3 open 5')
    element.count = 7
    element.open = false
    expect(element.getAttribute('count')).toBe('7')
    expect(element.hasAttribute('open')).toBe(false)
    expect(text(element)).toBe('Clicks 7 closed 5')
    expect(element.shadowRoot?.querySelector('style')?.textContent).toBe(
      '.counter { color: red }',
    )
    expect(UnitCounter.observedAttributes).toEqual([
      'count',
      'label',
      'open',
      'config',
    ])
  })

  it('projects light DOM children through a slot and dispatches events from the host', () => {
    const element = new UnitCounter()
    element.append('child text')
    document.body.append(element)
    const slot = element.shadowRoot?.querySelector('.slot > slot')
    expect(slot).toBeTruthy()
    const details: number[] = []
    element.addEventListener('increment', (event) =>
      details.push((event as CustomEvent<number>).detail),
    )
    element.shadowRoot?.querySelector('button')?.click()
    expect(details).toEqual([1])
  })

  it('keeps state across a move and disposes after removal', async () => {
    setups = 0
    cleanups = 0
    const element = new UnitCounter()
    document.body.append(element)
    const other = document.createElement('section')
    document.body.append(other)
    other.append(element)
    await tick()
    expect([setups, cleanups]).toEqual([1, 0])
    element.remove()
    await tick()
    expect([setups, cleanups]).toEqual([1, 1])
    element.count = 4
    document.body.append(element)
    expect([setups, cleanups]).toEqual([2, 1])
    expect(text(element)).toBe('Count 4 closed 1')
    expect(element.shadowRoot?.querySelectorAll('.counter')).toHaveLength(1)
  })

  it('upgrades properties set before the definition', () => {
    const early = document.createElement('unit-late') as HTMLElement & {
      value?: number
    }
    early.value = 9
    document.body.append(early)
    defineElement(
      'unit-late',
      (props: { value: number }) =>
        jsx('b', {
          get children() {
            return props.value
          },
        }),
      { props: { value: { type: 'number', reflect: true } }, shadow: false },
    )
    expect(early.querySelector('b')?.textContent).toBe('9')
    expect(early.getAttribute('value')).toBe('9')
    early.value = 10
    expect(early.querySelector('b')?.textContent).toBe('10')
  })

  it('throws outside a component of defineElement', () => {
    expect(() => getElementHost()).toThrow()
  })
})

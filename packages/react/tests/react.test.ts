// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import {
  createContext,
  getContext,
  onCleanup,
  onMount,
  signal,
} from '@benosjs/core'
import { jsx, render } from '@benosjs/dom'
import type { Child } from '@benosjs/dom'
import {
  StrictMode,
  act,
  createContext as createReactContext,
  createElement as h,
  useContext,
  useEffect,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { bridgeContext, fromReact, toReact, useSignal } from '../src/index.js'

beforeAll(() => {
  ;(
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true
})

const cleanups: Array<() => void> = []
afterEach(() => {
  act(() => {
    while (cleanups.length) cleanups.pop()?.()
  })
  document.body.replaceChildren()
})

function mountBenos(app: () => Child): HTMLElement {
  const host = document.createElement('div')
  document.body.append(host)
  act(() => {
    cleanups.push(render(app as never, host))
  })
  return host
}

function mountReact(node: ReactNode): { host: HTMLElement; root: Root } {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  act(() => root.render(node))
  cleanups.push(() => root.unmount())
  return { host, root }
}

describe('fromReact', () => {
  it('renders a React component, re-renders it on prop signals and unmounts it', () => {
    const label = signal('one')
    const events: string[] = []
    function Badge(props: { label: string }) {
      useEffect(() => {
        events.push(`mount ${props.label}`)
        return () => events.push('unmount')
      }, [])
      return h('span', { className: 'badge' }, props.label)
    }
    const BenosBadge = fromReact(Badge)
    const show = signal(true)
    const host = mountBenos(() =>
      jsx('div', {
        get children() {
          return show()
            ? jsx(BenosBadge, {
                get label() {
                  return label()
                },
              })
            : null
        },
      }),
    )
    const badge = host.querySelector('benos-react > .badge')
    expect(badge?.textContent).toBe('one')
    expect(host.querySelector('benos-react')?.getAttribute('style')).toBe(
      'display: contents',
    )
    act(() => label.set('two'))
    expect(host.querySelector('.badge')).toBe(badge)
    expect(badge?.textContent).toBe('two')
    act(() => show.set(false))
    expect(host.querySelector('benos-react')).toBeNull()
    expect(events).toEqual(['mount one', 'unmount'])
  })

  it('mounts Benos children under the Benos owner of the call site', () => {
    const Theme = createContext('light')
    const count = signal(1)
    let setups = 0
    function Card(props: { title: string; children?: ReactNode }) {
      return h('section', null, h('h2', null, props.title), props.children)
    }
    const BenosCard = fromReact(Card)
    function Inner() {
      setups++
      return jsx('p', {
        get children() {
          return `${getContext(Theme)} ${count()}`
        },
      })
    }
    const host = mountBenos(() =>
      jsx(Theme.Provider as never, {
        value: 'dark',
        children: () =>
          jsx(BenosCard, {
            title: 'Card',
            get children() {
              return jsx(Inner, {})
            },
          }),
      }),
    )
    expect(host.querySelector('section > benos-slot > p')?.textContent).toBe(
      'dark 1',
    )
    act(() => count.set(2))
    expect(host.querySelector('p')?.textContent).toBe('dark 2')
    expect(setups).toBe(1)
  })

  it('renders React islands among Benos children inside the React component that received them', () => {
    const Selected = createReactContext('none')
    function Tabs(props: { value: string; children?: ReactNode }) {
      return h(
        Selected.Provider,
        { value: props.value },
        h('div', { role: 'tablist' }, props.children),
      )
    }
    function Tab(props: { name: string }) {
      const selected = useContext(Selected)
      return h(
        'button',
        { 'aria-selected': String(selected === props.name) },
        props.name,
      )
    }
    const BenosTabs = fromReact(Tabs)
    const BenosTab = fromReact(Tab)
    const value = signal('b')
    const host = mountBenos(() =>
      jsx(BenosTabs, {
        get value() {
          return value()
        },
        get children() {
          return jsx('span', {
            children: [
              jsx(BenosTab, { name: 'a' }),
              jsx(BenosTab, { name: 'b' }),
            ],
          })
        },
      }),
    )
    const selected = () =>
      [...host.querySelectorAll('button')].map((button) =>
        button.getAttribute('aria-selected'),
      )
    expect(selected()).toEqual(['false', 'true'])
    expect(
      host.querySelectorAll('[role=tablist] span benos-react > button'),
    ).toHaveLength(2)
    act(() => value.set('a'))
    expect(selected()).toEqual(['true', 'false'])
  })

  it('carries a Benos context into React with bridgeContext', () => {
    const BenosTheme = createContext('light')
    const ReactTheme = createReactContext('light')
    function Label() {
      return h('span', null, useContext(ReactTheme))
    }
    const BenosLabel = fromReact(Label, {
      bridges: [bridgeContext(BenosTheme, ReactTheme)],
    })
    const host = mountBenos(() =>
      jsx(BenosTheme.Provider as never, {
        value: 'dark',
        children: () => jsx(BenosLabel, {}),
      }),
    )
    expect(host.querySelector('span')?.textContent).toBe('dark')
  })

  it('runs React handlers before Benos ancestors and honours React stopPropagation', () => {
    const order: string[] = []
    let stop = false
    function Button() {
      return h(
        'button',
        {
          onClick: (event: { stopPropagation(): void }) => {
            order.push('react')
            if (stop) event.stopPropagation()
          },
        },
        'go',
      )
    }
    const BenosButton = fromReact(Button)
    const host = mountBenos(() =>
      jsx('div', {
        onClick: () => order.push('benos'),
        children: jsx(BenosButton, {}),
      }),
    )
    act(() => host.querySelector('button')?.click())
    expect(order).toEqual(['react', 'benos'])
    stop = true
    order.length = 0
    act(() => host.querySelector('button')?.click())
    expect(order).toEqual(['react'])
  })
})

describe('toReact', () => {
  it('runs the Benos component once and updates bindings from React props', () => {
    let setups = 0
    let cleaned = 0
    function Counter(props: { count: number; label: string }) {
      setups++
      onCleanup(() => cleaned++)
      return jsx('output', {
        get children() {
          return `${props.label}: ${props.count}`
        },
      })
    }
    const ReactCounter = toReact(Counter)
    let increment!: () => void
    function App() {
      const [count, setCount] = useState(0)
      increment = () => setCount((value) => value + 1)
      return h(ReactCounter, { count, label: 'clicks' })
    }
    const { host, root } = mountReact(h(App))
    const output = host.querySelector('benos-root > output')
    expect(output?.textContent).toBe('clicks: 0')
    act(() => increment())
    act(() => increment())
    expect(host.querySelector('output')).toBe(output)
    expect(output?.textContent).toBe('clicks: 2')
    expect(setups).toBe(1)
    act(() => root.render(null))
    expect(cleaned).toBe(1)
  })

  it('renders React children as portals that keep React context and state', () => {
    const Theme = createReactContext('light')
    function Frame(props: { children?: Child }) {
      return jsx('div', { class: 'frame', children: props.children })
    }
    const ReactFrame = toReact(Frame)
    function Themed() {
      return h('em', null, useContext(Theme))
    }
    let setLabel!: (value: string) => void
    function App() {
      const [label, set] = useState('a')
      setLabel = set
      return h(
        Theme.Provider,
        { value: 'dark' },
        h(ReactFrame, null, h(Themed), h('b', null, label)),
      )
    }
    const { host } = mountReact(h(App))
    expect(host.querySelector('.frame > react-slot > em')?.textContent).toBe(
      'dark',
    )
    const bold = host.querySelector('.frame b')
    expect(bold?.textContent).toBe('a')
    act(() => setLabel('b'))
    expect(host.querySelector('.frame b')).toBe(bold)
    expect(bold?.textContent).toBe('b')
  })

  it('renders React islands inside a Benos island as portals of the outer React tree', () => {
    const Theme = createReactContext('light')
    function Leaf() {
      return h('i', null, useContext(Theme))
    }
    const BenosLeaf = fromReact(Leaf)
    function Panel() {
      return jsx('div', { class: 'panel', children: jsx(BenosLeaf, {}) })
    }
    const ReactPanel = toReact(Panel)
    const { host } = mountReact(
      h(Theme.Provider, { value: 'outer' }, h(ReactPanel)),
    )
    expect(host.querySelector('.panel > benos-react > i')?.textContent).toBe(
      'outer',
    )
  })

  it('mounts a Benos island inside a React island under the outer Benos owner', () => {
    const Locale = createContext('en')
    function Leaf() {
      return jsx('span', { children: getContext(Locale) })
    }
    const ReactLeaf = toReact(Leaf)
    function Layout() {
      return h('main', null, h(ReactLeaf))
    }
    const BenosLayout = fromReact(Layout)
    const host = mountBenos(() =>
      jsx(Locale.Provider as never, {
        value: 'fr',
        children: () => jsx(BenosLayout, {}),
      }),
    )
    expect(host.querySelector('main span')?.textContent).toBe('fr')
  })

  it('bridges a React context into Benos and remounts when it changes', () => {
    const BenosTheme = createContext('light')
    const ReactTheme = createReactContext('light')
    let setups = 0
    function Label() {
      setups++
      return jsx('span', { children: getContext(BenosTheme) })
    }
    const ReactLabel = toReact(Label, {
      bridges: [bridgeContext(BenosTheme, ReactTheme)],
    })
    let setTheme!: (value: string) => void
    function App() {
      const [theme, set] = useState('dark')
      setTheme = set
      return h(ReactTheme.Provider, { value: theme }, h(ReactLabel))
    }
    const { host } = mountReact(h(App))
    expect(host.querySelector('span')?.textContent).toBe('dark')
    act(() => setTheme('blue'))
    expect(host.querySelector('span')?.textContent).toBe('blue')
    expect(setups).toBe(2)
  })

  it('delivers clicks to React ancestors before delegated Benos handlers', () => {
    const order: string[] = []
    function Button() {
      return jsx('button', {
        onClick: () => order.push('benos'),
        onClickCapture: () => order.push('benos capture'),
        children: 'go',
      })
    }
    const ReactButton = toReact(Button)
    const { host } = mountReact(
      h('div', { onClick: () => order.push('react') }, h(ReactButton)),
    )
    act(() => host.querySelector('button')?.click())
    expect(order).toEqual(['benos capture', 'react', 'benos'])
  })

  it('mounts once under Strict Mode double effects', () => {
    let live = 0
    function Probe() {
      live++
      onCleanup(() => live--)
      onMount(() => undefined)
      return jsx('i', { children: 'probe' })
    }
    const ReactProbe = toReact(Probe)
    const { host } = mountReact(h(StrictMode, null, h(ReactProbe)))
    expect(live).toBe(1)
    expect(host.querySelectorAll('i')).toHaveLength(1)
  })
})

describe('useSignal', () => {
  it('re-renders a React component when a Benos signal changes', () => {
    const count = signal(1)
    let renders = 0
    function View() {
      renders++
      return h('span', null, useSignal(count))
    }
    const { host } = mountReact(h(View))
    expect(host.textContent).toBe('1')
    act(() => count.set(5))
    expect(host.textContent).toBe('5')
    expect(renders).toBe(2)
  })
})

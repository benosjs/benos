// @vitest-environment happy-dom
import { hook } from './install.js'
import { must } from './support.js'
import { afterEach, describe, expect, it } from 'vitest'
import { signal } from '@benosjs/core'
import { resource, startTransition, Suspense } from '../../async/src/index.js'
import { jsx, render } from '../../dom/src/index.js'
import { connectInProcess, type TestConnection } from '../src/testing.js'
import type {
  ModuleNodeView,
  ModuleSnapshot,
  Preview,
} from '../src/protocol.js'

const roots: Array<() => void> = []
let connection: TestConnection | undefined

async function flushAsync(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
}

afterEach(() => {
  connection?.disconnect()
  connection = undefined
  while (roots.length) roots.pop()?.()
  document.body.replaceChildren()
})

function snapshot(): ModuleNodeView {
  connection ??= connectInProcess()
  const result = connection.request<ModuleSnapshot>('module.snapshot', {
    name: 'async',
  })
  expect(result.instances).toHaveLength(1)
  return must(result.instances[0]).node
}

function section(root: ModuleNodeView, title: string): ModuleNodeView {
  return must(root.children.find((child) => child.title === title))
}

function field(node: ModuleNodeView, label: string): Preview {
  // A field holding an accessor carries its node: shown here as the link.
  const found = must(node.fields.find((entry) => entry.label === label))
  return (
    found.node
      ? { t: 'function', name: '', handle: '', node: found.node }
      : found.value
  ) as Preview
}

/** A resource read under a Suspense boundary, resolved by hand. */
function mountPending(): {
  resolve: (value: string) => void
  calls: () => number
} {
  let resolve!: (value: string) => void
  let calls = 0
  function Content() {
    const data = resource(
      () => 'item',
      function loadItem() {
        calls++
        return new Promise<string>((done) => {
          resolve = done
        })
      },
    )
    return jsx('p', {
      get children() {
        return data.read() ?? 'preparing'
      },
    })
  }
  roots.push(
    render(
      () =>
        jsx(Suspense, {
          fallback: jsx('span', { children: 'Loading' }),
          children: jsx(Content, {}),
        }),
      document.body,
    ),
  )
  return { resolve: (value) => resolve(value), calls: () => calls }
}

describe('async module adapter', () => {
  it('registers one registry instance', () => {
    expect(hook.modules.get('async')?.adapter.name).toBe('async')
    connection = connectInProcess()
    const list =
      connection.request<Array<{ name: string; instances: number }>>(
        'module.list',
      )
    expect(list).toContainEqual({ name: 'async', instances: 1 })
    expect(snapshot().title).toBe('Async')
  })

  it('shows a pending resource and its boundary, then ready content', async () => {
    const { resolve, calls } = mountPending()
    await flushAsync()
    expect(document.body.textContent).toBe('Loading')
    expect(calls()).toBe(1)

    let root = snapshot()
    const pending = must(section(root, 'Resources').children[0])
    expect(pending.title).toBe('loadItem')
    expect(pending.badge).toBe('pending')
    // Signals are linked to their reactive nodes, not read into values.
    expect(field(pending, 'state')).toMatchObject({ t: 'function' })
    expect(field(pending, 'state')).toHaveProperty('node')
    expect(field(pending, 'value')).toHaveProperty('node')
    const boundary = must(section(root, 'Suspense boundaries').children[0])
    expect(boundary.badge).toBe('fallback')
    expect(field(boundary, 'pending')).toEqual({ t: 'number', v: '1' })
    expect(field(boundary, 'fallback showing')).toEqual({
      t: 'boolean',
      v: true,
    })

    resolve('Ready')
    await flushAsync()
    expect(document.body.textContent).toBe('Ready')
    root = snapshot()
    expect(must(section(root, 'Resources').children[0]).badge).toBe('ready')
    const shown = must(section(root, 'Suspense boundaries').children[0])
    expect(shown.badge).toBe('content')
    expect(field(shown, 'pending')).toEqual({ t: 'number', v: '0' })
    expect(field(shown, 'fallback showing')).toEqual({
      t: 'boolean',
      v: false,
    })
    // Snapshots never call the fetcher.
    expect(calls()).toBe(1)
  })

  it('lists a pending transition until it settles', async () => {
    const key = signal('A')
    const requests = new Map<string, (value: string) => void>()
    function App() {
      const data = resource(
        key,
        (next) => new Promise<string>((done) => requests.set(next, done)),
      )
      function Content() {
        return jsx('p', {
          get children() {
            return data.read() ?? 'pending'
          },
        })
      }
      return jsx(Suspense, {
        fallback: jsx('span', { children: 'Loading' }),
        children: jsx(Content, {}),
      })
    }
    roots.push(render(() => jsx(App, {}), document.body))
    requests.get('A')?.('A')
    await flushAsync()
    expect(document.body.textContent).toBe('A')
    expect(section(snapshot(), 'Transitions').children).toEqual([])

    const transition = startTransition(() => key.set('B'))
    await flushAsync()
    let root = snapshot()
    const listed = section(root, 'Transitions').children
    expect(listed).toHaveLength(1)
    expect(must(listed[0]).badge).toBe('pending')
    expect(must(section(root, 'Suspense boundaries').children[0]).badge).toBe(
      'transition',
    )
    expect(must(section(root, 'Resources').children[0]).badge).toBe('pending')

    requests.get('B')?.('B')
    await transition
    expect(document.body.textContent).toBe('B')
    root = snapshot()
    expect(section(root, 'Transitions').children).toEqual([])
    expect(must(section(root, 'Suspense boundaries').children[0]).badge).toBe(
      'content',
    )
    expect(requests.size).toBe(2)
  })

  it('drops disposed resources and boundaries', async () => {
    mountPending()
    await flushAsync()
    expect(section(snapshot(), 'Resources').children).toHaveLength(1)
    roots.pop()?.()
    const root = snapshot()
    expect(section(root, 'Resources').children).toEqual([])
    expect(section(root, 'Suspense boundaries').children).toEqual([])
  })

  it('tells a watching panel when boundary state changes', async () => {
    connection = connectInProcess()
    connection.request('module.watch', { names: ['async'] })
    const { resolve } = mountPending()
    connection.drain()
    connection.events.length = 0
    resolve('Ready')
    await flushAsync()
    connection.drain()
    expect(
      connection.events.some(
        (event) =>
          event.name === 'module.changed' &&
          (event.data as { names: string[] }).names.includes('async'),
      ),
    ).toBe(true)
  })
})

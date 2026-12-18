// @vitest-environment happy-dom
import { hook } from './install.js'
import { must } from './support.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { signal } from '@benosjs/core'
import { For, jsx, render } from '../../dom/src/index.js'
import { OVERLAY_ATTRIBUTE } from '../src/overlay.js'
import { connectInProcess, type TestConnection } from '../src/testing.js'
import type {
  ElementInspection,
  OwnerDetails,
  RootSummary,
} from '../src/protocol.js'

const roots: Array<() => void> = []
let connection: TestConnection | undefined

afterEach(() => {
  connection?.disconnect()
  connection = undefined
  while (roots.length) roots.pop()?.()
  document.body.replaceChildren()
  document.documentElement
    .querySelectorAll(`[${OVERLAY_ATTRIBUTE}]`)
    .forEach((host) => host.remove())
})

function mount(app: () => unknown): HTMLElement {
  const host = document.createElement('div')
  document.body.append(host)
  roots.push(render(app as never, host))
  return host
}

function ownerNamed(name: string): string {
  const conn = must(connection)
  const visit = (id: string): string | undefined => {
    const { children } = conn.request<{
      children: Array<{ id: string; name: string }>
    }>('tree.children', { owner: id, limit: 1000 })
    for (const child of children) {
      if (child.name === name) return child.id
      const found = visit(child.id)
      if (found) return found
    }
    return undefined
  }
  for (const root of conn.request<RootSummary[]>('tree.roots')) {
    const found = visit(root.id)
    if (found) return found
  }
  throw new Error(`no owner ${name}`)
}

describe('the element picker', () => {
  it('selects the clicked element without the app seeing the click', () => {
    const clicked = vi.fn()
    function App() {
      return jsx('button', { onClick: clicked, children: 'go' })
    }
    mount(() => jsx(App, {}))
    connection = connectInProcess()
    connection.request('pick.start')
    const button = must(document.querySelector('button'))
    button.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }))
    // The overlay host sits outside body, under the document element.
    const overlay = document.documentElement.querySelector(
      `:scope > [${OVERLAY_ATTRIBUTE}]`,
    )
    expect(overlay).not.toBeNull()
    expect(document.body.contains(overlay)).toBe(false)
    button.click()
    expect(clicked).not.toHaveBeenCalled()
    const names = connection.events.map((event) => event.name)
    expect(names).toContain('picked')
    expect(names.at(-1)).toBe('pick.stopped')
    const picked = connection.events.find((event) => event.name === 'picked')
      ?.data as ElementInspection
    expect(picked.owner).toBe(ownerNamed('App'))
    expect(picked.element).toBe('<button>')
    expect(picked.bindings.map((binding) => binding.kind)).toEqual(['event'])
    expect(picked.bindings[0]?.element).toBe(picked.elementId)
    // Picking has stopped: the app sees the next click.
    button.click()
    expect(clicked).toHaveBeenCalledOnce()
  })

  it('cancels on Escape', () => {
    function App() {
      return jsx('p', { children: 'x' })
    }
    mount(() => jsx(App, {}))
    connection = connectInProcess()
    connection.request('pick.start')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    const names = connection.events.map((event) => event.name)
    expect(names).not.toContain('picked')
    expect(names.at(-1)).toBe('pick.stopped')
  })

  it('finds the component of an element with no bindings', () => {
    function Static() {
      return jsx('section', { children: jsx('em', { children: 'plain' }) })
    }
    mount(() => jsx(Static, {}))
    connection = connectInProcess()
    hook.mark(must(document.querySelector('em')))
    const inspected = must(
      connection.request<ElementInspection | null>('element.inspect'),
    )
    expect(inspected.bindings).toEqual([])
    expect(inspected.owner).toBe(ownerNamed('Static'))
  })
})

describe('owner details for the panel', () => {
  it('marks user signals editable and renderer-internal state not', () => {
    const items = signal([1])
    function Row(props: { value: number }) {
      const local = signal(props.value, { name: 'local' })
      return jsx('li', {
        get children() {
          return String(local())
        },
      })
    }
    function App() {
      return jsx('ul', {
        children: jsx(For, {
          get each() {
            return items()
          },
          children: (item: () => number) =>
            jsx(Row, {
              get value() {
                return item()
              },
            }),
        }),
      })
    }
    mount(() => jsx(App, {}))
    connection = connectInProcess()
    const row = connection.request<OwnerDetails>('owner.details', {
      owner: ownerNamed('Row'),
    })
    expect(row.signals.map((node) => [node.name, node.editable])).toEqual([
      ['local', true],
    ])
    // The list item's renderer-internal state is a source of the Row's
    // binding but not editable.
    const list = connection.request<OwnerDetails>('owner.details', {
      owner: ownerNamed('For'),
    })
    expect(list.signals).toEqual([])
  })

  it('invokes a getter prop only through the explicit request', () => {
    const label = signal('hi')
    let reads = 0
    function Badge(props: { label: string }) {
      return jsx('span', {
        get children() {
          return props.label
        },
      })
    }
    mount(() =>
      jsx(Badge, {
        get label() {
          reads++
          return label()
        },
      }),
    )
    connection = connectInProcess()
    const before = reads
    const details = connection.request<OwnerDetails>('owner.details', {
      owner: ownerNamed('Badge'),
    })
    expect(details.props).toEqual([['label', { t: 'getter', name: 'label' }]])
    expect(reads).toBe(before)
    const value = connection.request('value.invoke', {
      handle: details.propsHandle,
      path: ['label'],
    })
    expect(value).toEqual({ t: 'string', v: 'hi' })
    expect(reads).toBe(before + 1)
  })

  it('highlights an owner without throwing when nothing has a size', () => {
    function App() {
      return jsx('div', { children: 'x' })
    }
    mount(() => jsx(App, {}))
    connection = connectInProcess()
    // happy-dom lays nothing out, so there is nothing to outline.
    expect(
      connection.request('highlight', { owner: ownerNamed('App') }),
    ).toEqual({ shown: 0 })
    expect(connection.request('highlight', {})).toEqual({ shown: 0 })
  })
})

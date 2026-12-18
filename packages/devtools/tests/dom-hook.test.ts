// @vitest-environment happy-dom
import { hook } from './install.js'
import { must } from './support.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { onMount, signal } from '@benosjs/core'
import { For, Show, instantiate, jsx, render } from '../../dom/src/index.js'
import {
  directTemplate,
  directTemplateDefinition,
} from '../../dom/src/experimental-direct.js'
import type { BindingRecord, KernelNode, KernelOwner } from '../src/hook.js'
import { connectInProcess, type TestConnection } from '../src/testing.js'
import type { OwnerDetails, RootSummary } from '../src/protocol.js'

const core = must(hook.runtimes[0]).core
const roots: Array<() => void> = []
let connection: TestConnection | undefined

function mount(app: () => unknown): HTMLElement {
  const host = document.createElement('div')
  host.id = 'app'
  document.body.append(host)
  roots.push(render(app as never, host))
  return host
}

function nodeOf(read: () => unknown): KernelNode {
  const node = core.nodeOf(read)
  if (!node) throw new Error('not an accessor')
  return node
}

function bindingsAt(node: Node): BindingRecord[] {
  return hook.records.bindingsAt.get(node) ?? []
}

function readsOf(binding: BindingRecord): KernelNode[] {
  return binding.effect ? core.sources(binding.effect) : []
}

function componentOwner(name: string): KernelOwner {
  connection ??= connectInProcess()
  const found: KernelOwner[] = []
  const visit = (id: string): void => {
    const { children } = must(connection).request<{
      children: Array<{ id: string; name: string }>
    }>('tree.children', { owner: id, limit: 10_000 })
    for (const child of children) {
      if (child.name === name)
        found.push(must(connection).agent.object(child.id))
      visit(child.id)
    }
  }
  for (const root of connection.request<RootSummary[]>('tree.roots'))
    visit(root.id)
  if (found.length !== 1)
    throw new Error(`${found.length} owners named ${name}`)
  return must(found[0])
}

afterEach(() => {
  connection?.disconnect()
  connection = undefined
  while (roots.length) roots.pop()?.()
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

describe('render roots and components', () => {
  it('records the render host and lists it as a render root', () => {
    function App() {
      return jsx('p', { children: 'hello' })
    }
    mount(() => jsx(App, {}))
    connection = connectInProcess()
    const renders = connection
      .request<RootSummary[]>('tree.roots')
      .filter((root) => root.rootKind === 'render')
    expect(renders).toHaveLength(1)
    expect(renders[0]?.host).toBe('<div#app>')
    expect(renders[0]?.name).toBe('render')
    const app = componentOwner('App')
    expect(hook.records.components.get(app)?.range.nodes[0]).toBe(
      document.querySelector('p'),
    )
  })

  it('names control flow and pages a list', () => {
    const items = signal([1, 2, 3])
    function Row(props: { value: number }) {
      return jsx('li', { children: String(props.value) })
    }
    function App() {
      return jsx(Show, {
        when: true,
        children: jsx('ul', {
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
        }),
      })
    }
    mount(() => jsx(App, {}))
    const list = componentOwner('For')
    expect(componentOwner('Show')).toBeTruthy()
    const id = must(connection).agent.id(list, 'o')
    const page = must(connection).request<{
      total: number
      children: unknown[]
    }>('tree.children', { owner: id, limit: 2 })
    expect(page.total).toBe(3)
    expect(page.children).toHaveLength(2)
    const details = must(connection).request<OwnerDetails>('owner.details', {
      owner: id,
    })
    expect(details.control).toBe('for')
  })
})

describe('bindings', () => {
  it('pairs element-prop bindings with the render effects that write them', () => {
    const cls = signal('a', { name: 'cls' })
    const label = signal('one', { name: 'label' })
    const click = vi.fn()
    function App() {
      return jsx('button', {
        get class() {
          return cls()
        },
        onClick: click,
        get children() {
          return label()
        },
      })
    }
    mount(() => jsx(App, {}))
    const button = must(document.querySelector('button'))
    const [attribute, event, child] = bindingsAt(button)
    expect(attribute?.kind).toBe('attribute')
    expect(attribute?.name).toBe('class')
    expect(readsOf(must(attribute))).toEqual([nodeOf(cls)])
    expect(core.describe(must(must(attribute).effect)).tier).toBe('render')
    expect(event?.kind).toBe('event')
    expect(event?.name).toBe('click')
    expect(event?.effect).toBeNull()
    expect(event?.owner).toBe(componentOwner('App'))
    // A child slot's binding is keyed by its marker's parent element.
    expect(child?.kind).toBe('child')
    expect(child?.target.nodeType).toBe(8)
    expect(readsOf(must(child))).toEqual([nodeOf(label)])
    expect(core.describe(must(must(child).effect)).owner).toBe(
      componentOwner('App'),
    )
  })

  it('pairs template-plan bindings and finds their locations', () => {
    const title = signal('t', { name: 'title' })
    const plan = {
      id: 'devtools-plan',
      nodes: [
        {
          op: 'element' as const,
          tag: 'p',
          slot: 0,
          loc: 'Plan.tsx:2:3',
          children: [
            { op: 'text' as const, slot: 1, value: '', loc: 'Plan.tsx:2:10' },
            { op: 'anchor' as const, slot: 2, loc: 'Plan.tsx:2:20' },
          ],
        },
      ],
    }
    function App() {
      return instantiate(plan, (scope) => {
        scope.attr(0, 'title', () => title())
        scope.text(1, () => title())
        scope.child(2, () => title())
        scope.event(0, 'click', () => () => undefined)
      })
    }
    mount(() => jsx(App, {}))
    const paragraph = must(document.querySelector('p'))
    hook.mark(paragraph)
    connection = connectInProcess()
    const inspected = connection.request<{
      owner: string
      bindings: Array<{
        kind: string
        name?: string
        loc?: string
        reads: string[]
      }>
    }>('element.inspect')
    const titleId = connection.agent.id(nodeOf(title), 'n')
    expect(
      inspected.bindings.map(({ kind, name, loc, reads }) => [
        kind,
        name,
        loc,
        reads,
      ]),
    ).toEqual([
      ['attribute', 'title', 'Plan.tsx:2:3', [titleId]],
      ['child', undefined, 'Plan.tsx:2:20', [titleId]],
      ['event', 'click', 'Plan.tsx:2:3', []],
      ['text', undefined, 'Plan.tsx:2:10', [titleId]],
    ])
    expect(connection.agent.object(inspected.owner)).toBe(componentOwner('App'))
  })

  it('pairs direct-template bindings with their compiler locations', () => {
    const label = signal('x', { name: 'label' })
    const definition = directTemplateDefinition({
      id: 'devtools-direct',
      html: '<b><!----></b>',
      attributes: [],
      bindings: [
        {
          kind: 'attribute',
          path: [],
          namespace: 'html',
          name: 'title',
          get: (values) => (values[0] as () => string)(),
          loc: 'Direct.tsx:4:5',
        },
        {
          kind: 'child',
          path: [0],
          namespace: 'html',
          get: (values) => (values[0] as () => string)(),
          loc: 'Direct.tsx:4:12',
        },
        {
          kind: 'event',
          path: [],
          namespace: 'html',
          name: 'click',
          get: () => () => undefined,
          loc: 'Direct.tsx:4:20',
        },
      ] as never,
    })
    function App() {
      return directTemplate(definition, [label])
    }
    mount(() => jsx(App, {}))
    const bold = must(document.querySelector('b'))
    const records = bindingsAt(bold)
    expect(records.map((record) => [record.kind, record.source])).toEqual([
      ['attribute', 'Direct.tsx:4:5'],
      ['child', 'Direct.tsx:4:12'],
      ['event', 'Direct.tsx:4:20'],
    ])
    for (const record of records.filter((record) => record.kind !== 'event'))
      expect(readsOf(record)).toEqual([nodeOf(label)])
  })

  it('lists a component’s bindings and the signals each reads', () => {
    const cls = signal('a', { name: 'cls' })
    function App() {
      return jsx('div', {
        get class() {
          return cls()
        },
        onClick: () => undefined,
      })
    }
    mount(() => jsx(App, {}))
    const app = componentOwner('App')
    const details = must(connection).request<OwnerDetails>('owner.details', {
      owner: must(connection).agent.id(app, 'o'),
    })
    expect(details.name).toBe('App')
    expect(
      details.bindings.map((binding) => [binding.kind, binding.name]),
    ).toEqual([
      ['attribute', 'class'],
      ['event', 'click'],
    ])
    expect(details.bindings[0]?.reads).toEqual([
      must(connection).agent.id(nodeOf(cls), 'n'),
    ])
    expect(details.computations[0]?.name).toBe('<div> class')
  })
})

describe('folded owners', () => {
  it('lists bindings of nested templates under their component', () => {
    const label = signal('x', { name: 'label' })
    const inner = {
      id: 'devtools-inner',
      nodes: [
        {
          op: 'element' as const,
          tag: 'span',
          slot: 0,
          children: [{ op: 'anchor' as const, slot: 1 }],
        },
      ],
    }
    const outer = {
      id: 'devtools-outer',
      nodes: [
        {
          op: 'element' as const,
          tag: 'div',
          slot: 0,
          children: [{ op: 'anchor' as const, slot: 1 }],
        },
      ],
    }
    function App() {
      return instantiate(outer, (scope) => {
        scope.attr(0, 'title', () => label())
        // The nested template mounts under a branch owner of the slot.
        scope.child(1, () =>
          instantiate(inner, (nested) => {
            nested.attr(0, 'title', () => label())
            nested.event(0, 'click', () => () => undefined)
            nested.child(1, () => label())
          }),
        )
      })
    }
    mount(() => jsx(App, {}))
    const app = componentOwner('App')
    const details = must(connection).request<OwnerDetails>('owner.details', {
      owner: must(connection).agent.id(app, 'o'),
    })
    expect(
      details.bindings.map((binding) => [
        binding.target,
        binding.kind,
        binding.name,
      ]),
    ).toEqual([
      ['<div>', 'attribute', 'title'],
      // The slot's getter reads no signal, so its effect settled after one
      // run; the binding is still listed.
      ['<div>', 'child', undefined],
      ['<span>', 'attribute', 'title'],
      ['<span>', 'event', 'click'],
      ['<span>', 'child', undefined],
    ])
  })
})

describe('DOM activity', () => {
  it('reports mounts and event dispatches while connected', () => {
    const mounted = vi.fn()
    const dispatched: string[] = []
    const mounts: KernelOwner[] = []
    const stop = hook.connect({
      core: () => ({
        write() {},
        run() {},
        ran() {},
        mount: (owner) => mounts.push(owner),
        flush() {},
        dispose() {},
        error() {},
      }),
      dom: { dispatch: (event) => dispatched.push(event.type) },
    })
    function App() {
      onMount(mounted)
      return jsx('button', { onClick: () => undefined, children: 'go' })
    }
    mount(() => jsx(App, {}))
    must(document.querySelector('button')).click()
    stop()
    expect(mounted).toHaveBeenCalledOnce()
    expect(mounts).toHaveLength(1)
    expect(dispatched).toEqual(['click'])
  })
})

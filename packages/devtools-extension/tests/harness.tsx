import { render } from '@benosjs/dom'
import type {
  BindingSummary,
  Hello,
  Method,
  NodeDetails,
  NodeSummary,
  OwnerDetails,
  OwnerSummary,
  Preview,
  RootSummary,
} from '@benosjs/devtools'
import { expect, vi } from 'vitest'
import type { PanelConnection } from '../src/connection.js'
import type { PageStatus } from '../src/messages.js'
import { App } from '../src/panel/App.js'
import { Sidebar } from '../src/sidebar/Sidebar.js'

export interface Call {
  method: Method
  params: unknown
}

type Handler = (params: Record<string, unknown>) => unknown

/**
 * A scripted, in-memory `PanelConnection`: requests are answered by
 * handlers (a thrown error becomes a rejection, as the agent's error
 * response does), and tests push statuses and agent events by hand.
 */
export class FakeConnection implements PanelConnection {
  readonly calls: Call[] = []
  readonly handlers = new Map<Method, Handler>()
  readonly reloads: Array<{ bindingsFromLoad?: boolean } | undefined> = []
  readonly reveals: string[] = []
  enableCalls = 0
  enableResult = true
  #status: PageStatus
  readonly #statusListeners = new Set<(status: PageStatus) => void>()
  readonly #eventListeners = new Set<(name: string, data: unknown) => void>()

  constructor(status: PageStatus = { kind: 'connecting' }) {
    this.#status = status
  }

  handle(method: Method, handler: Handler): this {
    this.handlers.set(method, handler)
    return this
  }

  request<T>(method: Method, params?: unknown): Promise<T> {
    this.calls.push({ method, params })
    const handler = this.handlers.get(method)
    if (!handler) return Promise.reject(new Error(`No handler for ${method}`))
    try {
      return Promise.resolve(
        handler((params ?? {}) as Record<string, unknown>) as T,
      )
    } catch (error) {
      return Promise.reject(error)
    }
  }

  onEvent(listener: (name: string, data: unknown) => void): () => void {
    this.#eventListeners.add(listener)
    return () => this.#eventListeners.delete(listener)
  }

  onStatus(listener: (status: PageStatus) => void): () => void {
    listener(this.#status)
    this.#statusListeners.add(listener)
    return () => this.#statusListeners.delete(listener)
  }

  reload(options?: { bindingsFromLoad?: boolean }): void {
    this.reloads.push(options)
  }

  reveal(handle: string): void {
    this.reveals.push(handle)
  }

  enableSite(): Promise<boolean> {
    this.enableCalls++
    return Promise.resolve(this.enableResult)
  }

  setStatus(status: PageStatus): void {
    this.#status = status
    for (const listener of this.#statusListeners) listener(status)
  }

  emit(name: string, data: unknown = {}): void {
    for (const listener of this.#eventListeners) listener(name, data)
  }

  /** The params of every call to `method`, in order. */
  paramsOf(method: Method): unknown[] {
    return this.calls
      .filter((call) => call.method === method)
      .map((call) => call.params)
  }

  count(method: Method): number {
    return this.paramsOf(method).length
  }

  clearCalls(): void {
    this.calls.length = 0
  }
}

// ------------------------------------------------------------------------
// A small app, as the agent would describe it:
//
//   render → <div#app>         r1
//     App                      o2   (signals count, internal; computed doubled)
//       <Show>                 o3
//         <For> 450 items      o5   (each Row under a folded branch b<i>)
//           Row key=0 …        o100 … o549
//       Header                 o4
//   Detached
//     root                     r2
// ------------------------------------------------------------------------

export const ROWS = 450

export function hello(since: number | null = 0): Hello {
  return {
    protocol: 1,
    runtimes: [{ id: 1, benos: '0.7.2', protocol: 1, dom: true }],
    bindings: { mode: since === 0 ? 'load' : 'connect', since },
  }
}

const num = (value: number): Preview => ({ t: 'number', v: String(value) })
const str = (value: string): Preview => ({ t: 'string', v: value })

function owner(
  id: string,
  name: string,
  children: number,
  extra: Partial<OwnerSummary> = {},
): OwnerSummary {
  return { id, kind: 'component', name, disposed: false, children, ...extra }
}

export interface Page {
  connection: FakeConnection
  /** Live values the handlers read; tests change them. */
  values: Record<string, Preview>
  versions: Record<string, number>
  fresh: Record<string, boolean>
  owners: Map<string, OwnerDetails>
  nodes: Map<string, NodeDetails>
  /** Children lists per owner (tree, folded). */
  children: Map<string, OwnerSummary[]>
  roots: RootSummary[]
}

export function rowId(index: number): string {
  return `o${100 + index}`
}

/** A connection answering for the app above. */
export function createPage(
  status: PageStatus = { kind: 'ready', hello: hello() },
): Page {
  const connection = new FakeConnection(status)
  const values: Record<string, Preview> = {
    n1: num(1),
    n2: str('internal'),
    n3: num(2),
    n9: str('dark'),
  }
  const versions: Record<string, number> = { n1: 3, n2: 1, n3: 2, n9: 1 }
  const fresh: Record<string, boolean> = { n3: false }
  const roots: RootSummary[] = [
    {
      ...owner('r1', 'render', 1, { kind: 'root' }),
      runtime: 1,
      rootKind: 'render',
      host: '<div#app>',
    },
    {
      ...owner('r2', 'root', 0, { kind: 'root' }),
      runtime: 1,
      rootKind: 'root',
    },
  ]
  const children = new Map<string, OwnerSummary[]>([
    ['r1', [owner('o2', 'App', 2, { loc: '/repo/src/main.tsx:8:5' })]],
    [
      'o2',
      [
        owner('o3', 'Show', 1, { control: 'show' }),
        owner('o4', 'Header', 0, { loc: '/repo/src/App.tsx:30:7' }),
      ],
    ],
    ['o3', [owner('o5', 'For', ROWS, { control: 'for' })]],
    [
      'o5',
      Array.from({ length: ROWS }, (_, index) =>
        owner(rowId(index), 'Row', 0, {
          key: String(index),
          loc: '/repo/src/List.tsx:12:9',
        }),
      ),
    ],
  ])

  const nodeBases: Record<string, Omit<NodeSummary, 'value' | 'version'>> = {
    n1: {
      id: 'n1',
      kernelId: 1,
      kind: 'state',
      name: 'count',
      loc: '/repo/src/App.tsx:4:9',
      editable: true,
    },
    n2: { id: 'n2', kernelId: 2, kind: 'state', name: 'signal#2' },
    n3: {
      id: 'n3',
      kernelId: 3,
      kind: 'computed',
      name: 'doubled',
      loc: '/repo/src/App.tsx:5:9',
      live: false,
    },
    n4: {
      id: 'n4',
      kernelId: 4,
      kind: 'effect',
      tier: 'render',
      name: '<button> text',
    },
    n5: {
      id: 'n5',
      kernelId: 5,
      kind: 'effect',
      tier: 'user',
      name: 'effect logger',
      loc: '/repo/src/App.tsx:9:3',
    },
    n9: { id: 'n9', kernelId: 9, kind: 'state', name: 'theme' },
  }
  const summary = (id: string): NodeSummary => {
    const base = nodeBases[id]
    if (!base) throw new Error(`gone: ${id}`)
    const result: NodeSummary = { ...base }
    const value = values[id]
    if (value && base.kind !== 'effect') result.value = value
    const version = versions[id]
    if (version !== undefined) result.version = version
    const isFresh = fresh[id]
    if (isFresh !== undefined) result.fresh = isFresh
    return result
  }
  const textBinding: BindingSummary = {
    node: 'n4',
    kind: 'text',
    target: '<button.inc>',
    element: 'e1',
    loc: '/repo/src/App.tsx:22:7',
    reads: ['n1'],
  }
  const appDetails = (): OwnerDetails => ({
    ...owner('o2', 'App', 2, { loc: '/repo/src/main.tsx:8:5' }),
    parent: 'r1',
    boundary: false,
    pendingMounts: 0,
    definition: 'v-def',
    propsHandle: 'v-props',
    props: [
      ['title', str('Hello')],
      ['count', { t: 'getter', name: 'count' }],
      [
        'config',
        {
          t: 'object',
          class: 'Object',
          handle: 'v-config',
          entries: [
            ['mode', str('fast')],
            ['inner', { t: 'object', class: 'Point', handle: 'v-inner' }],
          ],
        },
      ],
    ],
    signals: [summary('n1'), summary('n2')],
    computations: [summary('n3'), summary('n4'), summary('n5')],
    bindings: [
      textBinding,
      {
        kind: 'event',
        name: 'click',
        target: '<button.inc>',
        element: 'e1',
        reads: [],
      },
      {
        kind: 'attribute',
        name: 'class',
        target: '<p.note>',
        element: 'e2',
        loc: '/repo/src/App.tsx:25:7',
        reads: ['n3', 'n9'],
      },
    ],
    contexts: [['theme', str('dark')]],
  })
  const plainDetails = (
    id: string,
    name: string,
    parent: string,
    extra: Partial<OwnerDetails> = {},
  ): OwnerDetails => ({
    ...owner(id, name, 0),
    parent,
    boundary: false,
    pendingMounts: 0,
    signals: [],
    computations: [],
    bindings: [],
    contexts: [],
    ...extra,
  })
  const owners = new Map<string, OwnerDetails>()
  const ownerDetails = (id: string): OwnerDetails => {
    const custom = owners.get(id)
    if (custom) return custom
    if (id === 'o2') return appDetails()
    if (id === 'r1')
      return plainDetails('r1', 'render', '', {
        kind: 'root',
        host: '<div#app>',
      })
    if (id === 'o3')
      return plainDetails('o3', 'Show', 'o2', { control: 'show' })
    if (id === 'o4') return plainDetails('o4', 'Header', 'o2')
    if (id === 'o5') return plainDetails('o5', 'For', 'o3', { control: 'for' })
    const branch = /^b(\d+)$/.exec(id)
    if (branch) return plainDetails(id, 'branch', 'o5', { kind: 'branch' })
    const row = /^o(\d+)$/.exec(id)
    const index = row ? Number(row[1]) - 100 : -1
    if (index >= 0 && index < ROWS)
      return plainDetails(id, 'Row', `b${index}`, {
        key: String(index),
        bindings: [
          {
            kind: 'text',
            target: '<td>',
            element: `row-${index}`,
            reads: [],
          },
        ],
      })
    throw new Error(`gone: ${id}`)
  }
  const nodes = new Map<string, NodeDetails>()
  const nodeDetails = (id: string): NodeDetails => {
    const custom = nodes.get(id)
    if (custom) return custom
    const result: NodeDetails = { ...summary(id), sources: [], subscribers: [] }
    if (id === 'n1') {
      result.createdIn = 'o2'
      result.subscribers = ['n3', 'n4']
    } else if (id === 'n3') {
      result.owner = 'o2'
      result.sources = ['n1']
      result.subscribers = []
    } else if (id === 'n4') {
      result.owner = 'o2'
      result.sources = ['n1']
      result.binding = textBinding
    }
    return result
  }

  connection
    .handle('tree.roots', () => roots)
    .handle('tree.children', (params) => {
      const list = children.get(String(params.owner))
      if (!list) throw new Error(`gone: ${String(params.owner)}`)
      const offset = Number(params.offset ?? 0)
      const limit = Number(params.limit ?? 200)
      return {
        total: list.length,
        children: list.slice(offset, offset + limit),
      }
    })
    .handle('owner.details', (params) => ownerDetails(String(params.owner)))
    .handle('node.details', (params) => nodeDetails(String(params.node)))
    .handle('node.graph', (params) => {
      const id = String(params.node)
      if (id !== 'n1') return { root: id, nodes: [nodeDetails(id)], edges: [] }
      return {
        root: 'n1',
        nodes: ['n1', 'n3', 'n4'].map(nodeDetails),
        edges: [
          ['n1', 'n3'],
          ['n1', 'n4'],
        ],
      }
    })
    .handle('watch', (params) => ({
      watching: Array.isArray(params.nodes) ? params.nodes.length : 0,
    }))
    .handle('highlight', () => null)
    .handle('pick.start', () => null)
    .handle('pick.stop', () => null)
    .handle('value.expand', (params) => {
      if (params.handle === 'v-inner')
        return {
          t: 'object',
          class: 'Point',
          handle: 'v-inner',
          entries: [
            ['x', num(3)],
            ['y', num(4)],
          ],
        }
      throw new Error(`gone: ${String(params.handle)}`)
    })
    .handle('value.invoke', (params) => {
      const path = params.path as string[]
      if (params.handle === 'v-props' && path[0] === 'count') return num(1)
      throw new Error('no property')
    })
    .handle('state.write', (params) => {
      const id = String(params.node)
      values[id] =
        typeof params.value === 'number'
          ? num(params.value)
          : str(JSON.stringify(params.value))
      versions[id] = (versions[id] ?? 0) + 1
      return summary(id)
    })
    .handle('node.evaluate', (params) => {
      const id = String(params.node)
      fresh[id] = true
      values[id] = num(20)
      versions[id] = (versions[id] ?? 0) + 1
      return summary(id)
    })
    .handle('element.inspect', () => null)

  return { connection, values, versions, fresh, owners, nodes, children, roots }
}

// ------------------------------------------------------------------------
// mounting and DOM helpers

const mounted: Array<() => void> = []

export function cleanup(): void {
  while (mounted.length) mounted.pop()?.()
  document.body.replaceChildren()
}

function host(): HTMLElement {
  const element = document.createElement('div')
  document.body.append(element)
  return element
}

export function mountPanel(
  connection: PanelConnection,
  theme: 'light' | 'dark' = 'light',
): HTMLElement {
  const root = host()
  mounted.push(
    render(() => <App connection={connection} theme={theme} />, root),
  )
  return root
}

export function mountSidebar(
  connection: PanelConnection,
  theme: 'light' | 'dark' = 'light',
): { root: HTMLElement; select: () => void } {
  const root = host()
  const listeners = new Set<() => void>()
  mounted.push(
    render(
      () => (
        <Sidebar
          connection={connection}
          theme={theme}
          onSelectionChange={(listener) => {
            listeners.add(listener)
            return () => listeners.delete(listener)
          }}
        />
      ),
      root,
    ),
  )
  return {
    root,
    select: () => {
      for (const listener of listeners) listener()
    },
  }
}

/** Lets pending request promises and their continuations run. */
export async function settle(): Promise<void> {
  for (let round = 0; round < 5; round++)
    await new Promise((resolve) => setTimeout(resolve, 0))
}

export function treeRows(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('[role="treeitem"]')]
}

export function treeText(root: HTMLElement): string[] {
  return treeRows(root).map((row) => (row.textContent ?? '').trim())
}

export function row(root: HTMLElement, text: string): HTMLElement {
  const found = treeRows(root).find((candidate) =>
    (candidate.textContent ?? '').includes(text),
  )
  if (!found)
    throw new Error(`No tree row with "${text}": ${treeText(root).join(' | ')}`)
  return found
}

export function button(scope: ParentNode, name: string): HTMLButtonElement {
  const found = [...scope.querySelectorAll('button')].find(
    (candidate) =>
      (candidate.textContent ?? '').trim() === name ||
      candidate.getAttribute('aria-label') === name,
  )
  if (!found) throw new Error(`No button "${name}"`)
  return found
}

export function maybeButton(
  scope: ParentNode,
  name: string,
): HTMLButtonElement | undefined {
  return [...scope.querySelectorAll('button')].find(
    (candidate) =>
      (candidate.textContent ?? '').trim() === name ||
      candidate.getAttribute('aria-label') === name,
  )
}

export function section(root: ParentNode, label: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(
    `section[aria-label="${label}"]`,
  )
  if (!found) throw new Error(`No section ${label}`)
  return found
}

export function click(element: Element): void {
  element.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true }),
  )
}

export function key(element: Element, name: string): void {
  element.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: name,
      bubbles: true,
      cancelable: true,
    }),
  )
}

export function type(element: HTMLInputElement, value: string): void {
  element.value = value
  element.dispatchEvent(new Event('input', { bubbles: true }))
}

export function hover(element: Element): void {
  element.dispatchEvent(new MouseEvent('mouseenter'))
}

export function leave(element: Element): void {
  element.dispatchEvent(new MouseEvent('mouseleave'))
}

/** Mounts the panel on the fixture app and waits for the first tree. */
export async function openPanel(
  page: Page = createPage(),
): Promise<{ page: Page; root: HTMLElement }> {
  const root = mountPanel(page.connection)
  await vi.waitFor(() => expect(treeText(root).join('|')).toContain('App'))
  return { page, root }
}

/** Selects App and waits for its details. */
export async function selectApp(root: HTMLElement): Promise<HTMLElement> {
  click(row(root, 'App'))
  await vi.waitFor(() =>
    expect(root.querySelector('.details h2')?.textContent).toBe('App'),
  )
  await settle()
  return root.querySelector<HTMLElement>('.details') as HTMLElement
}

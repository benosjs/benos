// @vitest-environment happy-dom
// The `hydration` module records (docs/architecture/devtools.md, 6.4, the
// Server panel): one record per hydration with its start and end, each
// boundary with whether it streamed, when its patch arrived and when it
// hydrated, the snapshot keys consumed, and hydration warnings.
import { hook } from './install.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resource, Suspense } from '../../async/src/index.js'
import { For, jsx, type Child } from '@benosjs/dom'
import { hydrate } from '../../dom/src/hydrate.js'
import { renderToStream, renderToString } from '../../server/src/index.js'
import { connectInProcess, type TestConnection } from '../src/testing.js'

interface NodeView {
  title: string
  badge?: string
  fields: Array<{ label: string; value: { t: string; v?: unknown } }>
  children: NodeView[]
}

const roots: Array<() => void> = []
let connection: TestConnection | undefined

/** The page is still parsing while patches arrive. */
function parsing(state: 'loading' | 'complete'): void {
  Object.defineProperty(document, 'readyState', {
    configurable: true,
    get: () => state,
  })
}

afterEach(() => {
  parsing('complete')
  while (roots.length) roots.pop()?.()
  connection?.disconnect()
  connection = undefined
  document.body.replaceChildren()
  delete (window as unknown as { __benos_s?: unknown }).__benos_s
  vi.restoreAllMocks()
})

function connect(): TestConnection {
  connection ??= connectInProcess(hook)
  return connection
}

/** The most recent hydration record, as the panel sees it. */
function latest(): NodeView {
  const { instances } = connect().request<{
    instances: Array<{ node: NodeView }>
  }>('module.snapshot', { name: 'hydration' })
  const last = instances[instances.length - 1]
  if (!last) throw new Error('no hydration record')
  return last.node
}

function field(node: NodeView, label: string): { t: string; v?: unknown } {
  const found = node.fields.find((entry) => entry.label === label)
  if (!found) throw new Error(`no field ${label}`)
  return found.value
}

function isTime(preview: { t: string; v?: unknown }): boolean {
  return preview.t === 'number' && Number(preview.v) >= 0
}

async function serve(app: () => Child): Promise<HTMLDivElement> {
  const { html } = await renderToString(app)
  const host = document.createElement('div')
  host.id = 'app'
  document.body.append(host)
  host.innerHTML = html
  return host
}

const decoder = new TextDecoder()
const codec = {
  id: 'user',
  key: (id: number) => String(id),
  serialize: (user: { name: string }) => ({ name: user.name }),
  deserialize: (raw: unknown) => raw as { name: string },
}

function userApp(
  settle?: (resolve: (user: { name: string }) => void) => void,
  id = 7,
) {
  return (): Child => {
    const user = resource(
      () => id,
      () =>
        new Promise<{ name: string }>((resolve) => {
          if (settle) settle(resolve)
          else resolve({ name: 'Ada' })
        }),
      { ssr: codec },
    )
    return jsx('main', {
      children: jsx(Suspense, {
        fallback: jsx('p', { id: 'loading', children: 'loading' }),
        children: jsx(
          () =>
            jsx('b', {
              id: 'name',
              get children() {
                return user.read()?.name
              },
            }),
          {},
        ),
      }),
    })
  }
}

/** Appends a chunk to the host and runs its inline scripts, as a parser would. */
function write(host: HTMLElement, chunk: string): void {
  const template = document.createElement('template')
  template.innerHTML = chunk
  const nodes = [...template.content.childNodes]
  host.append(...nodes)
  for (const node of nodes) {
    if (node instanceof HTMLScriptElement && node.type !== 'application/json') {
      const code = node.textContent
        .replace(/;document\.currentScript\.remove\(\)/g, '')
        .replace(
          /document\.currentScript&&document\.currentScript\.remove\(\)/g,
          '',
        )
      new Function('self', 'document', 'window', code)(window, document, window)
      node.remove()
    }
  }
}

const tick = (ms = 0): Promise<void> =>
  new Promise((done) => setTimeout(done, ms))

describe('hydration module records', () => {
  it('lists snapshot data the server sent that nothing read', async () => {
    const host = await serve(userApp())
    // The client asks for another user, so the server's user 7 goes unread.
    roots.push(hydrate(userApp(undefined, 8), host))
    await tick()
    const node = latest()
    expect(JSON.stringify(field(node, 'snapshot keys not read'))).toContain(
      'resource user:7',
    )
    expect(JSON.stringify(field(node, 'snapshot keys consumed'))).not.toContain(
      'user:7',
    )
  })

  it('lists a hydrated page with its start, end, and duration', async () => {
    const app = () => jsx('p', { children: 'hello' })
    const host = await serve(app)
    roots.push(hydrate(app, host))
    const node = latest()
    expect(node.title).toBe('Hydration of <div#app>')
    expect(node.badge).toBe('hydrated')
    expect(isTime(field(node, 'start'))).toBe(true)
    expect(isTime(field(node, 'end'))).toBe(true)
    expect(isTime(field(node, 'duration'))).toBe(true)
    expect(Number(field(node, 'end').v)).toBeGreaterThanOrEqual(
      Number(field(node, 'start').v),
    )
    expect(node.children).toEqual([])
  })

  it('lists an inline boundary and the snapshot keys consumed', async () => {
    const app = userApp()
    const host = await serve(app)
    expect(host.querySelector('script[data-benos]')).not.toBeNull()
    roots.push(hydrate(app, host))
    await tick()
    expect(host.querySelector('#name')?.textContent).toBe('Ada')
    const node = latest()
    expect(node.badge).toBe('hydrated')
    expect(JSON.stringify(field(node, 'snapshot keys consumed'))).toContain(
      'resource user:7',
    )
    expect(field(node, 'snapshot keys not read')).toMatchObject({ size: 0 })
    expect(node.children).toHaveLength(1)
    const boundary = node.children[0] as NodeView
    expect(boundary.title).toBe('inline 1')
    expect(boundary.badge).toBe('inline, hydrated')
    expect(field(boundary, 'streamed')).toEqual({ t: 'boolean', v: false })
    expect(field(boundary, 'patch arrived at').t).toBe('undefined')
    expect(isTime(field(boundary, 'hydrated at'))).toBe(true)
  })

  it('shows a streamed boundary waiting, then its patch arriving and hydrating', async () => {
    let settle!: (user: { name: string }) => void
    const server = userApp((resolve) => (settle = resolve))
    const result = await renderToStream(server)
    const reader = result.stream.getReader()
    const chunks: string[] = []
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      chunks.push(decoder.decode(value))
      if (chunks.length === 1) settle({ name: 'Ada' })
    }
    await result.done
    expect(chunks).toHaveLength(3)
    const host = document.createElement('div')
    host.id = 'app'
    document.body.append(host)
    write(host, chunks[0] as string)
    parsing('loading')
    roots.push(
      hydrate(
        userApp(() => undefined),
        host,
      ),
    )
    await tick()
    let node = latest()
    expect(node.badge).toBe('hydrated')
    expect(node.children).toHaveLength(1)
    let boundary = node.children[0] as NodeView
    expect(boundary.badge).toBe('streamed, waiting')
    expect(field(boundary, 'streamed')).toEqual({ t: 'boolean', v: true })
    expect(field(boundary, 'patch arrived at').t).toBe('undefined')
    expect(field(boundary, 'hydrated at').t).toBe('undefined')

    write(host, chunks[1] as string)
    await tick()
    expect(host.querySelector('#name')?.textContent).toBe('Ada')
    node = latest()
    boundary = node.children[0] as NodeView
    expect(boundary.badge).toBe('streamed, hydrated')
    const arrived = field(boundary, 'patch arrived at')
    const hydrated = field(boundary, 'hydrated at')
    expect(isTime(arrived)).toBe(true)
    expect(isTime(hydrated)).toBe(true)
    expect(Number(hydrated.v)).toBeGreaterThanOrEqual(Number(arrived.v))
    expect(Number(arrived.v)).toBeGreaterThanOrEqual(
      Number(field(node, 'end').v),
    )
    expect(JSON.stringify(field(node, 'snapshot keys consumed'))).toContain(
      'resource user:7',
    )
    write(host, chunks[2] as string)
  })

  it('records a mismatch warning', async () => {
    const app = () =>
      jsx('ul', {
        children: jsx(For, {
          each: ['a', 'b', 'c'],
          children: (item: () => string) => jsx('li', { children: item() }),
        }),
      })
    const host = await serve(app)
    const bogus = document.createElement('div')
    bogus.textContent = 'b'
    host.querySelectorAll('li')[1]?.replaceWith(bogus)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    roots.push(hydrate(app, host))
    const warnings = JSON.stringify(field(latest(), 'warnings'))
    expect(warnings).toContain(
      'Mismatch at ul: expected element <li>, found element <div>',
    )
  })

  it('tells a watching panel that the records changed', async () => {
    const app = () => jsx('p', { children: 'hello' })
    const host = await serve(app)
    const panel = connect()
    panel.request('module.watch', { names: ['hydration'] })
    panel.drain()
    panel.events.length = 0
    roots.push(hydrate(app, host))
    panel.drain()
    expect(panel.events).toContainEqual(
      expect.objectContaining({
        name: 'module.changed',
        data: { names: ['hydration'] },
      }),
    )
  })
})

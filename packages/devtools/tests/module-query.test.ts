// @vitest-environment happy-dom
import { hook } from './install.js'
import { must } from './support.js'
import { afterEach, describe, expect, it } from 'vitest'
import { createRoot } from '@benosjs/core'
import {
  createQueryCache,
  mutation,
  query,
  QueryCacheProvider,
  type QueryCache,
} from '../../query/src/index.js'
import { connectInProcess, type TestConnection } from '../src/testing.js'
import type {
  ModuleNodeView,
  ModuleSnapshot,
  NodeSummary,
  Preview,
} from '../src/protocol.js'

let connection: TestConnection | undefined
const cleanups: Array<() => void> = []

afterEach(() => {
  connection?.disconnect()
  connection = undefined
  while (cleanups.length) cleanups.pop()?.()
})

function connect(): TestConnection {
  connection = connectInProcess(hook)
  return connection
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve()
}

function newCache(): QueryCache {
  const cache = createQueryCache()
  cleanups.push(() => cache.dispose())
  return cache
}

/** Runs `create` under a root that provides `cache`, disposed after the test. */
function scoped<T>(cache: QueryCache, create: () => T): T {
  return createRoot((dispose) => {
    cleanups.push(dispose)
    return QueryCacheProvider({ cache, children: create }) as unknown as T
  })
}

/** The cache's node in a fresh `query` snapshot. */
function cacheNode(cache: QueryCache): ModuleNodeView {
  const c = must(connection)
  const id = c.agent.id(cache, 'm')
  const snapshot = c.request<ModuleSnapshot>('module.snapshot', {
    name: 'query',
  })
  return must(snapshot.instances.find((instance) => instance.id === id)).node
}

function entryNode(cache: QueryCache, title: string): ModuleNodeView {
  for (const group of cacheNode(cache).children)
    for (const entry of group.children)
      if (entry.title === title && entry.key) return entry
  throw new Error(`No entry ${title}`)
}

function mutationNodes(cache: QueryCache): ModuleNodeView[] {
  return must(
    cacheNode(cache).children.find((child) => child.title === 'Mutations'),
  ).children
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

/** The current value of a field that links to a reactive node. */
function linked(node: ModuleNodeView, label: string): Preview | undefined {
  const preview = field(node, label)
  if (preview.t !== 'function' || !preview.node)
    throw new Error(`${label} is not a reactive link`)
  return must(connection).request<NodeSummary>('node.details', {
    node: preview.node,
  }).value
}

describe('query module adapter', () => {
  it('lists the query module with each reported cache', () => {
    connect()
    const before =
      must(connection)
        .request<Array<{ name: string; instances: number }>>('module.list')
        .find((module) => module.name === 'query')?.instances ?? 0
    const cache = newCache()
    const list =
      must(connection).request<Array<{ name: string; instances: number }>>(
        'module.list',
      )
    expect(must(list.find((module) => module.name === 'query')).instances).toBe(
      before + 1,
    )
    const node = cacheNode(cache)
    expect(node.title).toBe('Query cache')
    expect(node.children.map((child) => child.title)).toEqual(['Mutations'])
  })

  it('shows an entry pending and in flight, then successful with data', async () => {
    connect()
    const cache = newCache()
    const pending = deferred<{ name: string }>()
    let fetches = 0
    const projects = query<string, { name: string }>({
      fetch: () => {
        fetches++
        return pending.promise
      },
      staleTime: Infinity,
    })
    const observer = scoped(cache, () => projects(() => 'p1'))
    expect(fetches).toBe(1)

    let entry = entryNode(cache, '"p1"')
    expect(entry.badge).toBe('pending fetching')
    expect(field(entry, 'status')).toEqual({ t: 'string', v: 'pending' })
    expect(field(entry, 'in flight')).toEqual({ t: 'boolean', v: true })
    expect(linked(entry, 'fetching')).toEqual({ t: 'boolean', v: true })
    expect(field(entry, 'observers')).toEqual({ t: 'number', v: '1' })
    expect(field(entry, 'gc timer pending')).toEqual({ t: 'boolean', v: false })
    expect(entry.actions?.map((action) => action.id)).toEqual([
      'refetch',
      'invalidate',
    ])

    pending.resolve({ name: 'One' })
    await flush()
    expect(observer.value()).toEqual({ name: 'One' })
    entry = entryNode(cache, '"p1"')
    expect(entry.badge).toBe('success')
    expect(field(entry, 'in flight')).toEqual({ t: 'boolean', v: false })
    expect(linked(entry, 'fetching')).toEqual({ t: 'boolean', v: false })
    expect(linked(entry, 'data')).toMatchObject({
      t: 'object',
      entries: [['name', { t: 'string', v: 'One' }]],
    })
    expect(field(entry, 'age')).toMatchObject({ t: 'number' })
    const group = must(cacheNode(cache).children[0])
    expect(group.title).toMatch(/^query \d+$/)
    expect(field(group, 'entries')).toEqual({ t: 'number', v: '1' })
    expect(fetches).toBe(1)
  })

  it('marks an unobserved entry stale after invalidate, with its gc timer', async () => {
    connect()
    const cache = newCache()
    let fetches = 0
    const list = query({
      fetch: () => {
        fetches++
        return Promise.resolve(['a'])
      },
      staleTime: Infinity,
    })
    list.prefetch(cache)
    await flush()
    let entry = entryNode(cache, 'undefined')
    expect(entry.badge).toBe('success')
    expect(field(entry, 'observers')).toEqual({ t: 'number', v: '0' })
    expect(field(entry, 'gc timer pending')).toEqual({ t: 'boolean', v: true })

    await cache.invalidate(list)
    entry = entryNode(cache, 'undefined')
    expect(entry.badge).toBe('success stale')
    expect(field(entry, 'stale')).toEqual({ t: 'boolean', v: true })
    // An entry nobody observes is only marked; it refetches when next used.
    expect(fetches).toBe(1)
  })

  it('shows an error entry with its failure count', async () => {
    connect()
    const cache = newCache()
    const failing = query<number, never>({
      fetch: () =>
        Promise.reject(Object.assign(new Error('missing'), { status: 404 })),
    })
    failing.prefetch(7, cache)
    await flush()
    const entry = entryNode(cache, '7')
    expect(entry.badge).toBe('error')
    expect(field(entry, 'status')).toEqual({ t: 'string', v: 'error' })
    expect(linked(entry, 'failure count')).toEqual({ t: 'number', v: '1' })
    expect(linked(entry, 'error')).toMatchObject({
      t: 'object',
      summary: 'Error: missing',
    })
  })

  it('shows optimistic layers and the mutation state', async () => {
    connect()
    const cache = newCache()
    const name = query({
      fetch: () => Promise.resolve('server'),
      staleTime: Infinity,
    })
    name.prefetch(cache)
    await flush()
    const saved = deferred<string>()
    const rename = mutation<string, string>({
      run: () => saved.promise,
      optimistic: (next) => [name.key().set(next)],
      awaitRefetch: false,
    })
    const handle = scoped(cache, () => rename())
    let [node] = mutationNodes(cache)
    expect(must(node).badge).toBe('idle')

    const done = handle.run('local')
    await flush()
    let entry = entryNode(cache, 'undefined')
    expect(field(entry, 'optimistic layers')).toEqual({ t: 'number', v: '1' })
    expect(linked(entry, 'data')).toEqual({ t: 'string', v: 'local' })
    ;[node] = mutationNodes(cache)
    expect(must(node).badge).toBe('pending')
    expect(linked(must(node), 'running')).toEqual({ t: 'number', v: '1' })

    saved.resolve('local')
    await done
    entry = entryNode(cache, 'undefined')
    expect(field(entry, 'optimistic layers')).toEqual({ t: 'number', v: '0' })
    ;[node] = mutationNodes(cache)
    expect(must(node).badge).toBe('succeeded')
    expect(linked(must(node), 'state')).toMatchObject({
      t: 'object',
      entries: [
        ['status', { t: 'string', v: 'succeeded' }],
        ['value', { t: 'string', v: 'local' }],
      ],
    })
  })

  it('refetches an entry on the explicit action; snapshots fetch nothing', async () => {
    const c = connect()
    const cache = newCache()
    let fetches = 0
    const items = query({
      fetch: (id: string) => {
        fetches++
        return Promise.resolve(`${id}:${fetches}`)
      },
      staleTime: Infinity,
    })
    items.prefetch('x', cache)
    await flush()
    expect(fetches).toBe(1)
    for (let i = 0; i < 3; i++) cacheNode(cache)
    expect(fetches).toBe(1)

    const entry = entryNode(cache, '"x"')
    c.request('module.action', {
      name: 'query',
      instance: c.agent.id(cache, 'm'),
      key: must(entry.key),
      action: 'refetch',
    })
    expect(fetches).toBe(2)
    await flush()
    expect(items.peek('x', cache)).toBe('x:2')

    c.request('module.action', {
      name: 'query',
      instance: c.agent.id(cache, 'm'),
      key: must(entry.key),
      action: 'invalidate',
    })
    expect(entryNode(cache, '"x"').badge).toBe('success stale')
    expect(() =>
      c.request('module.action', {
        name: 'query',
        instance: c.agent.id(cache, 'm'),
        key: 'nothing',
        action: 'refetch',
      }),
    ).toThrow(/No query entry/)
    expect(fetches).toBe(2)
  })
})

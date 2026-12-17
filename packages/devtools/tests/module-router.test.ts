// @vitest-environment happy-dom
import { hook } from './install.js'
import { must } from './support.js'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createRouter,
  memoryHistory,
  mountRoute,
  route,
} from '../../router/src/index.js'
import type { NavigationBlocker, Router } from '../../router/src/index.js'
import { connectInProcess, type TestConnection } from '../src/testing.js'
import type {
  ModuleNodeView,
  ModuleSnapshot,
  Preview,
} from '../src/protocol.js'

let connection: TestConnection | undefined
const releases: Array<() => void> = []

afterEach(() => {
  connection?.disconnect()
  connection = undefined
  while (releases.length) releases.pop()?.()
})

function connect(): TestConnection {
  connection = connectInProcess(hook)
  return connection
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i++) await Promise.resolve()
}

/** A router with a layout, a user page whose loader counts its calls, and a home page. */
function setup(initial = '/') {
  let loads = 0
  let gate: Promise<unknown> | null = null
  const app = route('/')
  const home = route('', { parent: app })
  const user = route('users/:id', {
    parent: app,
    loader: async ({ params }) => {
      loads++
      if (gate) await gate
      return { name: `user ${params.id}` }
    },
  })
  const router = createRouter({
    history: memoryHistory({ initialEntries: [initial] }),
    routes: [
      mountRoute(app, {
        component: () => null,
        children: [
          mountRoute(home, { index: true, component: () => null }),
          mountRoute(user, { component: () => null }),
        ],
      }),
    ],
  })
  releases.push(router.mount())
  return {
    router,
    user,
    loads: () => loads,
    hold(promise: Promise<unknown> | null) {
      gate = promise
    },
  }
}

/** The snapshot node of the most recently created router. */
function snapshot(): ModuleNodeView {
  const result = must(connection).request<ModuleSnapshot>('module.snapshot', {
    name: 'router',
  })
  return must(result.instances.at(-1)).node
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

function child(node: ModuleNodeView, title: string): ModuleNodeView {
  return must(node.children.find((c) => c.title === title))
}

function isLink(preview: Preview): boolean {
  return preview.t === 'function' && Boolean(preview.node)
}

function block(router: Router, blocker: NavigationBlocker): () => void {
  // `block` is the router's internal registration behind blockNavigation().
  return (router as Router & { block(b: NavigationBlocker): () => void }).block(
    blocker,
  )
}

describe('router module panel', () => {
  it('lists routers in module.list', () => {
    setup()
    const list =
      connect().request<Array<{ name: string; instances: number }>>(
        'module.list',
      )
    const routers = must(list.find((entry) => entry.name === 'router'))
    expect(routers.instances).toBeGreaterThan(0)
  })

  it('shows the committed match chain with patterns and params', async () => {
    const { router, user } = setup()
    await settle()
    await router.navigate({ to: user, params: { id: '7' } })
    connect()
    const node = snapshot()
    expect(node.title).toBe('Router')
    expect(node.badge).toBe('idle')
    expect(field(node, 'path')).toEqual({ t: 'string', v: '/users/7' })
    // Reactive values are links to their reactive nodes.
    expect(isLink(field(node, 'location'))).toBe(true)
    expect(isLink(field(node, 'navigation'))).toBe(true)
    expect(isLink(field(node, 'matches'))).toBe(true)
    const titles = node.children.map((c) => c.title)
    expect(titles).toEqual(['/', '/users/:id', 'Blockers', 'History'])
    const match = child(node, '/users/:id')
    expect(isLink(field(match, 'params'))).toBe(true)
    expect(isLink(field(match, 'data'))).toBe(true)
    expect(field(match, 'loader')).toEqual({ t: 'string', v: 'ready' })
    expect(field(child(node, '/'), 'loader')).toEqual({
      t: 'string',
      v: 'none',
    })
    const history = child(node, 'History')
    expect(field(history, 'position')).toEqual({ t: 'number', v: '1' })
  })

  it('names the router’s own signals in recorded triggers', async () => {
    const { router, user } = setup()
    await settle()
    const live = connect()
    live.request('record.start')
    await router.navigate({ to: user, params: { id: '9' } })
    await settle()
    const { flushes } = live.request<{
      flushes: Array<{ id: number; trigger: { text: string } }>
    }>('record.flushes')
    const triggers = flushes.map((flush) => flush.trigger.text)
    expect(triggers.some((text) => text.startsWith('router.'))).toBe(true)
    expect(triggers[0]).toBe('router.navigationState written')
    // The layout's match is kept, so committing rewrites its params and
    // search signals; they are named by their route's path.
    const { writes } = live.request<{
      writes: Array<{ node: { name: string } }>
    }>('record.flush', { flush: must(flushes.at(-1)).id })
    const written = writes.map((write) => write.node.name)
    expect(written).toContain('router.params /')
    expect(written).toContain('router.location')
  })

  it('shows a loading navigation while a loader is pending, then idle', async () => {
    const { router, user, hold } = setup()
    await settle()
    const gate = deferred<undefined>()
    hold(gate.promise)
    const done = router.navigate({ to: user, params: { id: '3' } })
    await settle()
    connect()
    let node = snapshot()
    expect(node.badge).toBe('loading')
    expect(field(node, 'destination')).toEqual({
      t: 'string',
      v: '/users/3',
    })
    expect(field(node, 'reason')).toEqual({
      t: 'string',
      v: 'programmatic',
    })
    const pending = child(node, 'Pending')
    expect(pending.children.map((c) => c.title)).toEqual(['/', '/users/:id'])
    expect(field(must(pending.children[1]), 'loader')).toEqual({
      t: 'string',
      v: 'loading',
    })
    gate.resolve(undefined)
    await done
    node = snapshot()
    expect(node.badge).toBe('idle')
    expect(node.children.some((c) => c.title === 'Pending')).toBe(false)
    expect(field(node, 'path')).toEqual({ t: 'string', v: '/users/3' })
  })

  it('shows registered blockers and a blocked navigation', async () => {
    const { router, user } = setup()
    await settle()
    const answer = deferred<boolean>()
    let asked = 0
    const release = block(router, {
      when: () => true,
      confirm: () => {
        asked++
        return answer.promise
      },
    })
    connect()
    let blockers = child(snapshot(), 'Blockers')
    expect(blockers.badge).toBe('1')
    expect(blockers.children.map((c) => c.title)).toEqual(['Blocker 1'])
    const done = router.navigate({ to: user, params: { id: '1' } })
    await settle()
    const node = snapshot()
    expect(node.badge).toBe('blocked')
    expect(field(node, 'destination')).toEqual({
      t: 'string',
      v: '/users/1',
    })
    // Describing it did not ask the blocker again.
    expect(asked).toBe(1)
    answer.resolve(false)
    expect(await done).toEqual({ status: 'blocked' })
    expect(snapshot().badge).toBe('idle')
    release()
    blockers = child(snapshot(), 'Blockers')
    expect(blockers.badge).toBe('0')
  })

  it('invokes no loader and starts no navigation when describing', async () => {
    const { router, loads } = setup('/users/5')
    await settle()
    expect(loads()).toBe(1)
    connect()
    const location = router.location()
    const navigation = router.navigation()
    snapshot()
    snapshot()
    await settle()
    expect(loads()).toBe(1)
    expect(router.location()).toBe(location)
    expect(router.navigation()).toBe(navigation)
  })
})

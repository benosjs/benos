import { hook } from './install.js'
import { must } from './support.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  batch,
  computed,
  createRoot,
  effect,
  onCleanup,
  signal,
} from '../../core/src/index.js'
import {
  inspectInternalComputed,
  inspectInternalOwnerCreations,
  inspectInternalQueues,
  inspectInternalSignal,
  internalState,
} from '../../core/src/runtime.js'
import type { CoreSink, KernelNode, KernelOwner } from '../src/hook.js'
import { connectInProcess, type TestConnection } from '../src/testing.js'
import type {
  NodeDetails,
  NodeSummary,
  OwnerDetails,
  RootSummary,
} from '../src/protocol.js'

const runtime = must(hook.runtimes[0])
const core = runtime.core
const disposers: Array<() => void> = []
let connection: TestConnection | undefined

function root<T>(fn: () => T): T {
  return createRoot((dispose) => {
    disposers.push(dispose)
    return fn()
  })
}

function nodeOf(read: () => unknown): KernelNode {
  const node = core.nodeOf(read)
  if (!node) throw new Error('not a Benos accessor')
  return node
}

type Recorded =
  | ['write', number]
  | ['run' | 'ran', number]
  | ['mount' | 'dispose', KernelOwner]
  | ['flush', boolean]
  | ['error', unknown, KernelOwner | null]

function record(): { events: Recorded[]; stop: () => void } {
  const events: Recorded[] = []
  const sink: CoreSink = {
    write: (node) => events.push(['write', core.describe(node).id]),
    run: (node) => events.push(['run', core.describe(node).id]),
    ran: (node) => events.push(['ran', core.describe(node).id]),
    mount: (owner) => events.push(['mount', owner]),
    flush: (start) => events.push(['flush', start]),
    dispose: (owner) => events.push(['dispose', owner]),
    error: (error, owner) => events.push(['error', error, owner]),
  }
  const stop = hook.connect({ core: () => sink, dom: { dispatch() {} } })
  return { events, stop }
}

afterEach(() => {
  connection?.disconnect()
  connection = undefined
  while (disposers.length) disposers.pop()?.()
  vi.restoreAllMocks()
})

describe('registration', () => {
  it('registers one core runtime with the version-1 adapter', () => {
    expect(hook.runtimes).toHaveLength(1)
    expect(core.protocol).toBe(1)
    expect(typeof core.benos).toBe('string')
    expect(runtime.reporter.sink).toBeNull()
  })
})

describe('installed-level reports', () => {
  it('reports roots and forgets them once disposed', () => {
    let owner: KernelOwner | null = null
    const dispose = createRoot((disposeRoot) => {
      owner = core.currentOwner()
      return disposeRoot
    })
    const roots = () => [...runtime.roots].map((ref) => ref.deref())
    expect(roots()).toContain(owner)
    expect(hook.records.rootKind.get(must(owner))).toBe('root')
    const connection = connectInProcess()
    const ids = () =>
      connection.request<RootSummary[]>('tree.roots').map((root) => root.id)
    expect(ids()).toContain(connection.agent.id(must(owner), 'o'))
    dispose()
    expect(ids()).not.toContain(connection.agent.id(must(owner), 'o'))
    connection.disconnect()
  })

  it('reports the synthetic root of an ownerless computed', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const value = computed(() => 1)
    const owner = must(core.describe(nodeOf(value)).owner)
    expect(hook.records.rootKind.get(owner)).toBe('synthetic')
  })

  it('records each signal with the owner that created it', () => {
    let owner: KernelOwner | null = null
    const count = root(() => {
      owner = core.currentOwner()
      return signal(0, { name: 'count' })
    })
    const node = nodeOf(count)
    expect(hook.records.states.get(must(owner))).toEqual([node])
    const connection = connectInProcess()
    const details = connection.request<NodeDetails>('node.details', {
      node: connection.agent.id(node, 'n'),
    })
    expect(details.createdIn).toBe(connection.agent.id(must(owner), 'o'))
    connection.disconnect()
    expect(core.describe(node).id).toBe(inspectInternalSignal(count).id)
    expect(core.describe(node).name).toBe('count')
  })

  it('records ownerless signals weakly and renderer state not at all', () => {
    const before = hook.records.ownerlessStates.size
    const free = signal(1)
    expect(hook.records.ownerlessStates.size).toBe(before + 1)
    expect(
      [...hook.records.ownerlessStates].some(
        (ref) => ref.deref() === nodeOf(free),
      ),
    ).toBe(true)
    root(() => internalState(0))
    expect(hook.records.ownerlessStates.size).toBe(before + 1)
  })
})

describe('connected-level events', () => {
  it('reports a write with the written node, before its effects run', () => {
    const count = signal(0)
    let runs = 0
    root(() =>
      effect(() => {
        count()
        runs++
      }),
    )
    const { events, stop } = record()
    count.set(1)
    stop()
    const id = inspectInternalSignal(count).id
    const write = events.findIndex(
      (event) => event[0] === 'write' && event[1] === id,
    )
    const run = events.findIndex((event) => event[0] === 'run')
    expect(write).toBeGreaterThanOrEqual(0)
    expect(run).toBeGreaterThan(write)
    expect(runs).toBe(2)
  })

  it('brackets every effect run and computed evaluation, nested in order', () => {
    const count = signal(1)
    const double = computed(() => count() * 2)
    root(() =>
      effect(() => {
        double()
      }),
    )
    const { events, stop } = record()
    count.set(2)
    stop()
    const doubleId = core.describe(nodeOf(double)).id
    const activity = events.filter(
      (event) => event[0] === 'run' || event[0] === 'ran',
    )
    // The effect checks its computed source before it runs, so the
    // computed's evaluation completes first, then the effect runs.
    expect(activity.map((event) => event[0])).toEqual([
      'run',
      'ran',
      'run',
      'ran',
    ])
    expect(activity[0]?.[1]).toBe(doubleId)
    expect(activity[1]?.[1]).toBe(doubleId)
  })

  it('reports flush start and end around one batch', () => {
    const a = signal(0)
    const b = signal(0)
    root(() =>
      effect(() => {
        a()
        b()
      }),
    )
    const { events, stop } = record()
    batch(() => {
      a.set(1)
      b.set(1)
    })
    stop()
    const flushes = events.filter((event) => event[0] === 'flush')
    expect(flushes).toEqual([
      ['flush', true],
      ['flush', false],
    ])
    expect(events.filter((event) => event[0] === 'run')).toHaveLength(1)
  })

  it('reports every disposed owner, children before parents', () => {
    let rootOwner: KernelOwner | null = null
    const created = inspectInternalOwnerCreations()
    const dispose = createRoot((disposeRoot) => {
      rootOwner = core.currentOwner()
      effect(() => {
        onCleanup(() => undefined)
      })
      return disposeRoot
    })
    const owners = inspectInternalOwnerCreations() - created
    const { events, stop } = record()
    dispose()
    stop()
    const disposed = events.filter((event) => event[0] === 'dispose')
    expect(disposed).toHaveLength(owners)
    expect(disposed.at(-1)?.[1]).toBe(rootOwner)
  })

  it('reports an error with the owner it is routed from', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const fail = signal(false)
    let effectOwner: KernelOwner | null = null
    root(() => {
      effectOwner = core.currentOwner()
      effect(() => {
        if (fail()) throw new Error('boom')
      })
    })
    const { events, stop } = record()
    fail.set(true)
    stop()
    const error = events.find((event) => event[0] === 'error')
    expect((error?.[1] as Error).message).toBe('boom')
    expect(error?.[2]).toBe(effectOwner)
  })

  it('stops reporting activity once disconnected', () => {
    const count = signal(0)
    const { events, stop } = record()
    stop()
    count.set(1)
    expect(events).toEqual([])
    expect(runtime.reporter.sink).toBeNull()
  })
})

describe('the adapter agrees with the kernel inspection', () => {
  it('matches sources, subscribers, versions, and liveness', () => {
    const a = signal(1)
    const b = signal(2)
    const sum = computed(() => a() + b())
    const unobserved = computed(() => a() * 10)
    root(() =>
      effect(() => {
        sum()
      }),
    )
    unobserved()
    for (const read of [sum, unobserved]) {
      const node = nodeOf(read)
      const inspected = inspectInternalComputed(read)
      expect(
        core.sources(node).map((source) => core.describe(source).id),
      ).toEqual(inspected.sourceIds)
      expect(core.describe(node).subscribers).toBe(inspected.subscribers)
      expect(core.describe(node).live).toBe(inspected.live)
    }
    for (const read of [a, b]) {
      const node = nodeOf(read)
      const inspected = inspectInternalSignal(read)
      expect(core.describe(node).version).toBe(inspected.version)
      expect(core.sinks(node)).toHaveLength(inspected.subscribers)
      expect(new Set(core.sinks(node))).toEqual(new Set(inspected.edges))
    }
  })

  it('lists the sources whose versions changed since a computation last ran', () => {
    const a = signal(1)
    const b = signal(1)
    const sum = computed(() => a() + b())
    root(() =>
      effect(() => {
        sum()
      }),
    )
    const changed: number[][] = []
    const stop = hook.connect({
      core: () => ({
        write() {},
        run: (node) =>
          changed.push(
            core.changedSources(node).map((source) => core.describe(source).id),
          ),
        ran() {},
        mount() {},
        flush() {},
        dispose() {},
        error() {},
      }),
      dom: { dispatch() {} },
    })
    a.set(2)
    stop()
    // The computed re-evaluates because of `a` only; the effect because of
    // the computed.
    expect(changed).toEqual([
      [inspectInternalSignal(a).id],
      [core.describe(nodeOf(sum)).id],
    ])
  })
})

describe('the agent', () => {
  it('answers hello with the runtimes', () => {
    connection = connectInProcess()
    const hello = connection.request<{ protocol: number; runtimes: unknown[] }>(
      'hello',
    )
    expect(hello.protocol).toBe(1)
    expect(hello.runtimes).toEqual([
      { id: 1, benos: core.benos, protocol: 1, dom: true },
    ])
  })

  it('details an owner: its signals, computations, and context', () => {
    let owner: KernelOwner | null = null
    root(() => {
      owner = core.currentOwner()
      const count = signal(3, { name: 'count' })
      const double = computed(() => count() * 2)
      effect(() => {
        double()
      })
    })
    connection = connectInProcess()
    const details = connection.request<OwnerDetails>('owner.details', {
      owner: connection.agent.id(must(owner), 'o'),
    })
    expect(details.kind).toBe('root')
    expect(details.signals.map((node) => [node.name, node.value])).toEqual([
      ['count', { t: 'number', v: '3' }],
    ])
    expect(details.computations.map((node) => node.kind)).toEqual([
      'computed',
      'effect',
    ])
    expect(details.computations[0]?.value).toEqual({ t: 'number', v: '6' })
  })

  it('pages an owner’s children and folds internal owners', () => {
    let owner: KernelOwner | null = null
    root(() => {
      owner = core.currentOwner()
      for (let index = 0; index < 5; index++)
        effect(() => {
          onCleanup(() => undefined)
        })
    })
    connection = connectInProcess()
    const id = connection.agent.id(must(owner), 'o')
    const folded = connection.request<{ total: number }>('tree.children', {
      owner: id,
    })
    expect(folded.total).toBe(0)
    const page = connection.request<{ total: number; children: unknown[] }>(
      'tree.children',
      { owner: id, fold: false, offset: 1, limit: 2 },
    )
    expect(page.total).toBe(5)
    expect(page.children).toHaveLength(2)
  })

  it('details a node and draws its neighborhood', () => {
    const a = signal(1, { name: 'a' })
    const double = computed(() => a() * 2)
    root(() =>
      effect(() => {
        double()
      }),
    )
    connection = connectInProcess()
    const id = connection.agent.id(nodeOf(double), 'n')
    const details = connection.request<NodeDetails>('node.details', {
      node: id,
    })
    expect(details.kind).toBe('computed')
    expect(details.live).toBe(true)
    expect(details.sources).toEqual([connection.agent.id(nodeOf(a), 'n')])
    expect(details.subscribers).toHaveLength(1)
    const graph = connection.request<{
      nodes: NodeSummary[]
      edges: string[][]
    }>('node.graph', { node: id, depth: 1 })
    expect(graph.nodes.map((node) => node.kind).sort()).toEqual([
      'computed',
      'effect',
      'state',
    ])
    expect(graph.edges).toHaveLength(2)
  })

  it('shows a computed that may be stale without evaluating it', () => {
    const a = signal(1)
    let evaluations = 0
    const double = computed(() => {
      evaluations++
      return a() * 2
    })
    double()
    a.set(2)
    connection = connectInProcess()
    const id = connection.agent.id(nodeOf(double), 'n')
    const before = connection.request<NodeDetails>('node.details', { node: id })
    expect(before.fresh).toBe(false)
    expect(before.value).toEqual({ t: 'number', v: '2' })
    expect(evaluations).toBe(1)
    const after = connection.request<NodeSummary>('node.evaluate', { node: id })
    expect(after.value).toEqual({ t: 'number', v: '4' })
    expect(after.fresh).toBe(true)
    expect(evaluations).toBe(2)
  })

  it('writes a signal only through the explicit action', () => {
    const count = root(() => signal(1))
    const seen: number[] = []
    root(() => effect(() => void seen.push(count())))
    connection = connectInProcess()
    const summary = connection.request<NodeSummary>('state.write', {
      node: connection.agent.id(nodeOf(count), 'n'),
      value: 5,
    })
    expect(summary.value).toEqual({ t: 'number', v: '5' })
    expect(count()).toBe(5)
    expect(seen).toEqual([1, 5])
  })

  it('refuses to write renderer-internal state and computeds', () => {
    connection = connectInProcess()
    const double = computed(() => 2)
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(() =>
      must(connection).request('state.write', {
        node: must(connection).agent.id(nodeOf(double), 'n'),
        value: 1,
      }),
    ).toThrow('Only signals can be written')
  })

  it('reports values of watched nodes once per batch', () => {
    const count = signal(0)
    connection = connectInProcess()
    const id = connection.agent.id(nodeOf(count), 'n')
    connection.request('watch', { nodes: [id] })
    count.set(1)
    count.set(2)
    connection.drain()
    const values = connection.events.filter((event) => event.name === 'values')
    expect(values).toHaveLength(1)
    expect((values[0]?.data as Record<string, NodeSummary>)[id]?.value).toEqual(
      { t: 'number', v: '2' },
    )
    expect(
      connection.events.filter((event) => event.name === 'tree.stale'),
    ).toHaveLength(1)
  })

  it('answers unknown methods and collected ids with errors', () => {
    connection = connectInProcess()
    expect(() => must(connection).request('nope')).toThrow(
      'Unknown method nope',
    )
    expect(() =>
      must(connection).request('owner.details', { owner: 'o999999' }),
    ).toThrow('gone: o999999')
  })

  it('changes no version, edge, queue, or owner count by looking', () => {
    const a = signal(1)
    const b = signal(2)
    const sum = computed(() => a() + b())
    const lazy = computed(() => a() * 3)
    let evaluations = 0
    const watched = computed(() => {
      evaluations++
      return b() + 1
    })
    watched()
    b.set(5)
    root(() => {
      effect(() => {
        sum()
      })
      signal('x')
    })
    const before = {
      a: inspectInternalSignal(a),
      b: inspectInternalSignal(b),
      sum: inspectInternalComputed(sum),
      lazy: inspectInternalComputed(lazy),
      queues: inspectInternalQueues(),
      owners: inspectInternalOwnerCreations(),
    }
    const aEdges = new Set(before.a.edges)
    connection = connectInProcess()
    connection.agent.snapshot(false)
    for (const read of [a, b, sum, lazy, watched]) {
      const id = connection.agent.id(nodeOf(read), 'n')
      connection.request('node.details', { node: id })
      connection.request('node.graph', { node: id, depth: 3 })
    }
    for (const root of connection.request<RootSummary[]>('tree.roots'))
      connection.request('owner.details', { owner: root.id })
    expect(inspectInternalSignal(a).version).toBe(before.a.version)
    expect(inspectInternalSignal(a).subscribers).toBe(before.a.subscribers)
    expect(new Set(inspectInternalSignal(a).edges)).toEqual(aEdges)
    expect(inspectInternalSignal(b).subscribers).toBe(before.b.subscribers)
    expect(inspectInternalComputed(sum)).toEqual(before.sum)
    expect(inspectInternalComputed(lazy)).toEqual(before.lazy)
    expect(inspectInternalQueues()).toEqual(before.queues)
    expect(inspectInternalOwnerCreations()).toBe(before.owners)
    expect(evaluations).toBe(1)
  })
})

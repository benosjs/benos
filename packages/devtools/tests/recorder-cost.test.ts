// @vitest-environment happy-dom
import { hook } from './install.js'
import { must } from './support.js'
import { afterEach, describe, expect, it } from 'vitest'
import { batch, computed, createRoot, effect, signal } from '@benosjs/core'
import { connectInProcess, type TestConnection } from '../src/testing.js'
import type { CoreAdapter } from '../src/hook.js'
import type {
  FlushDetails,
  FlushSummary,
  Recording,
  RecordingReport,
} from '../src/recording.js'

// The recorder's cheaper bookkeeping (DX-15b-1): node ids from kernel ids,
// table entries added after the flush, and the core adapter's allocation-free
// reads, with a fallback for runtimes that do not have them.

let connection: TestConnection | undefined
const cleanups: Array<() => void> = []

afterEach(() => {
  connection?.disconnect()
  connection = undefined
  while (cleanups.length) cleanups.pop()?.()
})

function connect(): TestConnection {
  connection = connectInProcess(hook)
  connection.request('record.start', {})
  return connection
}

function lastFlush(): FlushDetails {
  const page = must(connection).request<{ flushes: FlushSummary[] }>(
    'record.flushes',
    { offset: 0, limit: 10_000 },
  )
  return must(connection).request<FlushDetails>('record.flush', {
    flush: must(page.flushes.at(-1)).id,
  })
}

/** `count` user effects that each read `source`, in one root. */
function effects(count: number, source: () => number): void {
  createRoot((dispose) => {
    cleanups.push(dispose)
    for (let index = 0; index < count; index++)
      effect(function reader() {
        source()
      })
  })
}

const FAST = [
  'key',
  'version',
  'flags',
  'sourceVersions',
  'executions',
] as const

/** Runs `fn` with the core adapter's fast methods removed (a 0.8.1 runtime). */
function withoutFastPath(fn: () => void): void {
  const core = must(hook.runtimes[0]).core as unknown as Record<string, unknown>
  const saved = FAST.map((name) => [name, core[name]] as const)
  for (const name of FAST) Reflect.deleteProperty(core, name)
  try {
    fn()
  } finally {
    for (const [name, method] of saved) core[name] = method
  }
}

describe('recording cost', () => {
  it('names nodes by their kernel ids', () => {
    const agent = connect().agent
    const count = signal(0, { name: 'count' })
    const core = must(hook.runtimes[0]).core
    const node = must(core.nodeOf(count))
    expect(agent.id(node, 'n')).toBe(`n${core.describe(node).id}`)
  })

  it('finds a node of a large flush by id before its table entry is added', () => {
    const agent = connect().agent
    const source = signal(0, { name: 'source' })
    effects(600, source)
    source.set(1)
    const details = lastFlush()
    expect(details.runs).toHaveLength(600)
    // Fast runs of a large flush are described on demand, by name.
    expect(details.runs.every((run) => run.node.name === 'effect reader')).toBe(
      true,
    )
    const id = must(details.runs[0]).node.id
    expect(() => agent.object(id)).not.toThrow()
  })

  it('keeps chains, depth, and near-cycles on a runtime without the fast path', () => {
    withoutFastPath(() => {
      connect()
      const base = signal(1, { name: 'base' })
      const doubled = computed(() => base() * 2)
      hook.label(doubled, 'doubled', 'fallback.tsx:2:7')
      createRoot((dispose) => {
        cleanups.push(dispose)
        effect(() => void doubled())
      })
      base.set(2)
      const flush = lastFlush()
      expect(flush.runs.map((run) => run.node.name)).toContain('doubled')
      const recording = must(
        connection?.request<Recording | null>('record.export'),
      )
      const doubledRuns = recording.flushes
        .flatMap((entry) => entry.runs)
        .filter((run) => recording.nodes[run.node]?.name === 'doubled')
      // First evaluated inside the effect's first run, then checked (and
      // re-evaluated) before the effect runs again.
      expect(doubledRuns.map((run) => run.depth ?? 0)).toEqual([1, 0])
      expect(doubledRuns[1]?.changed).toHaveLength(1)
      const steps = signal(0, { name: 'steps' })
      createRoot((dispose) => {
        cleanups.push(dispose)
        effect(() => {
          if (steps() > 0 && steps() < 15) steps.set(steps() + 1)
        })
      })
      steps.set(1)
      const report = must(connection?.request<RecordingReport>('record.report'))
      expect(report.manyRuns[0]?.count).toBe(15)
    })
  })

  it('counts an effect that runs many times from the kernel', () => {
    connect()
    const steps = signal(0, { name: 'steps' })
    createRoot((dispose) => {
      cleanups.push(dispose)
      effect(() => {
        if (steps() > 0 && steps() < 15) steps.set(steps() + 1)
      })
    })
    batch(() => steps.set(1))
    const report = must(connection?.request<RecordingReport>('record.report'))
    expect(report.manyRuns[0]?.count).toBe(15)
  })

  it('reads the kernel without allocating per source', () => {
    const core = must(hook.runtimes[0]).core as Required<CoreAdapter>
    const a = signal(1)
    const b = signal(2)
    const sum = computed(() => a() + b())
    createRoot((dispose) => {
      cleanups.push(dispose)
      effect(() => void sum())
    })
    const node = must(core.nodeOf(sum))
    const out: unknown[] = []
    core.sourceVersions(node, out)
    expect(out).toHaveLength(6)
    expect(out.filter((_, index) => index % 3 === 2)).toEqual([false, false])
    a.set(5)
    expect(core.flags(node)).toBe(1)
    expect(core.flags(must(core.nodeOf(a)))).toBe(0)
    expect(core.version(must(core.nodeOf(a)))).toBe(1)
    expect(core.key(node)).toBe(core.describe(node).id)
  })
})

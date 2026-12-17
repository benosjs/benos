// @vitest-environment happy-dom
import { hook } from './install.js'
import { must } from './support.js'
import { afterEach, describe, expect, it } from 'vitest'
import {
  batch,
  computed,
  createRoot,
  effect,
  signal,
  type ReadonlySignal,
} from '@benosjs/core'
import { jsx, render } from '../../dom/src/index.js'
import { connectInProcess, type TestConnection } from '../src/testing.js'
import {
  chain,
  parseRecording,
  parseStack,
  userFrame,
  type ChainStep,
  type FlushDetails,
  type FlushSummary,
  type Leak,
  type Recording,
  type RecordingReport,
} from '../src/recording.js'

let connection: TestConnection | undefined
const cleanups: Array<() => void> = []

function connect(options: Record<string, unknown> = {}): TestConnection {
  connection = connectInProcess(hook)
  connection.request('record.start', options)
  return connection
}

afterEach(() => {
  connection?.disconnect()
  connection = undefined
  while (cleanups.length) cleanups.pop()?.()
  document.body.replaceChildren()
})

function recording(): Recording {
  return must(must(connection).request<Recording | null>('record.export'))
}

function flushes(): FlushSummary[] {
  return must(connection).request<{ flushes: FlushSummary[] }>('record.flushes')
    .flushes
}

function lastFlush(): FlushDetails {
  const last = must(flushes().at(-1))
  return must(connection).request<FlushDetails>('record.flush', {
    flush: last.id,
  })
}

function nodeName(read: () => unknown): string {
  const id = must(connection).agent.id(
    must(hook.runtimes[0]?.core.nodeOf(read)),
    'n',
  )
  return id
}

/** The chain of the last run of `effectId` in the last flush. */
function chainOf(effectId: string): ChainStep {
  const data = recording()
  const flush = must(data.flushes.at(-1))
  const run = must(
    [...flush.runs].reverse().find((record) => record.node === effectId),
  )
  return must(chain(data, flush.id, run.seq))
}

/** A readable outline of a chain: `kind name [from→to]`, indented. */
function outline(step: ChainStep, depth = 0): string[] {
  const version =
    step.to !== undefined && step.kind === 'write'
      ? ` ${step.from}→${step.to}`
      : ''
  const line = `${'  '.repeat(depth)}${step.kind} ${step.node.name}${version}${step.repeat ? ' (again)' : ''}`
  return [line, ...step.causes.flatMap((cause) => outline(cause, depth + 1))]
}

/** An effect created in a root, and its kernel node id. */
function trackedEffect(fn: () => void): string {
  createRoot((dispose) => {
    cleanups.push(dispose)
    effect(fn)
  })
  const runtime = must(hook.runtimes[0])
  const roots = [...runtime.roots]
  const owner = must(roots.at(-1)?.deref())
  const node = must(runtime.core.computations(owner)[0])
  return must(connection).agent.id(node, 'n')
}

describe('the recorder', () => {
  it('follows a diamond back to its one write, once', () => {
    connect()
    const a = signal(1, { name: 'a' })
    const left = computed(() => a() * 2)
    const right = computed(() => a() + 1)
    hook.label(left, 'left', 'diamond.tsx:2:7')
    hook.label(right, 'right', 'diamond.tsx:3:7')
    const seen: number[] = []
    const effectId = trackedEffect(() => {
      seen.push(left() + right())
    })
    a.set(2)
    expect(seen).toEqual([4, 7])
    expect(outline(chainOf(effectId))).toEqual([
      `run ${recording().nodes[effectId]?.name}`,
      '  run left',
      '    write a 0→1',
      '  run right',
      '    write a 0→1 (again)',
    ])
  })

  it('follows nested computeds to the write', () => {
    connect()
    const base = signal(1, { name: 'base' })
    const doubled = computed(() => base() * 2)
    const quadrupled = computed(() => doubled() * 2)
    hook.label(doubled, 'doubled', 'nested.tsx:2:7')
    hook.label(quadrupled, 'quadrupled', 'nested.tsx:3:7')
    const effectId = trackedEffect(() => void quadrupled())
    base.set(5)
    const steps = outline(chainOf(effectId))
    expect(steps.slice(1)).toEqual([
      '  run quadrupled',
      '    run doubled',
      '      write base 0→1',
    ])
    expect(chainOf(effectId).causes[0]?.to).toBe(2)
  })

  it('puts a batch in one flush and names both writes', () => {
    connect()
    const first = signal('a', { name: 'first' })
    const last = signal('b', { name: 'last' })
    const effectId = trackedEffect(() => void (first() + last()))
    const before = flushes().length
    batch(() => {
      first.set('x')
      last.set('y')
    })
    expect(flushes()).toHaveLength(before + 1)
    const details = lastFlush()
    expect(details.writes.map((write) => write.node.name)).toEqual([
      'first',
      'last',
    ])
    expect(details.summary.trigger).toMatchObject({
      kind: 'write',
      text: 'first written',
    })
    expect(outline(chainOf(effectId)).slice(1).sort()).toEqual([
      '  write first 0→1',
      '  write last 0→1',
    ])
  })

  it('links a write made by an effect to that effect', () => {
    connect()
    const source = signal(1, { name: 'source' })
    const derived = signal(0, { name: 'derived' })
    const writerId = trackedEffect(() => derived.set(source() * 10))
    const readerId = trackedEffect(() => void derived())
    source.set(2)
    const step = chainOf(readerId)
    expect(step.causes[0]).toMatchObject({
      kind: 'write',
      node: { name: 'derived' },
      by: { id: writerId },
    })
  })

  it('names the event that triggered a flush and the binding it ran', () => {
    const host = document.createElement('div')
    document.body.append(host)
    const count = signal(0, { name: 'count' })
    cleanups.push(
      render(
        () =>
          jsx('button', {
            onClick: () => count.set(count() + 1),
            get children() {
              return String(count())
            },
          }),
        host,
      ),
    )
    connect()
    const button = must(host.querySelector('button'))
    button.click()
    expect(button.textContent).toBe('1')
    const details = lastFlush()
    expect(details.summary.trigger).toMatchObject({
      kind: 'event',
      text: 'click on <button>',
    })
    expect(details.summary.updates).toBe(1)
    const update = must(details.updates[0])
    expect(update.node.binding).toMatchObject({ target: '<button>' })
    const why = must(
      connection?.request<ChainStep>('record.chain', {
        flush: details.summary.id,
        seq: update.seq,
      }),
    )
    expect(why.causes[0]).toMatchObject({
      kind: 'write',
      node: { name: 'count' },
      from: 0,
      to: 1,
      trigger: { kind: 'event', text: 'click on <button>' },
    })
  })

  it('names a write from a timer by its stack, with stacks on', async () => {
    connect({ stacks: true })
    const ticks = signal(0, { name: 'ticks' })
    trackedEffect(() => void ticks())
    await new Promise<void>((resolve) =>
      setTimeout(() => {
        ticks.set(1)
        resolve()
      }, 0),
    )
    const details = lastFlush()
    expect(details.summary.trigger.kind).toBe('write')
    const frame = must(details.writes[0]?.frame)
    expect(frame.url).toMatch(/recorder\.test\.ts/)
    expect(frame.line).toBeGreaterThan(0)
  })

  it('reports repeated writes, writes from render effects, and near-cycles', () => {
    connect()
    const value = signal(0, { name: 'value' })
    const echo = signal(0, { name: 'echo' })
    trackedEffect(() => void value())
    batch(() => {
      value.set(1)
      value.set(2)
      value.set(3)
    })
    expect(lastFlush().warnings).toContainEqual(
      expect.objectContaining({
        kind: 'repeated-write',
        text: 'value written 3 times in one flush',
      }),
    )
    // A binding whose getter writes state something reads: a write from a
    // render effect.
    trackedEffect(() => void echo())
    const host = document.createElement('div')
    document.body.append(host)
    cleanups.push(
      render(
        () =>
          jsx('p', {
            get title() {
              echo.set(value())
              return String(value())
            },
          }),
        host,
      ),
    )
    value.set(4)
    expect(lastFlush().warnings.map((warning) => warning.kind)).toContain(
      'render-write',
    )
    // An effect that writes its own source until it settles.
    const steps = signal(0, { name: 'steps' })
    trackedEffect(() => {
      if (steps() > 0 && steps() < 15) steps.set(steps() + 1)
    })
    steps.set(1)
    expect(lastFlush().warnings).toContainEqual(
      expect.objectContaining({ kind: 'many-runs' }),
    )
    const summary = must(connection?.request<RecordingReport>('record.report'))
    expect(summary.repeatedWrites.length).toBeGreaterThan(0)
    expect(summary.renderWrites[0]?.node.name).toBe('echo')
    expect(
      summary.renderWrites.every((write) => write.node.name === 'echo'),
    ).toBe(true)
    expect(summary.manyRuns[0]?.count).toBeGreaterThan(10)
  })

  it('does not warn when a render effect writes a signal nothing reads', () => {
    connect()
    const value = signal(0, { name: 'value' })
    const host = document.createElement('div')
    document.body.append(host)
    cleanups.push(
      render(
        () =>
          jsx('p', {
            get title() {
              // State the run creates and sets before anything reads it, as
              // a query does when a component first observes an entry.
              const fresh = signal(0, { name: 'fresh' })
              fresh.set(value())
              return String(value())
            },
          }),
        host,
      ),
    )
    value.set(1)
    const details = lastFlush()
    expect(details.writes.map((write) => write.node.name)).toContain('fresh')
    expect(details.warnings).toEqual([])
  })

  it('counts runs and time per computation', () => {
    connect()
    const n = signal(0, { name: 'n' })
    const squared: ReadonlySignal<number> = computed(() => n() * n())
    hook.label(squared, 'squared', 'stats.tsx:3:7')
    trackedEffect(() => void squared())
    // One run when the effect first read it, then one per write.
    for (let index = 1; index <= 5; index++) n.set(index)
    const result = must(connection?.request<RecordingReport>('record.report'))
    const stats = must(
      result.computations.find((entry) => entry.node.name === 'squared'),
    )
    expect(stats.runs).toBe(6)
    expect(stats.total).toBeGreaterThanOrEqual(0)
    expect(stats.average).toBeCloseTo(stats.total / 6)
    expect(result.writes).toBe(5)
  })

  it('reports a root made while recording that was never disposed', () => {
    connect({ stacks: true })
    const source = signal(0, { name: 'leaky' })
    let dispose!: () => void
    createRoot((done) => {
      dispose = done
      effect(() => void source())
    })
    const leaks = must(
      connection?.request<RecordingReport & { leaks: Leak[] }>('record.report'),
    ).leaks
    const leak = must(leaks.find((entry) => entry.kind === 'root'))
    expect(leak).toMatchObject({ name: 'createRoot', effects: 1 })
    expect(leak.frame?.url).toMatch(/recorder\.test\.ts/)
    dispose()
    expect(
      must(
        connection?.request<{ leaks: Leak[] }>('record.report'),
      ).leaks.filter((entry) => entry.kind === 'root'),
    ).toEqual([])
  })

  it('reports a render root whose host left the document undisposed', () => {
    const host = document.createElement('section')
    host.id = 'gone'
    document.body.append(host)
    const text = signal('x')
    const dispose = render(
      () =>
        jsx('p', {
          get children() {
            return text()
          },
        }),
      host,
    )
    connect()
    host.remove()
    const leaks = must(
      connection?.request<{ leaks: Leak[] }>('record.report'),
    ).leaks
    expect(leaks).toContainEqual(
      expect.objectContaining({
        kind: 'host',
        name: 'render → <section#gone>',
      }),
    )
    dispose()
  })

  it('stays within its limit by dropping the oldest flushes', () => {
    connect({ limit: 10 })
    const n = signal(0)
    trackedEffect(() => void n())
    for (let index = 1; index <= 20; index++) n.set(index)
    const data = recording()
    const kept = data.flushes.reduce(
      (sum, flush) => sum + flush.writes.length + flush.runs.length,
      0,
    )
    expect(kept).toBeLessThanOrEqual(10)
    expect(data.dropped).toBeGreaterThan(0)
    expect(
      must(connection?.request<{ dropped: number }>('record.status')).dropped,
    ).toBe(data.dropped)
  })

  it('sends flush summaries as events and stops on request', () => {
    const live = connect()
    const n = signal(0, { name: 'n' })
    trackedEffect(() => void n())
    n.set(1)
    n.set(2)
    live.drain()
    const events = live.events.filter((event) => event.name === 'record.flush')
    const sent = events.flatMap(
      (event) => (event.data as { flushes: FlushSummary[] }).flushes,
    )
    expect(sent.length).toBeGreaterThanOrEqual(2)
    expect(sent.at(-1)).toMatchObject({ writes: 1, runs: 1 })
    live.request('record.stop')
    const count = recording().flushes.length
    n.set(3)
    expect(recording().flushes).toHaveLength(count)
    expect(
      live.request<{ recording: boolean }>('record.status').recording,
    ).toBe(false)
  })

  it('round-trips through a saved file with the same chains', () => {
    connect()
    const a = signal(1, { name: 'a' })
    const twice = computed(() => a() * 2)
    const effectId = trackedEffect(() => void twice())
    a.set(3)
    const data = recording()
    const saved = must(parseRecording(JSON.parse(JSON.stringify(data))))
    const flush = must(data.flushes.at(-1))
    const run = must(flush.runs.find((record) => record.node === effectId))
    expect(chain(saved, flush.id, run.seq)).toEqual(
      chain(data, flush.id, run.seq),
    )
    expect(parseRecording({ format: 'other' })).toBeNull()
    expect(nodeName(a)).toMatch(/^n\d+$/)
  })

  it('reads nothing and changes nothing while recording', () => {
    connect()
    const a = signal(1)
    const lazy = computed(() => a() + 1)
    trackedEffect(() => void a())
    a.set(2)
    // The unobserved computed was never evaluated by the recorder.
    const node = must(hook.runtimes[0]?.core.nodeOf(lazy))
    expect(must(hook.runtimes[0]).core.value(node).kind).toBe('uninitialized')
  })
})

describe('stack frames', () => {
  it('parses Chrome, Firefox, and Safari stacks and skips Benos frames', () => {
    const chrome = `Error
    at writeState (http://localhost:5173/node_modules/.vite/deps/@benosjs_core.js?v=1:900:5)
    at Object.set (http://localhost:5173/packages/core/src/runtime.ts:920:3)
    at select (http://localhost:5173/src/Row.tsx?t=17:22:11)
    at http://localhost:5173/src/main.tsx:3:1`
    const frames = parseStack(chrome)
    expect(frames).toHaveLength(4)
    expect(userFrame(frames)).toEqual({
      fn: 'select',
      url: 'http://localhost:5173/src/Row.tsx?t=17',
      line: 22,
      column: 11,
    })
    const firefox = `writeState@http://localhost:5173/node_modules/.vite/deps/core.js:900:5
select@http://localhost:5173/src/Row.tsx:22:11`
    expect(userFrame(parseStack(firefox))).toMatchObject({
      fn: 'select',
      line: 22,
    })
    expect(parseStack(undefined)).toEqual([])
  })
})

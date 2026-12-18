// @vitest-environment happy-dom
import { hook } from './install.js'
import { must } from './support.js'
import { afterEach, describe, expect, it } from 'vitest'
import { computed, createRoot, effect, signal } from '@benosjs/core'
import { For, jsx, render, Show } from '../../dom/src/index.js'
import { connectInProcess, type TestConnection } from '../src/testing.js'
import {
  flame,
  parseRecording,
  profile,
  report,
  type ComputationProfile,
  type Flame,
  type FlushSummary,
  type Recording,
  type RecordingReport,
} from '../src/recording.js'

// The profiler (DX-15b-2): a flush as a flame chart, time by component, and
// every run of one computation.

let connection: TestConnection | undefined
const cleanups: Array<() => void> = []

afterEach(() => {
  connection?.disconnect()
  connection = undefined
  while (cleanups.length) cleanups.pop()?.()
  document.body.replaceChildren()
})

function connect(): TestConnection {
  connection = connectInProcess(hook)
  connection.request('record.start', {})
  return connection
}

function lastFlushId(): number {
  const page = must(connection).request<{ flushes: FlushSummary[] }>(
    'record.flushes',
    { offset: 0, limit: 10_000 },
  )
  return must(page.flushes.at(-1)).id
}

function exported(): Recording {
  return must(must(connection).request<Recording | null>('record.export'))
}

/** A list of `Row` components, each with a label binding and a total effect. */
function mountRows(items: () => number[]): void {
  function Row(props: { value: number }) {
    const doubled = computed(() => props.value * 2)
    hook.label(doubled, 'doubled', 'Row.tsx:2:9')
    return jsx('li', {
      get children() {
        return String(doubled())
      },
    })
  }
  const host = document.createElement('ul')
  document.body.append(host)
  cleanups.push(
    render(
      () =>
        jsx(For, {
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
      host,
    ),
  )
}

describe('the profiler', () => {
  it('draws a flush as a flame chart with nested runs below their parent', () => {
    connect()
    const base = signal(1, { name: 'base' })
    const inner = computed(() => base() * 2)
    hook.label(inner, 'inner', 'flame.tsx:2:7')
    createRoot((dispose) => {
      cleanups.push(dispose)
      effect(function outer() {
        inner()
      })
    })
    const chart = must(connection).request<Flame>('record.flame', {
      flush: lastFlushId(),
    })
    const outer = must(
      chart.bars.find((bar) => bar.node.name === 'effect outer'),
    )
    const nested = must(chart.bars.find((bar) => bar.node.name === 'inner'))
    expect(outer.depth).toBe(0)
    expect(nested.depth).toBe(1)
    // The nested run sits inside its parent's bar.
    expect(nested.at).toBeGreaterThanOrEqual(outer.at)
    expect(nested.at + nested.duration).toBeLessThanOrEqual(
      outer.at + outer.duration + chart.span,
    )
    expect(chart.omitted).toBe(0)
  })

  it('keeps the longest runs when a flush has more than the limit', () => {
    connect()
    const source = signal(0, { name: 'source' })
    createRoot((dispose) => {
      cleanups.push(dispose)
      for (let index = 0; index < 30; index++) effect(() => void source())
    })
    source.set(1)
    const data = exported()
    const chart = flame(data, lastFlushId(), 10)
    expect(chart.bars).toHaveLength(10)
    expect(chart.omitted).toBe(20)
    const kept = Math.min(...chart.bars.map((bar) => bar.duration))
    const runs = must(data.flushes.at(-1)).runs
    expect(runs.filter((run) => run.duration > kept).length).toBeLessThan(10)
  })

  it('groups time by component across instances, skipping control flow', () => {
    const items = signal([1, 2, 3])
    connect()
    mountRows(items)
    items.set([4, 5, 6])
    const result = must(connection).request<RecordingReport>('record.report')
    const row = must(result.components.find((entry) => entry.name === 'Row'))
    // Three rows mounted, then three new ones for the new values.
    expect(row.instances).toBe(6)
    // `doubled` and the <li> binding in each row.
    expect(row.computations).toBe(12)
    expect(row.runs).toBeGreaterThanOrEqual(12)
    expect(result.components.some((entry) => entry.name === 'For')).toBe(false)
    // A saved recording answers the same.
    const reopened = must(
      parseRecording(JSON.parse(JSON.stringify(exported()))),
    )
    expect(
      report(reopened).components.find((entry) => entry.name === 'Row'),
    ).toMatchObject({ instances: 6, computations: 12 })
  })

  it.each([
    ['after an idle callback', true],
    ['when they are disposed at once', false],
  ])(
    'keeps the component of fast runs in a large flush, %s',
    async (_, idle) => {
      const items = signal<number[]>([])
      // Rows without a component of their own: their bindings belong to Table.
      function Table() {
        return jsx('ul', {
          children: jsx(For, {
            get each() {
              return items()
            },
            children: (item: () => number) =>
              jsx('li', {
                get children() {
                  return String(item())
                },
              }),
          }),
        })
      }
      const host = document.createElement('div')
      document.body.append(host)
      cleanups.push(render(() => jsx(Table, {}), host))
      connect()
      // 600 rows: more runs than the flush describes at once.
      items.set(Array.from({ length: 600 }, (_, index) => index))
      // The agent looks components up after the flush (or before the first
      // disposal), while the rows live; disposing a row unlinks it.
      if (idle) await new Promise((resolve) => setTimeout(resolve, 100))
      items.set([])
      const result = must(connection).request<RecordingReport>('record.report')
      const table = must(
        result.components.find((entry) => entry.name === 'Table'),
      )
      expect(table.computations).toBeGreaterThanOrEqual(600)
    },
  )

  it('keeps the component when the whole table is disposed right after', () => {
    const items = signal<number[]>([])
    const shown = signal(true)
    function Table() {
      return jsx('ul', {
        children: jsx(For, {
          get each() {
            return items()
          },
          children: (item: () => number) =>
            jsx('li', {
              get children() {
                return String(item())
              },
            }),
        }),
      })
    }
    const host = document.createElement('div')
    document.body.append(host)
    cleanups.push(
      render(
        () =>
          jsx(Show, {
            get when() {
              return shown()
            },
            children: jsx(Table, {}),
          }),
        host,
      ),
    )
    connect()
    const all = Array.from({ length: 600 }, (_, index) => index)
    items.set(all)
    // Narrowed and widened again, as a filter does, then gone.
    items.set(all.filter((index) => index % 150 === 0))
    items.set(all)
    shown.set(false)
    const result = must(connection).request<RecordingReport>('record.report')
    const table = must(
      result.components.find((entry) => entry.name === 'Table'),
    )
    // Every row binding, from both times the rows were made.
    expect(table.computations).toBeGreaterThanOrEqual(1196)
  })

  it('lists every run of one computation across flushes', () => {
    connect()
    const n = signal(0, { name: 'n' })
    const squared = computed(() => n() * n())
    hook.label(squared, 'squared', 'profile.tsx:3:7')
    createRoot((dispose) => {
      cleanups.push(dispose)
      effect(() => void squared())
    })
    for (let index = 1; index <= 3; index++) n.set(index)
    const data = exported()
    const id = must(
      Object.values(data.nodes).find((node) => node.name === 'squared'),
    ).id
    const result = must(connection).request<ComputationProfile>(
      'record.profile',
      { node: id },
    )
    expect(result.runs).toHaveLength(4)
    expect(new Set(result.runs.map((run) => run.flush)).size).toBe(4)
    expect(result.runs.slice(1).every((run) => run.changed === 1)).toBe(true)
    expect(result.total).toBeCloseTo(
      result.runs.reduce((sum, run) => sum + run.duration, 0),
    )
    expect(profile(data, id).runs).toEqual(result.runs)
  })
})

// @vitest-environment happy-dom
import { hook } from './install.js'
import { must } from './support.js'
import { afterEach, describe, expect, it } from 'vitest'
import { batch, createRoot, effect, signal } from '@benosjs/core'
import { For, jsx, render } from '../../dom/src/index.js'
import { connectInProcess, type TestConnection } from '../src/testing.js'
import {
  parseRecording,
  stateAt,
  type Recording,
  type TravelEntry,
  type TravelPoint,
} from '../src/recording.js'

// Time travel through recorded writes (DX-15b-3).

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

function points(): TravelPoint[] {
  return must(connection).request<{ points: TravelPoint[] }>('travel.points')
    .points
}

function valueOf(entries: TravelEntry[], name: string): unknown {
  const entry = must(entries.find((candidate) => candidate.node.name === name))
  return entry.value && 'v' in entry.value ? entry.value.v : entry.value?.t
}

/** A counter bound to a paragraph's text. */
function counter(): {
  count: ReturnType<typeof signal<number>>
  text: () => string
} {
  const count = signal(0, { name: 'count' })
  const host = document.createElement('div')
  document.body.append(host)
  cleanups.push(
    render(
      () =>
        jsx('p', {
          get children() {
            return String(count())
          },
        }),
      host,
    ),
  )
  return { count, text: () => host.textContent ?? '' }
}

describe('time travel', () => {
  it('shows every written value at any point, including before the first write', () => {
    const { count } = counter()
    connect()
    count.set(1)
    count.set(2)
    count.set(3)
    const writes = points()
    expect(writes.map((point) => point.value)).toEqual([
      { t: 'number', v: '1' },
      { t: 'number', v: '2' },
      { t: 'number', v: '3' },
    ])
    const at = (seq: number) =>
      must(connection).request<TravelEntry[]>('travel.state', { seq })
    expect(valueOf(at(0), 'count')).toBe('0')
    expect(valueOf(at(must(writes[1]).seq), 'count')).toBe('2')
    expect(at(must(writes[1]).seq)[0]?.writes).toBe(2)
  })

  it('puts the page back to a point and returns to the present', () => {
    const { count, text } = counter()
    connect()
    count.set(1)
    count.set(2)
    count.set(3)
    const first = must(points()[0])
    const result = must(connection).request<{ written: number }>(
      'travel.apply',
      { seq: first.seq },
    )
    expect(result.written).toBe(1)
    expect(count()).toBe(1)
    expect(text()).toBe('1')
    expect(
      must(connection).request<{ travelling: boolean; at: number }>(
        'travel.status',
      ),
    ).toEqual({ travelling: true, at: first.seq })
    // The recording stopped, so travel is not recorded.
    expect(
      must(connection).request<{ recording: boolean }>('record.status')
        .recording,
    ).toBe(false)
    must(connection).request('travel.apply', { seq: 0 })
    expect(text()).toBe('0')
    must(connection).request('travel.present')
    expect(count()).toBe(3)
    expect(text()).toBe('3')
    expect(
      must(connection).request<{ travelling: boolean }>('travel.status')
        .travelling,
    ).toBe(false)
  })

  it('writes several signals in one batch, so effects run once', () => {
    connect()
    const first = signal('a', { name: 'first' })
    const last = signal('b', { name: 'last' })
    const seen: string[] = []
    createRoot((dispose) => {
      cleanups.push(dispose)
      effect(() => void seen.push(first() + last()))
    })
    batch(() => {
      first.set('x')
      last.set('y')
    })
    seen.length = 0
    must(connection).request('travel.apply', { seq: 0 })
    expect(seen).toEqual(['ab'])
    must(connection).request('travel.present')
    expect(seen).toEqual(['ab', 'xy'])
  })

  it('writes only signals made by signal(), never renderer-internal state', () => {
    const items = signal([1, 2], { name: 'items' })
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
              jsx('li', {
                get children() {
                  return String(item())
                },
              }),
          }),
        host,
      ),
    )
    connect()
    items.set([1, 2, 3])
    const result = must(connection).request<{ written: number }>(
      'travel.apply',
      { seq: 0 },
    )
    expect(result.written).toBe(1)
    expect(host.textContent).toBe('12')
    must(connection).request('travel.present')
    expect(host.textContent).toBe('123')
  })

  it('answers the state at a point from a saved recording', () => {
    const { count } = counter()
    connect()
    count.set(5)
    count.set(7)
    const saved = must(
      parseRecording(
        JSON.parse(
          JSON.stringify(
            must(must(connection).request<Recording | null>('record.export')),
          ),
        ),
      ),
    )
    const writes = saved.flushes.flatMap((flush) => flush.writes)
    expect(valueOf(stateAt(saved, 0), 'count')).toBe('0')
    expect(valueOf(stateAt(saved, must(writes[0]).seq), 'count')).toBe('5')
    expect(valueOf(stateAt(saved, must(writes[1]).seq), 'count')).toBe('7')
  })

  it('cannot go back before a write whose old value the runtime did not report', () => {
    const core = must(hook.runtimes[0]).core
    const { count, text } = counter()
    connect()
    const sink = must(hook.runtimes[0]).reporter.sink
    const writing = sink?.writing
    if (sink) delete sink.writing
    try {
      count.set(1)
    } finally {
      if (sink && writing) sink.writing = writing
    }
    count.set(2)
    const result = must(connection).request<{
      written: number
      unknown: number
    }>('travel.apply', { seq: 0 })
    expect(result).toMatchObject({ written: 0, unknown: 1 })
    expect(text()).toBe('2')
    expect(core.value(must(core.nodeOf(count)))).toEqual({
      kind: 'value',
      value: 2,
    })
  })
})

// @vitest-environment happy-dom
// The `start` module (the Start panel, DX-15b): the page's embedded loader
// data, data requests, actions, server functions, islands, and event replay,
// as `@benosjs/start`'s development builds report them.
import { hook } from './install.js'
import { must } from './support.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { encode } from '../../start/src/codec.js'
import { startDevtools } from '../../start/src/devtools.js'
import { serverFunction } from '../../start/src/index.js'
import { replayEvents } from '../../start/src/replay.js'
import { connectInProcess, type TestConnection } from '../src/testing.js'
import type { ModuleNodeView, ModuleSnapshot } from '../src/protocol.js'

let connection: TestConnection | undefined

afterEach(() => {
  connection?.disconnect()
  connection = undefined
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

function start(): ModuleNodeView {
  connection ??= connectInProcess(hook)
  const snapshot = connection.request<ModuleSnapshot>('module.snapshot', {
    name: 'start',
  })
  expect(snapshot.instances).toHaveLength(1)
  return must(snapshot.instances[0]).node
}

function child(node: ModuleNodeView, title: string): ModuleNodeView {
  return must(node.children.find((entry) => entry.title === title))
}

function field(node: ModuleNodeView, label: string): unknown {
  return must(node.fields.find((entry) => entry.label === label)).value
}

const settle = () => new Promise((done) => setTimeout(done, 0))

describe('the Start module', () => {
  it('registers once, shared by every entry', () => {
    const devtools = must(startDevtools())
    expect(startDevtools()).toBe(devtools)
    expect(hook.modules.get('start')?.instances.size).toBe(1)
    expect(start().title).toBe('Benos Start')
  })

  it('shows the embedded loader data and which entries were read', () => {
    const devtools = must(startDevtools())
    devtools.page(
      {
        url: '/projects/7',
        entries: {
          layout: { d: { user: 'Ada' } },
          project: { d: { id: '7' } },
          missing: { e: { status: 404, message: 'Not found' } },
        },
      },
      'server rendered',
      new Set(['layout']),
    )
    devtools.hydrated()
    const node = start()
    expect(node.badge).toBe('server rendered')
    expect(field(node, 'hydrated at')).toMatchObject({ t: 'number' })
    const payload = child(node, 'Loader data in the page')
    expect(payload.badge).toBe('3 entries')
    expect(payload.children.map((entry) => entry.badge)).toEqual([
      'consumed',
      'not read',
      'error 404',
    ])
  })

  it('logs data requests with their outcome', async () => {
    const devtools = must(startDevtools())
    devtools.data(
      '/_benos/data/projects/7/_.json',
      Promise.resolve({ entries: { project: {} } }),
    )
    devtools.data(
      '/_benos/data/away/_.json',
      Promise.resolve({ redirect: '/' }),
    )
    devtools.data(
      '/_benos/data/broken/_.json',
      Promise.reject(new Error('500')),
    )
    await settle()
    const requests = child(start(), 'Data requests')
    const byUrl = (url: string) =>
      must(requests.children.find((entry) => entry.title === url))
    expect(byUrl('/_benos/data/projects/7/_.json').badge).toBe('ok')
    expect(byUrl('/_benos/data/away/_.json').badge).toBe('redirect')
    expect(byUrl('/_benos/data/broken/_.json').badge).toBe('error')
    expect(field(byUrl('/_benos/data/broken/_.json'), 'detail')).toMatchObject({
      v: '500',
    })
  })

  it('logs a server function call with its status and duration', async () => {
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(encode({ r: 42 }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    )
    const answer = serverFunction<() => Promise<number>>('todos#count')
    expect(await answer()).toBe(42)
    vi.stubGlobal('fetch', async () => new Response('oops', { status: 500 }))
    await expect(answer()).rejects.toThrow('Server function answered 500')
    const calls = child(start(), 'Server functions').children
    expect(calls.slice(0, 2).map((call) => [call.title, call.badge])).toEqual([
      ['todos#count', 'error'],
      ['todos#count', 'ok'],
    ])
    expect(field(must(calls[1]), 'status')).toMatchObject({ v: '200' })
    expect(field(must(calls[1]), 'duration')).toMatchObject({ t: 'number' })
  })

  it('keeps the last 50 of each kind', () => {
    const devtools = must(startDevtools())
    for (let index = 0; index < 60; index++) {
      const token = {}
      devtools.begin('action', `/todos?_action=add${index}`, token)
      devtools.end(token, 'ok')
    }
    const actions = child(start(), 'Actions')
    expect(actions.children).toHaveLength(50)
    expect(actions.children[0]?.title).toBe('/todos?_action=add59')
  })

  it('counts events replayed after hydration and lists islands', () => {
    const button = document.createElement('button')
    document.body.append(button)
    ;(window as unknown as { __benos_replay?: unknown }).__benos_replay = {
      q: [{ t: 'click', n: button }],
      t: ['click'],
      h: () => undefined,
    }
    replayEvents()
    must(startDevtools()).island('counter', '1')
    const node = start()
    expect(field(node, 'events replayed')).toMatchObject({ v: '1' })
    expect(node.badge).toBe('islands')
    expect(child(node, 'Islands').children[0]).toMatchObject({
      title: 'counter',
      badge: 'root 1',
    })
  })
})

// @vitest-environment happy-dom
// Runs in the `devtools-gc` project with --expose-gc.
import { hook } from './install.js'
import { must } from './support.js'
import { expect, it } from 'vitest'
import { computed, createRoot, effect, signal } from '@benosjs/core'
import { For, jsx, render } from '../../dom/src/index.js'
import { connectInProcess } from '../src/testing.js'
import type { RootSummary } from '../src/protocol.js'

const gc = (globalThis as { gc?: () => void }).gc

const tick = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 0))

/**
 * `deref()` keeps its target alive until the current job ends, so every check
 * is followed by a new job before the next collection.
 */
async function collect(refs: Array<WeakRef<object>>): Promise<number> {
  let alive = refs.length
  for (let attempt = 0; attempt < 10 && alive > 0; attempt++) {
    await tick()
    gc?.()
    await tick()
    alive = refs.filter((ref) => ref.deref() !== undefined).length
  }
  return alive
}

it.runIf(gc)(
  'keeps nothing alive after a root is disposed, with an agent connected',
  async () => {
    const connection = connectInProcess()
    const refs: Array<WeakRef<object>> = []
    const core = must(hook.runtimes[0]).core
    ;(() => {
      const items = signal([1, 2, 3])
      function Row(props: { value: number }) {
        const local = signal(props.value)
        const double = computed(() => local() * 2)
        effect(() => {
          double()
        })
        refs.push(
          new WeakRef(must(core.nodeOf(local))),
          new WeakRef(must(core.nodeOf(double))),
        )
        return jsx('li', {
          get title() {
            return String(double())
          },
          onClick: () => undefined,
          get children() {
            return String(local())
          },
        })
      }
      const host = document.createElement('div')
      document.body.append(host)
      const dispose = render(
        () =>
          jsx('ul', {
            children: jsx(For, {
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
          }),
        host,
      )
      // Give the agent ids for everything and look at every owner.
      const visit = (id: string): void => {
        connection.request('owner.details', { owner: id })
        const { children } = connection.request<{
          children: Array<{ id: string }>
        }>('tree.children', { owner: id, limit: 1000 })
        for (const child of children) visit(child.id)
      }
      for (const root of connection.request<RootSummary[]>('tree.roots'))
        visit(root.id)
      for (const element of host.querySelectorAll('li'))
        refs.push(new WeakRef(element))
      refs.push(new WeakRef(must(core.nodeOf(items))))
      dispose()
      host.remove()
    })()
    expect(refs.length).toBe(10)
    expect(await collect(refs)).toBe(0)
    connection.disconnect()
  },
)

it.runIf(gc)('does not keep ownerless signals alive', async () => {
  const refs: Array<WeakRef<object>> = []
  ;(() => {
    for (let index = 0; index < 100; index++) {
      const value = signal(index)
      refs.push(new WeakRef(must(must(hook.runtimes[0]).core.nodeOf(value))))
    }
  })()
  expect(await collect(refs)).toBe(0)
  const created = createRoot((dispose) => dispose)
  created()
})

it.runIf(gc)(
  'counts a disposed component as collected once the collector takes it',
  async () => {
    const { Show } = await import('../../dom/src/index.js')
    const connection = connectInProcess()
    connection.request('leaks.track', { on: true })
    ;(() => {
      const shown = signal(true)
      function Dropped() {
        return jsx('p', { children: 'dropped' })
      }
      const host = document.createElement('div')
      document.body.append(host)
      const dispose = render(
        () =>
          jsx(Show, {
            get when() {
              return shown()
            },
            children: jsx(Dropped, {}),
          }),
        host,
      )
      shown.set(false)
      dispose()
      host.remove()
    })()
    type Entry = { name: string; alive: number; collected: number }
    const dropped = (): Entry | undefined =>
      connection
        .request<{ retention: { components: Entry[] } }>('leaks.scan')
        .retention.components.find((entry) => entry.name === 'Dropped')
    expect(dropped()).toMatchObject({ alive: 1, collected: 0 })
    for (let attempt = 0; attempt < 10 && !dropped()?.collected; attempt++) {
      await tick()
      gc?.()
      await tick()
    }
    expect(dropped()).toMatchObject({ alive: 0, collected: 1 })
    connection.disconnect()
  },
)

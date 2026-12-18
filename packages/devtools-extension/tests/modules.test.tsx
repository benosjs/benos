import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ModuleSnapshot } from '@benosjs/devtools'
import { moduleSnapshot } from '../src/panel/Modules.js'
import {
  button,
  cleanup,
  click,
  createPage,
  openPanel,
  settle,
} from './harness.js'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function querySnapshot(fetching: boolean): ModuleSnapshot {
  return {
    name: 'query',
    instances: [
      {
        id: 'm1',
        node: {
          title: 'Default query cache',
          fields: [{ label: 'queries', value: { t: 'number', v: '1' } }],
          children: [
            {
              title: 'fetchTodos (query 1)',
              key: 'query 1',
              fields: [],
              children: [
                {
                  title: '"all"',
                  key: '1:"all"',
                  badge: fetching ? 'success fetching' : 'success',
                  fields: [
                    {
                      label: 'fetching',
                      value: { t: 'boolean', v: fetching },
                      node: 'n40',
                    },
                    { label: 'age', value: { t: 'number', v: '1200' } },
                  ],
                  children: [],
                  actions: [
                    { id: 'refetch', label: 'Refetch' },
                    { id: 'invalidate', label: 'Invalidate' },
                  ],
                },
              ],
            },
          ],
        },
      },
    ],
  }
}

/** The module node section titled `title`. */
function node(scope: ParentNode, title: string): HTMLElement {
  const found = [...scope.querySelectorAll('section')].find(
    (section) => section.getAttribute('aria-label') === title,
  )
  if (!found) throw new Error(`No node ${title}`)
  return found
}

async function openTab(name: string) {
  const page = createPage()
  let fetching = false
  page.connection
    .handle('module.watch', (params) => ({ watching: params.names }))
    .handle('module.snapshot', (params) =>
      params.name === 'query'
        ? querySnapshot(fetching)
        : { name: String(params.name), instances: [] },
    )
    .handle('module.action', () => {
      fetching = true
      return { done: true }
    })
  const { root } = await openPanel(page)
  click(button(root, name))
  await settle()
  return {
    root,
    connection: page.connection,
    setFetching: (v: boolean) => (fetching = v),
  }
}

describe('module panels', () => {
  it('has a Start tab for the start module', async () => {
    const { root, connection } = await openTab('Start')
    expect(connection.paramsOf('module.snapshot')).toEqual([{ name: 'start' }])
    expect(root.querySelector('[data-module="start"]')?.textContent).toContain(
      'No Benos Start app on this page',
    )
  })

  it('shows a module’s instances as a tree with values and badges', async () => {
    const { root, connection } = await openTab('Query')
    expect(connection.paramsOf('module.watch')).toEqual([{ names: ['query'] }])
    expect(connection.paramsOf('module.snapshot')).toEqual([{ name: 'query' }])
    const view = root.querySelector('[data-module="query"]') as HTMLElement
    expect(view.textContent).toContain('Default query cache')
    expect(view.textContent).toContain('fetchTodos (query 1)')
    const entry = node(view, '"all"')
    // Deeper levels start closed; opening shows the fields.
    click(entry.querySelector('.twisty-button') as Element)
    await settle()
    expect(entry.querySelector('.badge')?.textContent).toBe('success')
    expect(entry.textContent).toContain('fetching')
    expect(entry.textContent).toContain('1200')
  })

  it('sends an action only on click, then re-pulls', async () => {
    const { root, connection } = await openTab('Query')
    expect(connection.count('module.action')).toBe(0)
    click(button(root, 'Refetch'))
    await vi.waitFor(() => expect(connection.count('module.snapshot')).toBe(2))
    expect(connection.paramsOf('module.action')).toEqual([
      { name: 'query', instance: 'm1', key: '1:"all"', action: 'refetch' },
    ])
    await vi.waitFor(() =>
      expect(node(root, '"all"').querySelector('.badge')?.textContent).toBe(
        'success fetching',
      ),
    )
  })

  it('re-pulls on module.changed for its module only', async () => {
    const { connection } = await openTab('Query')
    connection.emit('module.changed', { names: ['router'] })
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(connection.count('module.snapshot')).toBe(1)
    connection.emit('module.changed', { names: ['query'] })
    connection.emit('module.changed', { names: ['query'] })
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(connection.count('module.snapshot')).toBe(2)
  })

  it('says when a module has nothing on the page, and stops watching on leave', async () => {
    const { root, connection } = await openTab('Server')
    expect(connection.paramsOf('module.snapshot')).toEqual([
      { name: 'hydration' },
    ])
    expect(root.textContent).toContain('This page was not hydrated')
    click(button(root, 'Inspector'))
    await settle()
    expect(connection.paramsOf('module.watch').at(-1)).toEqual({ names: [] })
  })

  it('drops malformed module data from the page', () => {
    expect(
      moduleSnapshot({
        name: 'query',
        instances: [
          {
            id: 'm1',
            node: {
              title: 5,
              fields: [{ label: 'x' }, 'bad'],
              children: [null],
            },
          },
          { node: {} },
        ],
      }),
    ).toEqual({
      name: 'query',
      instances: [
        {
          id: 'm1',
          node: {
            title: '?',
            fields: [
              {
                label: 'x',
                value: { t: 'unreadable', reason: 'invalid preview' },
              },
            ],
            children: [],
          },
        },
      ],
    })
  })
})

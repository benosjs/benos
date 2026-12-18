import type { ElementInspection } from '@benosjs/devtools'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  FakeConnection,
  button,
  cleanup,
  createPage,
  hello,
  mountSidebar,
  section,
} from './harness.js'

afterEach(cleanup)

const button_: ElementInspection = {
  element: '<button.inc>',
  elementId: 'e1',
  owner: 'o2',
  bindings: [
    {
      node: 'n4',
      kind: 'text',
      target: '<button.inc>',
      element: 'e1',
      loc: '/repo/src/App.tsx:22:7',
      reads: ['n1', 'n3'],
    },
    {
      kind: 'event',
      name: 'click',
      target: '<button.inc>',
      element: 'e1',
      reads: [],
    },
  ],
}

describe('Elements sidebar', () => {
  it('shows the component and the bindings of a Benos element, with read values', async () => {
    const page = createPage()
    page.connection.handle('element.inspect', () => button_)
    const { root } = mountSidebar(page.connection, 'dark')
    await vi.waitFor(() =>
      expect(root.querySelector('h2')?.textContent).toBe('<button.inc>'),
    )
    expect(root.querySelector('.bd-root')?.getAttribute('data-theme')).toBe(
      'dark',
    )
    expect(section(root, 'Component').textContent).toContain('App')
    const bindings = section(root, 'Bindings')
    expect(bindings.querySelector('.count')?.textContent).toBe('2')
    const [text, click] = [...bindings.querySelectorAll('.binding')]
    expect(text?.textContent).toContain('textApp.tsx:22:7')
    expect(text?.textContent).toContain('count = 1')
    expect(text?.textContent).toContain('doubled = 2')
    expect(click?.textContent).toBe('onclickevent handler')
    expect(page.connection.paramsOf('owner.details')).toEqual([{ owner: 'o2' }])
    expect(page.connection.paramsOf('node.details')).toEqual([
      { node: 'n1' },
      { node: 'n3' },
    ])
    // The sidebar never claims the panel's watch set, nor runs explicit actions.
    expect(page.connection.calls.map((call) => call.method)).not.toContain(
      'watch',
    )
    expect(
      page.connection.calls.filter((call) =>
        ['state.write', 'node.evaluate', 'value.invoke'].includes(call.method),
      ),
    ).toEqual([])
  })

  it('says when the element is not a Benos element', async () => {
    const page = createPage()
    page.connection.handle('element.inspect', () => ({
      element: '<div.ad>',
      elementId: 'e9',
      bindings: [],
    }))
    const { root } = mountSidebar(page.connection)
    await vi.waitFor(() =>
      expect(root.textContent).toContain('<div.ad> is not a Benos element'),
    )
    expect(root.querySelector('section')).toBeNull()
  })

  it('inspects again on each selection change', async () => {
    const page = createPage()
    let selected: ElementInspection | null = null
    page.connection.handle('element.inspect', () => selected)
    const { root, select } = mountSidebar(page.connection)
    await vi.waitFor(() =>
      expect(root.textContent).toContain(
        'Select an element in the Elements panel.',
      ),
    )
    selected = button_
    select()
    await vi.waitFor(() =>
      expect(root.querySelector('h2')?.textContent).toBe('<button.inc>'),
    )
    expect(page.connection.count('element.inspect')).toBe(2)
  })

  it('says when an element of a component has no binding records, and offers the reload', async () => {
    const page = createPage({ kind: 'ready', hello: hello(800) })
    page.connection.handle('element.inspect', () => ({
      element: '<h1>',
      elementId: 'e3',
      owner: 'o4',
      bindings: [],
    }))
    const { root } = mountSidebar(page.connection)
    await vi.waitFor(() =>
      expect(root.textContent).toContain(
        'No bindings recorded for this element.',
      ),
    )
    expect(section(root, 'Component').textContent).toContain('Header')
    button(root, 'Reload and record bindings').click()
    expect(page.connection.reloads).toEqual([{ bindingsFromLoad: true }])
  })

  it('refreshes values after the page updates', async () => {
    const page = createPage()
    page.connection.handle('element.inspect', () => button_)
    const { root } = mountSidebar(page.connection)
    await vi.waitFor(() => expect(root.textContent).toContain('count = 1'))
    page.values.n1 = { t: 'number', v: '5' }
    page.connection.emit('tree.stale')
    await vi.waitFor(() => expect(root.textContent).toContain('count = 5'))
  })

  it('shows a failed inspection inline and recovers on the next selection', async () => {
    const page = createPage()
    page.connection.handle('element.inspect', () => {
      throw new Error('gone: e1')
    })
    const { root, select } = mountSidebar(page.connection)
    await vi.waitFor(() =>
      expect(root.querySelector('[role="alert"]')?.textContent).toBe(
        'Could not inspect the element: gone: e1',
      ),
    )
    page.connection.handle('element.inspect', () => button_)
    select()
    await vi.waitFor(() =>
      expect(root.querySelector('h2')?.textContent).toBe('<button.inc>'),
    )
  })

  it('waits for the page, then inspects', async () => {
    const connection = new FakeConnection({ kind: 'production' })
    connection.handle('element.inspect', () => null)
    const { root } = mountSidebar(connection)
    expect(
      root.querySelector('[data-status="production"]')?.textContent,
    ).toContain('production build')
    expect(connection.calls).toEqual([])
    connection.setStatus({ kind: 'ready', hello: hello() })
    await vi.waitFor(() =>
      expect(root.textContent).toContain(
        'Select an element in the Elements panel.',
      ),
    )
  })
})

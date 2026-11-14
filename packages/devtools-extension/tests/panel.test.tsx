import { signal } from '@benosjs/core'
import { render } from '@benosjs/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PageStatus } from '../src/messages.js'
import { App } from '../src/panel/App.js'
import {
  FakeConnection,
  button,
  cleanup,
  click,
  createPage,
  hello,
  hover,
  key,
  leave,
  maybeButton,
  mountPanel,
  openPanel,
  row,
  rowId,
  section,
  selectApp,
  settle,
  treeRows,
  treeText,
  type,
} from './harness.js'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const EXPLICIT = ['state.write', 'node.evaluate', 'value.invoke'] as const

function explicitCalls(connection: FakeConnection): string[] {
  return connection.calls
    .map((call) => call.method)
    .filter((method) => (EXPLICIT as readonly string[]).includes(method))
}

describe('status screens', () => {
  it.each<[PageStatus, string]>([
    [{ kind: 'connecting' }, 'Connecting to the page'],
    [{ kind: 'none' }, 'No Benos on this page'],
    [{ kind: 'production' }, 'devtools need a development build'],
    [
      {
        kind: 'unsupported',
        message: 'This page speaks protocol 9; this extension speaks 1.',
      },
      'This page speaks protocol 9; this extension speaks 1.',
    ],
    [{ kind: 'disconnected' }, 'The page disconnected'],
    [
      { kind: 'restricted', origin: 'https://staging.example.com' },
      'no access to https://staging.example.com',
    ],
  ])('shows %o', (status, text) => {
    const connection = new FakeConnection(status)
    const root = mountPanel(connection)
    const screen = root.querySelector('.status-screen')
    expect(screen?.getAttribute('data-status')).toBe(status.kind)
    expect(screen?.textContent).toContain(text)
    expect(root.querySelector('[role="tree"]')).toBeNull()
    expect(connection.calls).toEqual([])
  })

  it('asks for the restricted origin, and says when access is refused', async () => {
    const connection = new FakeConnection({
      kind: 'restricted',
      origin: 'https://staging.example.com',
    })
    connection.enableResult = false
    const root = mountPanel(connection)
    click(button(root, 'Enable Benos Devtools on https://staging.example.com'))
    expect(connection.enableCalls).toBe(1)
    await vi.waitFor(() =>
      expect(root.querySelector('[role="alert"]')?.textContent).toBe(
        'Access was not granted.',
      ),
    )
  })

  it('reloads from the disconnected screen', () => {
    const connection = new FakeConnection({ kind: 'disconnected' })
    const root = mountPanel(connection)
    click(button(root, 'Reload the page'))
    expect(connection.reloads).toEqual([undefined])
  })

  it('moves from a status screen to the Inspector when the page is ready', async () => {
    const page = createPage({ kind: 'connecting' })
    const root = mountPanel(page.connection)
    expect(root.querySelector('.status-screen')).not.toBeNull()
    page.connection.setStatus({ kind: 'ready', hello: hello() })
    await vi.waitFor(() => expect(treeText(root).join('|')).toContain('App'))
    expect(root.querySelector('.status-screen')).toBeNull()
    page.connection.setStatus({ kind: 'disconnected' })
    expect(root.querySelector('.status-screen')?.textContent).toContain(
      'disconnected',
    )
  })

  it('takes its theme from the theme prop', () => {
    const theme = signal<'light' | 'dark'>('dark')
    const host = document.createElement('div')
    document.body.append(host)
    const dispose = render(
      () => <App connection={new FakeConnection()} theme={theme()} />,
      host,
    )
    const root = host.querySelector('.bd-root')
    expect(root?.getAttribute('data-theme')).toBe('dark')
    theme.set('light')
    expect(root?.getAttribute('data-theme')).toBe('light')
    dispose()
  })
})

describe('toolbar and banner', () => {
  it('shows the Benos version and no banner when bindings were recorded from load', async () => {
    const { root } = await openPanel()
    expect(root.querySelector('.version')?.textContent).toBe('Benos 0.7.2')
    expect(root.querySelector('.banner')).toBeNull()
  })

  it('offers to reload with bindings recorded from load', async () => {
    const { page, root } = await openPanel(
      createPage({ kind: 'ready', hello: hello(1234.5) }),
    )
    const banner = root.querySelector('.banner')
    expect(banner?.textContent).toContain('not linked to their bindings')
    click(button(root, 'Reload and record bindings'))
    expect(page.connection.reloads).toEqual([{ bindingsFromLoad: true }])
  })
})

describe('owner tree', () => {
  it('lists render roots first, opened, and keeps detached roots in a closed group', async () => {
    const { page, root } = await openPanel()
    expect(page.connection.paramsOf('tree.children')).toEqual([
      { owner: 'r1', offset: 0, limit: 200, fold: true },
    ])
    expect(treeText(root)).toEqual([
      '▾render → <div#app>',
      '▸App',
      '▸Detached 1',
    ])
    const tree = root.querySelector('[role="tree"]')
    expect(tree?.getAttribute('aria-label')).toBe('Owner tree')
    const render = row(root, 'render')
    expect(render.getAttribute('aria-level')).toBe('1')
    expect(render.getAttribute('aria-expanded')).toBe('true')
    const detached = row(root, 'Detached')
    expect(detached.getAttribute('aria-expanded')).toBe('false')
    click(detached)
    expect(treeText(root)).toContain('root root')
  })

  it('loads children when a row expands, and shows control flow and keys', async () => {
    const { page, root } = await openPanel()
    click(row(root, 'App').querySelector('.t-tri') as Element)
    await vi.waitFor(() => expect(treeText(root)).toContain('▸<Show>'))
    expect(page.connection.paramsOf('tree.children')).toContainEqual({
      owner: 'o2',
      offset: 0,
      limit: 200,
      fold: true,
    })
    expect(row(root, '<Show>').querySelector('.t-control')).not.toBeNull()
    expect(row(root, 'Header').querySelector('.t-component')).not.toBeNull()
    // Toggling only expands: it does not select.
    expect(page.connection.count('owner.details')).toBe(0)
    click(row(root, '<Show>').querySelector('.t-tri') as Element)
    await vi.waitFor(() => expect(treeText(root)).toContain('▸<For> 450 items'))
    click(row(root, '<For>').querySelector('.t-tri') as Element)
    await vi.waitFor(() => expect(treeText(root)).toContain('Row key=0'))
    expect(row(root, 'Row key=7').querySelector('.t-key')?.textContent).toBe(
      ' key=7',
    )
  })

  it('pages large child lists with a "Show N more" row', async () => {
    const { page, root } = await openPanel()
    click(row(root, 'App').querySelector('.t-tri') as Element)
    await vi.waitFor(() => row(root, '<Show>'))
    click(row(root, '<Show>').querySelector('.t-tri') as Element)
    await vi.waitFor(() => row(root, '<For>'))
    click(row(root, '<For>').querySelector('.t-tri') as Element)
    await vi.waitFor(() => row(root, 'Show 200 more'))
    const rows = () => treeText(root).filter((text) => text.startsWith('Row'))
    expect(rows()).toHaveLength(200)
    expect(row(root, 'Show 200 more').textContent).toBe('Show 200 more of 250')
    click(row(root, 'Show 200 more'))
    await vi.waitFor(() => expect(rows()).toHaveLength(400))
    expect(page.connection.paramsOf('tree.children').at(-1)).toEqual({
      owner: 'o5',
      offset: 200,
      limit: 200,
      fold: true,
    })
    expect(row(root, 'Show 50 more').textContent).toBe('Show 50 more')
    click(row(root, 'Show 50 more'))
    await vi.waitFor(() => expect(rows()).toHaveLength(450))
    expect(treeText(root).some((text) => text.includes('more'))).toBe(false)
  })

  it('filters loaded owners by name, keeping their ancestors', async () => {
    const { root } = await openPanel()
    click(row(root, 'App').querySelector('.t-tri') as Element)
    await vi.waitFor(() => row(root, 'Header'))
    const search = root.querySelector<HTMLInputElement>('input[type="search"]')
    if (!search) throw new Error('No search field')
    type(search, 'head')
    expect(treeText(root)).toEqual(['▾render → <div#app>', '▾App', 'Header'])
    expect(row(root, 'Header').classList.contains('match')).toBe(true)
    expect(row(root, 'App').classList.contains('match')).toBe(false)
    type(search, 'nothing like it')
    expect(treeRows(root)).toHaveLength(0)
    expect(root.querySelector('.tree-message')?.textContent).toContain(
      'No loaded component matches',
    )
    type(search, '')
    expect(treeText(root)).toContain('▸<Show>')
  })

  it('is operable from the keyboard', async () => {
    const { page, root } = await openPanel()
    const tree = root.querySelector('[role="tree"]') as HTMLElement
    expect(tree.getAttribute('tabindex')).toBe('0')
    key(tree, 'ArrowDown')
    expect(tree.getAttribute('aria-activedescendant')).toBe('tree-owner:r1')
    expect(row(root, 'render').getAttribute('aria-selected')).toBe('true')
    expect(page.connection.paramsOf('owner.details')).toEqual([{ owner: 'r1' }])
    key(tree, 'ArrowDown')
    expect(row(root, 'App').getAttribute('aria-selected')).toBe('true')
    // Right opens App, then moves into it.
    key(tree, 'ArrowRight')
    await vi.waitFor(() => row(root, '<Show>'))
    key(tree, 'ArrowRight')
    expect(tree.getAttribute('aria-activedescendant')).toBe('tree-owner:o3')
    // Left goes back to the parent, then closes it.
    key(tree, 'ArrowLeft')
    expect(tree.getAttribute('aria-activedescendant')).toBe('tree-owner:o2')
    key(tree, 'ArrowLeft')
    expect(row(root, 'App').getAttribute('aria-expanded')).toBe('false')
    expect(treeText(root)).not.toContain('<Show>')
    // Enter toggles the active row.
    key(tree, 'Enter')
    expect(row(root, 'App').getAttribute('aria-expanded')).toBe('true')
    key(tree, 'End')
    expect(tree.getAttribute('aria-activedescendant')).toBe(
      'tree-group:detached',
    )
    key(tree, 'Enter')
    expect(treeText(root)).toContain('root root')
    key(tree, 'Home')
    expect(tree.getAttribute('aria-activedescendant')).toBe('tree-owner:r1')
  })

  it('highlights an owner in the page while its row is hovered', async () => {
    const { page, root } = await openPanel()
    hover(row(root, 'App'))
    leave(row(root, 'App'))
    expect(page.connection.paramsOf('highlight')).toEqual([{ owner: 'o2' }, {}])
  })
})

describe('owner details', () => {
  it('shows the component, its props, signals, computations, bindings, and context', async () => {
    const { page, root } = await openPanel()
    const details = await selectApp(root)
    expect(details.querySelector('.d-head .tag')?.textContent).toBe('component')
    expect(details.querySelector('.d-meta')?.textContent).toContain(
      'used at main.tsx:8:5',
    )
    click(button(details, '↗ definition'))
    expect(page.connection.reveals).toEqual(['v-def'])

    const props = section(details, 'Props')
    expect(props.textContent).toContain('title"Hello"')
    expect(props.textContent).toContain('count(getter)Invoke')
    expect(props.textContent).toContain('config▸{mode: "fast", inner: Point}')

    const signals = section(details, 'Signals')
    expect(signals.querySelector('.count')?.textContent).toBe('2')
    const count = signals.querySelector('[data-node="n1"]') as HTMLElement
    expect(count.textContent).toContain('count1v3Edit')
    const internal = signals.querySelector('[data-node="n2"]') as HTMLElement
    expect(maybeButton(internal, 'Edit')).toBeUndefined()

    const computations = section(details, 'Computations')
    const doubled = computations.querySelector(
      '[data-node="n3"]',
    ) as HTMLElement
    expect(doubled.textContent).toContain('doubled2v2stale')
    expect(maybeButton(doubled, 'Evaluate')).toBeDefined()
    expect(computations.textContent).toContain('effect logger')
    expect(computations.textContent).toContain(
      '1 render effect, one per binding',
    )

    const bindings = section(details, 'Bindings')
    const rows = bindings.querySelectorAll('.binding')
    expect(rows).toHaveLength(3)
    expect(rows[0]?.textContent).toContain('<button.inc>text←count')
    expect(rows[1]?.textContent).toContain('<button.inc>onclick→handler')
    // The reads of other owners are looked up by id to name their links.
    await vi.waitFor(() =>
      expect(rows[2]?.textContent).toContain('<p.note>class←doubledtheme'),
    )
    expect(page.connection.paramsOf('node.details')).toEqual([{ node: 'n9' }])

    expect(section(details, 'Context').textContent).toContain('theme"dark"')
    expect(explicitCalls(page.connection)).toEqual([])
  })

  it('invokes a getter prop only when Invoke is clicked', async () => {
    const { page, root } = await openPanel()
    const details = await selectApp(root)
    expect(page.connection.count('value.invoke')).toBe(0)
    click(button(section(details, 'Props'), 'Invoke'))
    await vi.waitFor(() =>
      expect(section(details, 'Props').textContent).toContain('count1'),
    )
    expect(page.connection.paramsOf('value.invoke')).toEqual([
      { handle: 'v-props', path: ['count'] },
    ])
  })

  it('evaluates a stale computed only when Evaluate is clicked', async () => {
    const { page, root } = await openPanel()
    const details = await selectApp(root)
    const doubled = () =>
      details.querySelector('[data-node="n3"]') as HTMLElement
    expect(page.connection.count('node.evaluate')).toBe(0)
    click(button(doubled(), 'Evaluate'))
    await vi.waitFor(() =>
      expect(doubled().textContent).toContain('doubled20v3'),
    )
    expect(doubled().textContent).not.toContain('stale')
    expect(page.connection.paramsOf('node.evaluate')).toEqual([{ node: 'n3' }])
  })

  it('writes a signal after Edit, Apply, and a confirmation', async () => {
    const { page, root } = await openPanel()
    const details = await selectApp(root)
    const count = () => details.querySelector('[data-node="n1"]') as HTMLElement
    click(button(count(), 'Edit'))
    const input = count().querySelector('input') as HTMLInputElement
    expect(input.value).toBe('1')
    type(input, '42')
    click(button(count(), 'Apply'))
    expect(count().querySelector('.confirm')?.textContent).toContain(
      'Write 42 to count in the page?',
    )
    expect(page.connection.count('state.write')).toBe(0)
    click(button(count(), 'Write'))
    await vi.waitFor(() => expect(count().textContent).toContain('count42v4'))
    expect(page.connection.paramsOf('state.write')).toEqual([
      { node: 'n1', value: 42 },
    ])
    expect(count().querySelector('input')).toBeNull()
  })

  it('sends nothing for invalid JSON, or when the confirmation is declined', async () => {
    const { page, root } = await openPanel()
    const details = await selectApp(root)
    const count = () => details.querySelector('[data-node="n1"]') as HTMLElement
    click(button(count(), 'Edit'))
    const input = count().querySelector('input') as HTMLInputElement
    type(input, "{oops: 'no'}")
    click(button(count(), 'Apply'))
    expect(count().querySelector('[role="alert"]')?.textContent).toContain(
      'Not valid JSON',
    )
    expect(count().querySelector('.confirm')).toBeNull()
    type(input, '"text"')
    click(button(count(), 'Apply'))
    click(button(count(), 'Back'))
    click(button(count(), 'Cancel'))
    expect(count().querySelector('input')).toBeNull()
    expect(page.connection.count('state.write')).toBe(0)
  })

  it('highlights a binding’s element while it is hovered', async () => {
    const { page, root } = await openPanel()
    const details = await selectApp(root)
    page.connection.clearCalls()
    const binding = section(details, 'Bindings').querySelectorAll(
      '.binding',
    )[2] as HTMLElement
    hover(binding)
    leave(binding)
    expect(page.connection.paramsOf('highlight')).toEqual([
      { element: 'e2' },
      {},
    ])
  })
})

describe('node details', () => {
  it('opens a node from a link, with its graph, and goes back', async () => {
    const { page, root } = await openPanel()
    const details = await selectApp(root)
    click(button(section(details, 'Signals'), 'count'))
    await vi.waitFor(() =>
      expect(root.querySelector('.details h2')?.textContent).toBe('count'),
    )
    expect(page.connection.paramsOf('node.details')).toContainEqual({
      node: 'n1',
    })
    expect(page.connection.paramsOf('node.graph')).toEqual([
      { node: 'n1', depth: 2 },
    ])
    const node = root.querySelector('.details') as HTMLElement
    const facts = node.querySelector('.facts')?.textContent ?? ''
    expect(facts).toContain('value1')
    expect(facts).toContain('version3')
    expect(facts).toContain('created inApp')
    expect(node.querySelector('.d-head .tag')?.textContent).toBe('signal')
    expect(section(node, 'Subscribers').textContent).toContain('doubled')
    expect(section(node, 'Subscribers').textContent).toContain('<button> text')
    expect(section(node, 'Sources').textContent).toContain('Reads nothing')

    // Deeper, then back twice.
    click(button(section(node, 'Subscribers'), 'doubled'))
    await vi.waitFor(() =>
      expect(root.querySelector('.details h2')?.textContent).toBe('doubled'),
    )
    expect(section(root, 'Sources').textContent).toContain('count')
    click(button(root, '← Back'))
    await vi.waitFor(() =>
      expect(root.querySelector('.details h2')?.textContent).toBe('count'),
    )
    click(button(root, '← Back'))
    await vi.waitFor(() =>
      expect(root.querySelector('.details h2')?.textContent).toBe('App'),
    )
    expect(maybeButton(root, '← Back')).toBeUndefined()
    expect(explicitCalls(page.connection)).toEqual([])
  })

  it('opens the owner from a node, selecting it in the tree', async () => {
    const { root } = await openPanel()
    const details = await selectApp(root)
    click(button(section(details, 'Computations'), 'doubled'))
    await vi.waitFor(() =>
      expect(root.querySelector('.details h2')?.textContent).toBe('doubled'),
    )
    click(button(root.querySelector('.facts') as HTMLElement, 'App'))
    await vi.waitFor(() =>
      expect(root.querySelector('.details h2')?.textContent).toBe('App'),
    )
    expect(row(root, 'App').getAttribute('aria-selected')).toBe('true')
  })
})

describe('live values', () => {
  it('watches the nodes on screen and applies value updates with a flash', async () => {
    const { page, root } = await openPanel()
    const details = await selectApp(root)
    await vi.waitFor(() =>
      expect(page.connection.paramsOf('watch').at(-1)).toEqual({
        nodes: ['n1', 'n2', 'n3', 'n9'],
      }),
    )
    page.connection.emit('values', {
      n1: {
        id: 'n1',
        kernelId: 1,
        kind: 'state',
        name: 'count',
        value: { t: 'number', v: '7' },
        version: 4,
        editable: true,
      },
      unknown: { id: 'unknown', kernelId: 99, kind: 'state', name: 'x' },
    })
    const value = details.querySelector(
      '[data-node="n1"] .row-value',
    ) as HTMLElement
    expect(value.textContent).toBe('7')
    expect(value.className).toMatch(/flash-a/)
    // A second change restarts the animation with the other class.
    page.connection.emit('values', {
      n1: {
        id: 'n1',
        kernelId: 1,
        kind: 'state',
        name: 'count',
        value: { t: 'number', v: '8' },
        version: 5,
      },
    })
    expect(value.textContent).toBe('8')
    expect(value.className).toMatch(/flash-b/)
    await vi.waitFor(() => expect(value.className).not.toMatch(/flash/), {
      timeout: 2000,
    })
  })

  it('refreshes the tree and the open details once after tree.stale events', async () => {
    const { page, root } = await openPanel()
    await selectApp(root)
    click(row(root, 'App').querySelector('.t-tri') as Element)
    await vi.waitFor(() => row(root, 'Header'))
    page.connection.clearCalls()
    page.children.set('o2', [
      ...(page.children.get('o2') ?? []),
      {
        id: 'o6',
        kind: 'component',
        name: 'Footer',
        disposed: false,
        children: 0,
      },
    ])
    page.connection.emit('tree.stale')
    page.connection.emit('tree.stale')
    page.connection.emit('tree.stale')
    expect(page.connection.count('tree.roots')).toBe(0)
    await vi.waitFor(() => row(root, 'Footer'))
    expect(page.connection.count('tree.roots')).toBe(1)
    expect(page.connection.paramsOf('tree.children')).toEqual([
      { owner: 'r1', offset: 0, limit: 200, fold: true },
      { owner: 'o2', offset: 0, limit: 200, fold: true },
    ])
    expect(page.connection.paramsOf('owner.details')).toEqual([{ owner: 'o2' }])
  })

  it('drops a collected owner from the tree on refresh', async () => {
    const { page, root } = await openPanel()
    click(row(root, 'App').querySelector('.t-tri') as Element)
    await vi.waitFor(() => row(root, 'Header'))
    page.children.set(
      'o2',
      (page.children.get('o2') ?? []).filter((child) => child.id !== 'o4'),
    )
    page.connection.emit('overflow')
    await vi.waitFor(() =>
      expect(treeText(root).some((text) => text.includes('Header'))).toBe(
        false,
      ),
    )
  })

  it('pulls everything again after a new handshake', async () => {
    const { page, root } = await openPanel()
    await selectApp(root)
    page.connection.clearCalls()
    page.connection.setStatus({ kind: 'ready', hello: hello() })
    await vi.waitFor(() =>
      expect(page.connection.count('owner.details')).toBe(1),
    )
    expect(page.connection.count('tree.roots')).toBe(1)
    // The agent may have restarted with no watch set: it is sent again.
    await vi.waitFor(() => expect(page.connection.count('watch')).toBe(1))
    expect(row(root, 'App').getAttribute('aria-selected')).toBe('true')
  })
})

describe('element picker', () => {
  it('starts and stops picking from the toolbar, and resets on pick.stopped', async () => {
    const { page, root } = await openPanel()
    const toggle = button(root, 'Select an element in the page to inspect it')
    click(toggle)
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    click(toggle)
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(
      page.connection.calls
        .map((call) => call.method)
        .filter((method) => method.startsWith('pick')),
    ).toEqual(['pick.start', 'pick.stop'])
    click(toggle)
    page.connection.emit('pick.stopped')
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
  })

  it('selects the picked owner, opens the tree down to it, and marks its binding', async () => {
    const { page, root } = await openPanel()
    const index = 207
    page.connection.emit('picked', {
      element: '<td>',
      elementId: `row-${index}`,
      owner: rowId(index),
      bindings: [],
    })
    await vi.waitFor(() =>
      expect(row(root, `Row key=${index}`).getAttribute('aria-selected')).toBe(
        'true',
      ),
    )
    const tree = root.querySelector('[role="tree"]') as HTMLElement
    expect(tree.getAttribute('aria-activedescendant')).toBe(
      `tree-owner:${rowId(index)}`,
    )
    // Up through the folded branch to the loaded render root, then down by pages.
    expect(page.connection.paramsOf('owner.details')).toEqual([
      { owner: rowId(index) },
      { owner: rowId(index) },
      { owner: `b${index}` },
      { owner: 'o5' },
      { owner: 'o3' },
    ])
    expect(page.connection.paramsOf('tree.children')).toEqual(
      expect.arrayContaining([
        { owner: 'o5', offset: 0, limit: 200, fold: true },
        { owner: 'o5', offset: 200, limit: 200, fold: true },
      ]),
    )
    await vi.waitFor(() =>
      expect(root.querySelector('.details h2')?.textContent).toBe('Row'),
    )
    const binding = section(root, 'Bindings').querySelector(
      '.binding',
    ) as HTMLElement
    expect(binding.classList.contains('picked')).toBe(true)
  })

  it('says when the picked element is not part of a component', async () => {
    const { page, root } = await openPanel()
    page.connection.emit('picked', {
      element: '<div.ad>',
      elementId: 'e7',
      bindings: [],
    })
    expect(root.querySelector('.notice')?.textContent).toContain(
      '<div.ad> is not part of a Benos component.',
    )
    click(button(root, 'Dismiss'))
    expect(root.querySelector('.notice')).toBeNull()
  })
})

describe('failed requests', () => {
  it('shows an inline error for a collected owner and keeps working', async () => {
    const { page, root } = await openPanel()
    click(row(root, 'App').querySelector('.t-tri') as Element)
    await vi.waitFor(() => row(root, 'Header'))
    page.owners.clear()
    page.connection.handle('owner.details', (params) => {
      if (params.owner === 'o4') throw new Error('gone: o4')
      return createPage().connection.handlers.get('owner.details')?.(params)
    })
    click(row(root, 'Header'))
    await vi.waitFor(() =>
      expect(root.querySelector('.details [role="alert"]')?.textContent).toBe(
        'Could not load this owner: gone: o4',
      ),
    )
    click(row(root, 'App'))
    await vi.waitFor(() =>
      expect(root.querySelector('.details h2')?.textContent).toBe('App'),
    )
    expect(root.querySelector('.details [role="alert"]')).toBeNull()
  })

  it('shows a failed child page in the tree and retries it on click', async () => {
    const { page, root } = await openPanel()
    const original = page.connection.handlers.get('tree.children')
    page.connection.handle('tree.children', () => {
      throw new Error('gone: o2')
    })
    click(row(root, 'App').querySelector('.t-tri') as Element)
    await vi.waitFor(() => row(root, 'gone: o2'))
    if (original) page.connection.handle('tree.children', original)
    click(row(root, 'gone: o2'))
    await vi.waitFor(() => row(root, 'Header'))
  })

  it('shows a rejected write next to the signal', async () => {
    const { page, root } = await openPanel()
    const details = await selectApp(root)
    page.connection.handle('state.write', () => {
      throw new Error('Renderer-internal state is read-only')
    })
    const count = () => details.querySelector('[data-node="n1"]') as HTMLElement
    click(button(count(), 'Edit'))
    type(count().querySelector('input') as HTMLInputElement, '5')
    click(button(count(), 'Apply'))
    click(button(count(), 'Write'))
    await vi.waitFor(() =>
      expect(count().querySelector('[role="alert"]')?.textContent).toBe(
        'Renderer-internal state is read-only',
      ),
    )
    expect(count().textContent).toContain('count1v3')
    await settle()
  })

  it('reports a tree that cannot load', async () => {
    const page = createPage()
    page.connection.handle('tree.roots', () => {
      throw new Error('No Benos runtime on this page')
    })
    const root = mountPanel(page.connection)
    await vi.waitFor(() =>
      expect(root.querySelector('.tree-pane [role="alert"]')?.textContent).toBe(
        'Could not load the owner tree: No Benos runtime on this page',
      ),
    )
  })
})

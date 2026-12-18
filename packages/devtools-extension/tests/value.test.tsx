import { render } from '@benosjs/dom'
import type { Preview } from '@benosjs/devtools'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { preview as checkPreview } from '../src/panel/data.js'
import {
  createLocFormatter,
  editText,
  parseEditValue,
} from '../src/panel/format.js'
import { ValueView, type ValueActions } from '../src/panel/Value.js'
import {
  button,
  cleanup,
  click,
  openPanel,
  section,
  selectApp,
} from './harness.js'

const disposers: Array<() => void> = []
afterEach(() => {
  while (disposers.length) disposers.pop()?.()
  cleanup()
})

function show(
  preview: Preview,
  actions: Partial<ValueActions> = {},
): HTMLElement {
  const host = document.createElement('div')
  document.body.append(host)
  const all: ValueActions = {
    expand: () => Promise.reject(new Error('not expected')),
    ...actions,
  }
  disposers.push(
    render(() => <ValueView preview={preview} actions={all} />, host),
  )
  return host
}

const num = (v: string): Preview => ({ t: 'number', v })
const str = (v: string): Preview => ({ t: 'string', v })

describe('value previews', () => {
  it.each<[string, Preview, string, string]>([
    ['undefined', { t: 'undefined' }, 'undefined', 'v-null'],
    ['null', { t: 'null' }, 'null', 'v-null'],
    ['a boolean', { t: 'boolean', v: false }, 'false', 'v-keyword'],
    ['a number as given', num('-0'), '-0', 'v-number'],
    ['NaN', num('NaN'), 'NaN', 'v-number'],
    ['a bigint', { t: 'bigint', v: '12n' }, '12n', 'v-number'],
    [
      'a quoted string',
      str('easy white desk'),
      '"easy white desk"',
      'v-string',
    ],
    [
      'a cut string',
      { t: 'string', v: 'abc', length: 900 },
      '"abc…"',
      'v-string',
    ],
    ['a symbol', { t: 'symbol', v: 'Symbol(id)' }, 'Symbol(id)', 'v-symbol'],
    [
      'a function',
      { t: 'function', name: 'select', handle: 'v1' },
      'ƒ select',
      'v-function',
    ],
    ['a cycle', { t: 'cycle' }, '[cycle]', 'v-muted'],
    [
      'an unreadable value',
      { t: 'unreadable', reason: 'uninitialized' },
      '‹uninitialized›',
      'v-muted',
    ],
  ])('renders %s', (_, preview, text, tone) => {
    const host = show(preview)
    expect(host.textContent).toBe(text)
    expect(host.querySelector(`.${tone}`)).not.toBeNull()
  })

  it.each<[string, Preview, string]>([
    [
      'an array',
      {
        t: 'object',
        class: 'Array',
        handle: 'v1',
        size: 3,
        entries: [
          ['0', num('1')],
          ['1', str('two')],
          ['2', { t: 'object', class: 'Array', handle: 'v2', size: 0 }],
        ],
      },
      '▸Array(3) [1, "two", Array(0)]',
    ],
    [
      'a plain object, with more entries',
      {
        t: 'object',
        class: 'Object',
        handle: 'v1',
        entries: [
          ['id', num('7')],
          ['label', str('desk')],
        ],
        more: 4,
      },
      '▸{id: 7, label: "desk", …}',
    ],
    [
      'a class instance',
      { t: 'object', class: 'Point', handle: 'v1', entries: [['x', num('1')]] },
      '▸Point {x: 1}',
    ],
    [
      'a Map',
      {
        t: 'object',
        class: 'Map',
        handle: 'v1',
        size: 1,
        entries: [['k', { t: 'boolean', v: true }]],
      },
      '▸Map(1) {k => true}',
    ],
    [
      'a Set',
      {
        t: 'object',
        class: 'Set',
        handle: 'v1',
        size: 2,
        entries: [
          ['0', num('1')],
          ['1', num('2')],
        ],
      },
      '▸Set(2) {1, 2}',
    ],
    [
      'an empty object, which cannot open',
      { t: 'object', class: 'Object', handle: 'v1', entries: [] },
      '{}',
    ],
    [
      'a DOM node by its summary',
      {
        t: 'object',
        class: 'HTMLButtonElement',
        handle: 'v1',
        summary: '<button.remove>',
      },
      '<button.remove>',
    ],
    [
      'a nested object without entries',
      { t: 'object', class: 'Object', handle: 'v1' },
      '▸{…}',
    ],
  ])('renders %s compactly', (_, preview, text) => {
    expect(show(preview).textContent).toBe(text)
  })

  it('renders page strings as text, never as markup', () => {
    const host = show(str('<img src=x onerror="alert(1)"><b>bold</b>'))
    expect(host.querySelector('img')).toBeNull()
    expect(host.querySelector('b')).toBeNull()
    expect(host.textContent).toBe('"<img src=x onerror="alert(1)"><b>bold</b>"')
  })

  it('opens the next level through value.expand, and shows a failure inline', async () => {
    const expand = vi.fn(async (handle: string): Promise<Preview> => {
      if (handle === 'v-gone') throw new Error('gone: v-gone')
      return {
        t: 'object',
        class: 'Point',
        handle,
        entries: [
          ['x', num('3')],
          ['nested', { t: 'object', class: 'Object', handle: 'v-gone' }],
        ],
      }
    })
    const host = show(
      { t: 'object', class: 'Point', handle: 'v-point' },
      { expand },
    )
    expect(expand).not.toHaveBeenCalled()
    click(button(host, 'Expand value'))
    await vi.waitFor(() => expect(host.textContent).toContain('x: 3'))
    expect(expand).toHaveBeenCalledWith('v-point')
    // Collapsing and opening again does not ask twice.
    click(button(host, 'Collapse value'))
    click(button(host, 'Expand value'))
    expect(expand).toHaveBeenCalledTimes(1)
    const nested = [...host.querySelectorAll('button')].filter(
      (candidate) => candidate.getAttribute('aria-label') === 'Expand value',
    )[0]
    if (!nested) throw new Error('No nested triangle')
    click(nested)
    await vi.waitFor(() =>
      expect(host.querySelector('.inline-error')?.textContent).toBe(
        'gone: v-gone',
      ),
    )
  })

  it('opens an accessor-valued function as a node link', () => {
    const openNode = vi.fn()
    const host = show(
      { t: 'function', name: 'count', handle: 'v1', node: 'n1' },
      { openNode },
    )
    click(button(host, 'ƒ count'))
    expect(openNode).toHaveBeenCalledWith('n1')
  })

  it('offers Invoke for a nested getter, only with an invoke action', async () => {
    const preview: Preview = {
      t: 'object',
      class: 'Store',
      handle: 'v-store',
      entries: [['total', { t: 'getter', name: 'total' }]],
    }
    expect(show(preview).textContent).toBe('▸Store {total: (…)}')
    const invoke = vi.fn(async (): Promise<Preview> => num('99'))
    const host = show(preview, { invoke })
    click(button(host, 'Expand value'))
    expect(invoke).not.toHaveBeenCalled()
    click(button(host, 'Invoke'))
    await vi.waitFor(() => expect(host.textContent).toContain('total: 99'))
    expect(invoke).toHaveBeenCalledWith({ handle: 'v-store', path: ['total'] })
  })

  it('expands a prop through the panel connection', async () => {
    const { page, root } = await openPanel()
    const details = await selectApp(root)
    const props = section(details, 'Props')
    click(button(props, 'Expand value'))
    expect(props.textContent).toContain('mode: "fast"')
    // `inner` arrived without entries: opening it asks the agent.
    const inner = [...props.querySelectorAll('button')].filter(
      (candidate) => candidate.getAttribute('aria-label') === 'Expand value',
    )[0]
    if (!inner) throw new Error('No nested triangle')
    click(inner)
    await vi.waitFor(() => expect(props.textContent).toContain('x: 3'))
    expect(page.connection.paramsOf('value.expand')).toEqual([
      { handle: 'v-inner', path: [] },
    ])
  })
})

describe('checking agent data', () => {
  it('replaces malformed previews instead of failing', () => {
    expect(checkPreview(null)).toEqual({
      t: 'unreadable',
      reason: 'invalid preview',
    })
    expect(checkPreview({ t: 'html', v: '<b>' })).toEqual({
      t: 'unreadable',
      reason: 'unknown preview',
    })
    expect(
      checkPreview({
        t: 'object',
        class: 7,
        handle: 'h',
        entries: [['a', { t: 'number', v: 1 }], 'junk'],
      }),
    ).toEqual({
      t: 'object',
      class: '7',
      handle: 'h',
      entries: [['a', { t: 'number', v: '1' }]],
    })
  })
})

describe('editing and locations', () => {
  it.each<[string, { ok: boolean; value?: unknown }]>([
    ['42', { ok: true, value: 42 }],
    ['"text"', { ok: true, value: 'text' }],
    ['{"a": [1, null]}', { ok: true, value: { a: [1, null] } }],
    ['undefined', { ok: true, value: undefined }],
    ["{a: 'x'}", { ok: false }],
    ['', { ok: false }],
    ['text', { ok: false }],
  ])('parses %j', (text, expected) => {
    const parsed = parseEditValue(text)
    expect(parsed.ok).toBe(expected.ok)
    if (parsed.ok && expected.ok) expect(parsed.value).toEqual(expected.value)
  })

  it('starts Edit from the current value when the preview holds all of it', () => {
    expect(editText(num('3'))).toBe('3')
    expect(editText(num('NaN'))).toBe('')
    expect(editText(str('a "b"'))).toBe('"a \\"b\\""')
    expect(editText({ t: 'string', v: 'cut', length: 500 })).toBe('')
    expect(editText({ t: 'undefined' })).toBe('undefined')
    expect(
      editText({
        t: 'object',
        class: 'Array',
        handle: 'v',
        entries: [
          ['0', num('1')],
          [
            '1',
            {
              t: 'object',
              class: 'Object',
              handle: 'w',
              entries: [['ok', { t: 'boolean', v: true }]],
            },
          ],
        ],
      }),
    ).toBe('[1,{"ok":true}]')
    expect(
      editText({ t: 'object', class: 'Map', handle: 'v', entries: [] }),
    ).toBe('')
  })

  it('shortens locations to the directory they all share', () => {
    const locs = createLocFormatter()
    locs.see('/repo/src/components/Row.tsx:4:5')
    expect(locs.format('/repo/src/components/Row.tsx:4:5')).toBe('Row.tsx:4:5')
    locs.see('/repo/src/App.tsx:1:1')
    expect(locs.format('/repo/src/components/Row.tsx:4:5')).toBe(
      'components/Row.tsx:4:5',
    )
    expect(locs.format('/repo/src/App.tsx:1:1')).toBe('App.tsx:1:1')
    expect(locs.format('/elsewhere/x.ts:1:1')).toBe('/elsewhere/x.ts:1:1')
  })
})

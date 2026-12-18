// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import {
  ENTRY_LIMIT,
  STRING_LIMIT,
  follow,
  preview,
  type PreviewContext,
} from '../src/preview.js'
import type { Preview } from '../src/protocol.js'

function context(nodes = new Map<unknown, string>()): PreviewContext {
  const handles = new Map<object, string>()
  return {
    handle(value) {
      let handle = handles.get(value)
      if (!handle) handles.set(value, (handle = `v${handles.size + 1}`))
      return handle
    },
    nodeId: (value) => nodes.get(value),
  }
}

const show = (value: unknown, depth = 1): Preview =>
  preview(value, context(), depth)

describe('previews of primitives', () => {
  it.each<[string, unknown, Preview]>([
    ['undefined', undefined, { t: 'undefined' }],
    ['null', null, { t: 'null' }],
    ['true', true, { t: 'boolean', v: true }],
    ['a number', 1.5, { t: 'number', v: '1.5' }],
    ['NaN', Number.NaN, { t: 'number', v: 'NaN' }],
    ['-0', -0, { t: 'number', v: '-0' }],
    ['Infinity', Number.POSITIVE_INFINITY, { t: 'number', v: 'Infinity' }],
    ['a bigint', 12n, { t: 'bigint', v: '12n' }],
    ['a symbol', Symbol('id'), { t: 'symbol', v: 'Symbol(id)' }],
    ['a string', 'hi', { t: 'string', v: 'hi' }],
  ])('%s', (_name, value, expected) => {
    expect(show(value)).toEqual(expected)
  })

  it('truncates long strings and keeps their length', () => {
    const value = 'x'.repeat(STRING_LIMIT + 5)
    expect(show(value)).toEqual({
      t: 'string',
      v: 'x'.repeat(STRING_LIMIT),
      length: STRING_LIMIT + 5,
    })
  })
})

describe('previews of objects', () => {
  it('lists own data properties and never invokes a getter', () => {
    const getter = vi.fn(() => 1)
    const value = {
      a: 1,
      get b() {
        return getter()
      },
    }
    expect(show(value)).toMatchObject({
      t: 'object',
      class: 'Object',
      entries: [
        ['a', { t: 'number', v: '1' }],
        ['b', { t: 'getter', name: 'b' }],
      ],
    })
    expect(getter).not.toHaveBeenCalled()
  })

  it('summarizes nested objects at depth 1 and detects cycles deeper', () => {
    const value: Record<string, unknown> = { inner: { x: 1 } }
    value.self = value
    const shallow = show(value) as Extract<Preview, { t: 'object' }>
    expect(shallow.entries?.[0]?.[1]).toMatchObject({
      t: 'object',
      class: 'Object',
    })
    expect(shallow.entries?.[0]?.[1]).not.toHaveProperty('entries')
    const deep = show(value, 2) as Extract<Preview, { t: 'object' }>
    expect(deep.entries?.find(([key]) => key === 'self')?.[1]).toEqual({
      t: 'cycle',
    })
  })

  it('caps entries of a 10,000-element array', () => {
    const value = Array.from({ length: 10_000 }, (_, index) => index)
    const result = show(value) as Extract<Preview, { t: 'object' }>
    expect(result.class).toBe('Array')
    expect(result.size).toBe(10_000)
    expect(result.entries).toHaveLength(ENTRY_LIMIT)
    expect(result.more).toBe(10_000 - ENTRY_LIMIT)
  })

  it('reads Map and Set entries through the built-in iterators', () => {
    const map = new Map<unknown, unknown>([
      ['a', 1],
      [2, 'b'],
    ])
    map.entries = () => {
      throw new Error('user iterator called')
    }
    expect(show(map)).toMatchObject({
      class: 'Map',
      size: 2,
      entries: [
        ['a', { t: 'number', v: '1' }],
        ['2', { t: 'string', v: 'b' }],
      ],
    })
    expect(show(new Set(['x']))).toMatchObject({
      class: 'Set',
      size: 1,
      entries: [['0', { t: 'string', v: 'x' }]],
    })
  })

  it('summarizes dates, errors, regular expressions, promises, and DOM nodes', () => {
    expect(show(new Date(0))).toMatchObject({
      summary: '1970-01-01T00:00:00.000Z',
    })
    expect(show(new Date(Number.NaN))).toMatchObject({
      summary: 'Invalid Date',
    })
    expect(show(new TypeError('bad'))).toMatchObject({
      summary: 'TypeError: bad',
    })
    expect(show(/a+/g)).toMatchObject({ summary: '/a+/g' })
    expect(show(Promise.resolve(1))).toMatchObject({ summary: 'Promise' })
    const button = document.createElement('button')
    button.id = 'go'
    button.className = 'primary large'
    expect(show(button)).toMatchObject({ summary: '<button#go.primary.large>' })
    expect(show(document.createTextNode('hi'))).toMatchObject({
      summary: '#text "hi"',
    })
  })

  it('names class instances and null-prototype objects', () => {
    class Point {
      x = 1
    }
    expect(show(new Point())).toMatchObject({ class: 'Point' })
    expect(show(Object.create(null))).toMatchObject({ class: 'Object' })
  })

  it('links a Benos accessor to its node', () => {
    const read = (): number => 1
    const result = preview(read, context(new Map([[read, 'n7']])))
    expect(result).toMatchObject({ t: 'function', name: 'read', node: 'n7' })
  })
})

describe('following a path', () => {
  it('walks data properties, Map keys, and Set positions', () => {
    const value = {
      list: [{ name: 'a' }],
      map: new Map([[1, { deep: true }]]),
      set: new Set(['s']),
    }
    expect(follow(value, ['list', '0', 'name'])).toEqual({
      found: true,
      value: 'a',
    })
    expect(follow(value, ['map', '1', 'deep'])).toEqual({
      found: true,
      value: true,
    })
    expect(follow(value, ['set', '0'])).toEqual({ found: true, value: 's' })
  })

  it('stops at a getter instead of invoking it', () => {
    const getter = vi.fn(() => ({}))
    const value = {
      get lazy() {
        return getter()
      },
    }
    expect(follow(value, ['lazy'])).toEqual({
      found: false,
      reason: 'lazy is a getter',
    })
    expect(getter).not.toHaveBeenCalled()
  })
})

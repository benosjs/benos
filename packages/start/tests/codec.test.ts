import { describe, expect, it } from 'vitest'
import { decode, encode, scriptSafe } from '../src/codec.js'

describe('wire codec', () => {
  it('round-trips the values JSON drops or changes', () => {
    const value = {
      missing: undefined,
      when: new Date('2026-12-11T12:00:00Z'),
      invalid: new Date(NaN),
      map: new Map<unknown, unknown>([
        ['a', 1],
        [2, new Set([3])],
      ]),
      set: new Set(['x', 'y']),
      big: 12345678901234567890n,
      numbers: [NaN, Infinity, -Infinity, -0, 1.5],
      nested: [{ deep: [undefined, null] }],
      tagged: { $t: 'D', v: 'not a date' },
    }
    const back = decode<typeof value>(encode(value))
    expect(back).toEqual(value)
    expect('missing' in back).toBe(true)
    expect(back.when).toBeInstanceOf(Date)
    expect(Number.isNaN(back.invalid.getTime())).toBe(true)
    expect(Object.is(back.numbers[3], -0)).toBe(true)
    expect(back.tagged).toEqual({ $t: 'D', v: 'not a date' })
  })

  it('rejects values the browser could not rebuild, naming the path', () => {
    class Point {
      x = 1
    }
    expect(() => encode({ list: [new Point()] })).toThrow(
      /Point instance at \$\.list\[0\]/,
    )
    expect(() => encode({ f: () => 1 })).toThrow(/function at \$\.f/)
    expect(() => encode({ s: Symbol('x') })).toThrow(/symbol/)
    const cycle: Record<string, unknown> = {}
    cycle.self = cycle
    expect(() => encode(cycle)).toThrow(/cycle at \$\.self/)
  })

  it('allows the same object twice when it is not a cycle', () => {
    const shared = { n: 1 }
    expect(decode(encode([shared, shared]))).toEqual([{ n: 1 }, { n: 1 }])
  })

  it('keeps __proto__ keys as data', () => {
    const back = decode<Record<string, unknown>>(
      '{"__proto__":{"polluted":true}}',
    )
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(Object.getPrototypeOf(back)).toBe(Object.prototype)
    expect(Object.hasOwn(back, '__proto__')).toBe(true)
  })

  it('makes JSON inert inside a script element', () => {
    const text = scriptSafe(
      encode({ html: '</script><script>alert(1)</script> ' }),
    )
    expect(text).not.toContain('</script')
    expect(text).not.toContain(' ')
    expect(decode(text)).toEqual({
      html: '</script><script>alert(1)</script> ',
    })
  })
})

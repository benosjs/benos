import { describe, expect, it } from 'vitest'
import { createCookies, parseCookies, serializeCookie } from '../src/cookies.js'
import { session, sign, unsign } from '../src/session.js'

/** The value, or a thrown error when it is missing. */
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('Expected a value')
  return value
}

describe('cookies', () => {
  it('parses a Cookie header, keeping the first of duplicate names', () => {
    expect(parseCookies('a=1; b="two"; a=3; c=%E2%9C%93; bad=%E0')).toEqual({
      a: '1',
      b: 'two',
      c: '✓',
      bad: '%E0',
    })
    expect(parseCookies(null)).toEqual({})
  })

  it('serializes with secure defaults', () => {
    expect(serializeCookie('id', 'a b', {})).toBe(
      'id=a%20b; Path=/; HttpOnly; SameSite=Lax',
    )
    expect(
      serializeCookie('id', 'x', {
        maxAge: 60.7,
        domain: 'example.com',
        secure: true,
        httpOnly: false,
        sameSite: 'strict',
        partitioned: true,
      }),
    ).toBe(
      'id=x; Max-Age=60; Domain=example.com; Path=/; Secure; SameSite=Strict; Partitioned',
    )
    expect(() => serializeCookie('bad name', 'x', {})).toThrow(
      /Invalid cookie name/,
    )
    expect(() => serializeCookie('id', 'x', { path: '/;x' })).toThrow(
      /Invalid cookie path/,
    )
    expect(() => serializeCookie('id', 'x', { domain: 'a;b' })).toThrow(
      /Invalid cookie domain/,
    )
  })

  it('queues Set-Cookie headers and sees its own writes; Secure on https', () => {
    const request = new Request('https://example.com/', {
      headers: { cookie: 'a=1; b=2' },
    })
    const cookies = createCookies(request, new URL(request.url))
    cookies.set('a', 'changed')
    cookies.delete('b')
    expect(cookies.get('a')).toBe('changed')
    expect(cookies.get('b')).toBeUndefined()
    expect(cookies.getAll()).toEqual({ a: 'changed' })
    const headers = cookies.headers()
    expect(headers[0]).toBe('a=changed; Path=/; HttpOnly; Secure; SameSite=Lax')
    expect(headers[1]).toMatch(
      /^b=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=\/; HttpOnly; Secure/,
    )
  })
})

describe('signed sessions', () => {
  const secret = 'a'.repeat(32)

  it('signs and verifies, rejecting tampering and unknown secrets', async () => {
    const signed = await sign('{"user":1}', secret)
    expect(await unsign(signed, [secret])).toBe('{"user":1}')
    expect(await unsign(signed, ['b'.repeat(32), secret])).toBe('{"user":1}')
    expect(await unsign(signed, ['b'.repeat(32)])).toBeNull()
    const [payload, signature] = signed.split('.')
    const forged = Buffer.from('{"user":2}').toString('base64url')
    expect(await unsign(`${forged}.${signature}`, [secret])).toBeNull()
    expect(await unsign(`${payload}.${signature}x`, [secret])).toBeNull()
    expect(await unsign('garbage', [secret])).toBeNull()
  })

  it('needs a long secret', () => {
    expect(() => session({ secret: 'short' })).toThrow(/32 characters/)
  })

  it('keeps data in a signed cookie across requests and ends on destroy', async () => {
    const middleware = session<{ user: string }>({ secret })
    const run = async (
      cookie: string | undefined,
      act: (s: {
        data: { user?: string }
        set(d: { user: string }): void
        destroy(): void
      }) => void,
    ) => {
      const request = new Request(
        'http://example.com/',
        cookie ? { headers: { cookie } } : {},
      )
      const cookies = createCookies(request, new URL(request.url))
      const event = { cookies, locals: {} as Record<string, unknown> }
      await middleware(event as never, async () => {
        act(event.locals.session as never)
        return new Response('ok')
      })
      return cookies.headers()
    }
    const set = await run(undefined, (s) => {
      expect(s.data).toEqual({})
      s.set({ user: 'ada' })
    })
    expect(set[0]).toMatch(
      /^benos_session=[^;]+; Max-Age=604800; Path=\/; HttpOnly; SameSite=Lax$/,
    )
    const cookie = must(must(set[0]).split(';')[0])
    const untouched = await run(cookie, (s) =>
      expect(s.data).toEqual({ user: 'ada' }),
    )
    expect(untouched).toEqual([])
    const tampered = cookie.replace(
      /=(.)/,
      (_, c: string) => `=${c === 'A' ? 'B' : 'A'}`,
    )
    await run(tampered, (s) => expect(s.data).toEqual({}))
    const ended = await run(cookie, (s) => s.destroy())
    expect(ended[0]).toMatch(/^benos_session=; Max-Age=0/)
  })
})

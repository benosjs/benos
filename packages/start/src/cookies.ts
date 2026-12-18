import type { CookieOptions, Cookies } from './index.js'

const TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/

export function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {}
  if (!header) return out
  for (const part of header.split(';')) {
    const at = part.indexOf('=')
    if (at < 0) continue
    const name = part.slice(0, at).trim()
    if (!name || name === '__proto__' || Object.hasOwn(out, name)) continue
    let value = part.slice(at + 1).trim()
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1)
    try {
      out[name] = decodeURIComponent(value)
    } catch {
      out[name] = value
    }
  }
  return out
}

export function serializeCookie(
  name: string,
  value: string,
  options: CookieOptions,
): string {
  if (!TOKEN.test(name)) throw new TypeError(`Invalid cookie name: ${name}`)
  let out = `${name}=${encodeURIComponent(value)}`
  if (options.maxAge !== undefined) {
    if (!Number.isFinite(options.maxAge))
      throw new TypeError('Cookie maxAge must be finite')
    out += `; Max-Age=${Math.floor(options.maxAge)}`
  }
  if (options.expires) out += `; Expires=${options.expires.toUTCString()}`
  if (options.domain) {
    if (!/^[A-Za-z0-9.-]+$/.test(options.domain))
      throw new TypeError(`Invalid cookie domain: ${options.domain}`)
    out += `; Domain=${options.domain}`
  }
  const path = options.path ?? '/'
  if (/[;\r\n]/.test(path)) throw new TypeError(`Invalid cookie path: ${path}`)
  out += `; Path=${path}`
  if (options.httpOnly ?? true) out += '; HttpOnly'
  if (options.secure) out += '; Secure'
  const sameSite = options.sameSite ?? 'lax'
  out += `; SameSite=${sameSite.charAt(0).toUpperCase()}${sameSite.slice(1)}`
  if (options.partitioned) out += '; Partitioned'
  return out
}

/**
 * The cookies of one request. Writes are visible to later `get` calls in the
 * same request and are sent as `Set-Cookie` headers on the response.
 * Defaults are secure: `Path=/`, `HttpOnly`, `SameSite=Lax`, and `Secure`
 * when the request came over https.
 */
export function createCookies(
  request: Request,
  url: URL,
): Cookies & { headers(): string[] } {
  const values = new Map(
    Object.entries(parseCookies(request.headers.get('cookie'))),
  )
  const outgoing = new Map<string, string>()
  const secureDefault = url.protocol === 'https:'
  return {
    get: (name) => values.get(name),
    getAll: () => Object.fromEntries(values),
    set(name, value, options = {}) {
      const secure =
        options.secure ?? (secureDefault || options.sameSite === 'none')
      outgoing.set(
        `${name};${options.path ?? '/'};${options.domain ?? ''}`,
        serializeCookie(name, value, { ...options, secure }),
      )
      values.set(name, value)
    },
    delete(name, options = {}) {
      outgoing.set(
        `${name};${options.path ?? '/'};${options.domain ?? ''}`,
        serializeCookie(name, '', {
          ...options,
          maxAge: 0,
          expires: new Date(0),
          secure: secureDefault,
        }),
      )
      values.delete(name)
    },
    headers: () => [...outgoing.values()],
  }
}

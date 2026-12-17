import type { CookieOptions } from './index.js'
import type { Middleware } from './server.js'

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null
  try {
    const binary = atob(
      text.replace(/-/g, '+').replace(/_/g, '/') +
        '='.repeat((4 - (text.length % 4)) % 4),
    )
    const out = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

const keys = new Map<string, Promise<CryptoKey>>()
function hmacKey(secret: string): Promise<CryptoKey> {
  let key = keys.get(secret)
  if (!key) {
    key = crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign', 'verify'],
    )
    keys.set(secret, key)
  }
  return key
}

/** `payload.signature`, both base64url; the signature is HMAC-SHA-256 over the payload text. */
export async function sign(value: string, secret: string): Promise<string> {
  const payload = toBase64Url(encoder.encode(value))
  const signature = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(secret),
    encoder.encode(payload),
  )
  return `${payload}.${toBase64Url(new Uint8Array(signature))}`
}

/** The signed value, or `null` when the signature does not verify under any of the secrets. */
export async function unsign(
  signed: string,
  secrets: readonly string[],
): Promise<string | null> {
  const at = signed.lastIndexOf('.')
  if (at <= 0) return null
  const payload = signed.slice(0, at)
  const signature = fromBase64Url(signed.slice(at + 1))
  const bytes = fromBase64Url(payload)
  if (!signature || !bytes) return null
  for (const secret of secrets) {
    // `verify` compares in constant time.
    const valid = await crypto.subtle.verify(
      'HMAC',
      await hmacKey(secret),
      signature as Uint8Array<ArrayBuffer>,
      encoder.encode(payload),
    )
    if (valid) return decoder.decode(bytes)
  }
  return null
}

export interface Session<T extends object> {
  /** The session data; `{}` for a new session. */
  readonly data: Readonly<Partial<T>>
  /** Replaces the data; the cookie is written with the response. */
  set(data: Partial<T>): void
  /** Merges into the data. */
  update(data: Partial<T>): void
  /** Ends the session: the cookie is deleted. */
  destroy(): void
}

export interface SessionOptions {
  /**
   * The signing secret (at least 32 characters). Pass an array to rotate:
   * the first signs, all verify.
   */
  secret: string | readonly string[]
  /** Cookie name; default `benos_session`. */
  cookie?: string
  /** Lifetime in seconds; default 7 days. */
  maxAge?: number
  cookieOptions?: Omit<CookieOptions, 'maxAge' | 'expires' | 'httpOnly'>
}

/**
 * Middleware keeping `event.locals.session` in a signed cookie. The data is
 * readable by the client (base64url JSON) but cannot be changed without the
 * secret; keep secrets out of it. The cookie is `HttpOnly`, `SameSite=Lax`,
 * and `Secure` on https.
 */
export function session<T extends object = Record<string, unknown>>(
  options: SessionOptions,
): Middleware {
  const secrets =
    typeof options.secret === 'string' ? [options.secret] : options.secret
  const signing = secrets[0]
  if (!signing || secrets.some((secret) => secret.length < 32))
    throw new Error('session() needs a secret of at least 32 characters')
  const name = options.cookie ?? 'benos_session'
  const maxAge = options.maxAge ?? 60 * 60 * 24 * 7
  return async (event, next) => {
    let data: Partial<T> = {}
    const raw = event.cookies.get(name)
    if (raw) {
      const verified = await unsign(raw, secrets)
      if (verified !== null) {
        try {
          const parsed = JSON.parse(verified) as { d: Partial<T>; e: number }
          if (parsed && typeof parsed === 'object' && parsed.e > Date.now())
            data = parsed.d
        } catch {
          // A malformed payload is treated as no session.
        }
      }
    }
    let state = 'clean' as 'clean' | 'dirty' | 'destroyed'
    const handle: Session<T> = {
      get data() {
        return data
      },
      set(next) {
        data = { ...next }
        state = 'dirty'
      },
      update(next) {
        data = { ...data, ...next }
        state = 'dirty'
      },
      destroy() {
        data = {}
        state = 'destroyed'
      },
    }
    ;(event.locals as Record<string, unknown>).session = handle
    const response = await next()
    if (state === 'dirty')
      event.cookies.set(
        name,
        await sign(
          JSON.stringify({ d: data, e: Date.now() + maxAge * 1000 }),
          signing,
        ),
        { ...options.cookieOptions, maxAge, httpOnly: true },
      )
    else if (state === 'destroyed')
      event.cookies.delete(name, options.cookieOptions)
    return response
  }
}

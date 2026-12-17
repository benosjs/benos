/**
 * `@benosjs/start/node`: runs a Benos Start handler on `node:http` (which
 * Bun also provides): Node requests become Web `Request`s, responses stream
 * back, and the client build's files (prerendered pages included) are
 * served before the handler.
 */
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import type { Platform } from './index.js'
import type { Handler } from './server.js'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
}

/** The content type for a file name. */
export function contentType(file: string): string {
  return TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream'
}

export interface NodeRequestOptions {
  /** The public origin, such as `https://example.com`; default from the Host header. */
  origin?: string
  /** Trust `X-Forwarded-Proto` and `X-Forwarded-Host` (behind a proxy you control). */
  trustProxy?: boolean
}

/** A Web `Request` for a Node request; the body streams. */
export function toRequest(
  incoming: IncomingMessage,
  options: NodeRequestOptions = {},
  signal?: AbortSignal,
): Request {
  const header = (name: string): string | undefined => {
    const value = incoming.headers[name]
    return Array.isArray(value) ? value[0] : value
  }
  let origin = options.origin
  if (!origin) {
    const encrypted = (incoming.socket as { encrypted?: boolean }).encrypted
    const protocol =
      (options.trustProxy &&
        header('x-forwarded-proto')?.split(',')[0]?.trim()) ||
      (encrypted ? 'https' : 'http')
    const host =
      (options.trustProxy && header('x-forwarded-host')) ||
      header('host') ||
      'localhost'
    origin = `${protocol}://${host}`
  }
  const headers = new Headers()
  for (const [name, value] of Object.entries(incoming.headers)) {
    if (value === undefined || name.startsWith(':')) continue
    if (Array.isArray(value))
      for (const item of value) headers.append(name, item)
    else headers.set(name, value)
  }
  const method = incoming.method ?? 'GET'
  const init: RequestInit & { duplex?: 'half' } = { method, headers }
  if (signal) init.signal = signal
  if (method !== 'GET' && method !== 'HEAD') {
    init.body = Readable.toWeb(
      incoming,
    ) as unknown as ReadableStream<Uint8Array>
    init.duplex = 'half'
  }
  return new Request(new URL(incoming.url ?? '/', origin), init)
}

/** Writes a Web `Response` to a Node response, streaming the body. */
export async function sendResponse(
  outgoing: ServerResponse,
  response: Response,
): Promise<void> {
  const headers: Record<string, string | string[]> = {}
  for (const [name, value] of response.headers) {
    if (name === 'set-cookie') continue
    headers[name] = value
  }
  const cookies = response.headers.getSetCookie()
  if (cookies.length) headers['set-cookie'] = cookies
  outgoing.writeHead(response.status, headers)
  if (!response.body) {
    outgoing.end()
    return
  }
  const reader = response.body.getReader()
  outgoing.on('close', () => void reader.cancel().catch(() => undefined))
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    // Respect backpressure.
    if (!outgoing.write(value))
      await new Promise<void>((done) => outgoing.once('drain', done))
  }
  outgoing.end()
}

/**
 * Finds the file for a URL path under `root`: the file itself, or a
 * prerendered page's `index.html`. Never leaves `root`.
 */
export async function staticFile(
  root: string,
  pathname: string,
): Promise<string | null> {
  let decoded: string
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }
  if (decoded.includes('\0')) return null
  const base = resolve(root)
  const candidates = decoded.endsWith('/')
    ? [join(base, decoded, 'index.html')]
    : [join(base, decoded), join(base, decoded, 'index.html')]
  for (const candidate of candidates) {
    if (candidate !== base && !candidate.startsWith(base + sep)) continue
    try {
      const info = await stat(candidate)
      if (info.isFile()) return candidate
    } catch {
      // Not there.
    }
  }
  return null
}

export interface NodeListenerOptions extends NodeRequestOptions {
  /** The client build directory to serve files from. */
  client?: string
  /** Extra platform values passed to the handler. */
  platform?: Platform
}

/** A `node:http` request listener: static files first, then the handler. */
export function nodeListener(
  handler: Handler,
  options: NodeListenerOptions = {},
): (incoming: IncomingMessage, outgoing: ServerResponse) => void {
  return (incoming, outgoing) => {
    void (async () => {
      const method = incoming.method ?? 'GET'
      const pathname = (incoming.url ?? '/').split('?', 1)[0] ?? '/'
      if (options.client && (method === 'GET' || method === 'HEAD')) {
        const file = await staticFile(options.client, pathname)
        if (file) {
          const immutable = pathname.startsWith('/assets/')
          outgoing.writeHead(200, {
            'content-type': contentType(file),
            'cache-control': immutable
              ? 'public, max-age=31536000, immutable'
              : 'public, max-age=0, must-revalidate',
          })
          if (method === 'HEAD') outgoing.end()
          else createReadStream(file).pipe(outgoing)
          return
        }
      }
      const controller = new AbortController()
      outgoing.on('close', () => {
        if (!outgoing.writableFinished) controller.abort()
      })
      try {
        const response = await handler(
          toRequest(incoming, options, controller.signal),
          options.platform ?? {},
        )
        await sendResponse(outgoing, response)
      } catch (error) {
        if (controller.signal.aborted) return
        console.error(error)
        if (!outgoing.headersSent)
          outgoing.writeHead(500, {
            'content-type': 'text/plain; charset=utf-8',
          })
        outgoing.end('Internal error')
      }
    })()
  }
}

export interface ServeOptions extends NodeListenerOptions {
  /** Default `PORT` or 3000. */
  port?: number
  /** Default `HOST` or `0.0.0.0`. */
  host?: string
}

/** Starts a `node:http` server for the handler. */
export function serve(
  handler: Handler,
  options: ServeOptions = {},
): Promise<Server> {
  const port =
    options.port ??
    (process.env.PORT !== undefined && process.env.PORT !== ''
      ? Number(process.env.PORT)
      : 3000)
  const host = options.host ?? process.env.HOST ?? '0.0.0.0'
  const server = createServer(nodeListener(handler, options))
  return new Promise((done, fail) => {
    server.once('error', fail)
    server.listen(port, host, () => {
      server.off('error', fail)
      done(server)
    })
  })
}

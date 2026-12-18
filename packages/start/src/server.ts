/**
 * `@benosjs/start/server`: the Web `Request → Response` handler. It routes a
 * request to a page render, the loader data endpoint, a server function, or a
 * route action, after the CSRF check and the app's middleware, and adds
 * cookies on the way out.
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import { jsx } from '@benosjs/dom'
import { memoryHistory, RouterOutlet } from '@benosjs/router'
import type { Router, RouterHistory } from '@benosjs/router'
import { renderToStream, renderToString } from '@benosjs/server'
import {
  decode,
  encode,
  escapeAttribute,
  escapeText,
  scriptSafe,
  toWireValue,
} from './codec.js'
import { createCookies } from './cookies.js'
import { renderHeadTags } from './head.js'
import type {
  Cookies,
  HeadInput,
  Locals,
  Platform,
  RequestEvent,
} from './index.js'
import { createMatcher, type PageEntry, type PageMatch } from './match.js'
import { DATA_PREFIX, DATA_SUFFIX, PRERENDER_HEADER } from './paths.js'
import { REPLAY_SCRIPT } from './replay.js'
import {
  CSRF_COOKIE,
  CSRF_FIELD,
  CSRF_HEADER,
  DEFAULT_HEAD,
  errorStatus,
  isFailure,
  isRedirect,
  isStartError,
  resolveHead,
  setEventHook,
  StartError,
  type EventHookValue,
  type IslandRecord,
  type Redirect,
} from './shared.js'

export { session, sign, unsign } from './session.js'
export type { Session, SessionOptions } from './session.js'
export { parseCookies, serializeCookie } from './cookies.js'
export { formatPattern } from './match.js'
export { dataPath, PRERENDER_HEADER, prerenderPaths } from './paths.js'
export type { PageEntry } from './match.js'

// ---------------------------------------------------------------- app shape

/** What a route module may export. */
export interface RouteModule {
  default?: (props: never) => unknown
  loader?: (event: never) => unknown
  head?:
    | HeadInput
    | ((input: { params: Record<string, string>; data: unknown }) => HeadInput)
  actions?: Record<string, (event: never) => unknown>
  prerender?: boolean
  entries?: () =>
    | readonly Record<string, string>[]
    | Promise<readonly Record<string, string>[]>
  revalidate?: number
  islands?: boolean
}

export interface AssetList {
  js: readonly string[]
  css: readonly string[]
}

/** URLs the document links, from the client build's manifest (or the dev server). */
export interface Assets {
  /** The client entry script. */
  entry: string
  /** Scripts the entry statically imports, preloaded. */
  preload: readonly string[]
  /** Stylesheets of the entry. */
  css: readonly string[]
  /** Per route id: its chunk, the chunks it imports, and its stylesheets. */
  routes: Readonly<Record<string, AssetList>>
  /** The islands entry, when the app has islands. */
  islandsEntry?: string
  islandsPreload?: readonly string[]
  /** Per island id. */
  islands?: Readonly<Record<string, AssetList>>
  /** Extra head markup (the dev server's client script). */
  headExtra?: string
}

/** The generated app manifest `createHandler` receives. */
export interface StartApp {
  pages: readonly PageEntry[]
  modules: Readonly<Record<string, () => Promise<RouteModule>>>
  createRouter(history: RouterHistory, context: unknown): Router
  middleware?: Middleware | readonly Middleware[]
  functions?: Readonly<Record<string, () => Promise<unknown>>>
  assets: Assets
  dev?: boolean
  lang?: string
  csrf?: CsrfOptions | false
}

export interface CsrfOptions {
  /** Origins besides the request's own that may post, such as `https://admin.example.com`. */
  trustedOrigins?: readonly string[]
}

export type Middleware = (
  event: RequestEvent,
  next: () => Promise<Response>,
) => Response | Promise<Response>

/** Types a middleware function or a list of them. */
export function defineMiddleware<M extends Middleware | readonly Middleware[]>(
  middleware: M,
): M {
  return middleware
}

// ---------------------------------------------------------------- events

interface LoaderRecord {
  d?: unknown
  e?: ErrorInfo
}
interface ErrorInfo {
  status: number
  message: string
}

/** The handler's per-request state behind the public `RequestEvent`. */
export interface InternalEvent extends RequestEvent, EventHookValue {
  readonly cookies: Cookies & { headers(): string[] }
  readonly headers: Headers
  params: Record<string, string>
  app: StartApp
  /** Encoded loader results by route id, for the page's data script. */
  data: Record<string, LoaderRecord>
  /** Decoded loader results by route id, for `head`. */
  raw: Record<string, unknown>
  status: number | undefined
  redirect: Redirect | undefined
}

/**
 * The router freezes a plain-object loader context; the event changes while
 * the page renders, so it travels inside a class instance.
 */
class EventBox {
  constructor(readonly event: InternalEvent) {}
}

const storage = new AsyncLocalStorage<InternalEvent>()
setEventHook(() => storage.getStore())

/** The event of the request being handled; throws outside one. */
export function getRequestEvent(): RequestEvent {
  const event = storage.getStore()
  if (!event)
    throw new Error(
      'getRequestEvent() was called outside a Benos Start request',
    )
  return event
}

/**
 * A server-side environment variable: the platform's bindings first (such
 * as Cloudflare's `env`), then `process.env` or `Deno.env`. Variables named
 * `BENOS_PUBLIC_*` are also in the browser's `import.meta.env`; everything
 * else stays on the server.
 */
export function env(name: string): string | undefined {
  const bound = storage.getStore()?.platform.env?.[name]
  if (typeof bound === 'string') return bound
  const scope = globalThis as unknown as {
    process?: { env?: Record<string, string | undefined> }
    Deno?: { env?: { get(name: string): string | undefined } }
  }
  if (scope.process?.env) return scope.process.env[name]
  try {
    return scope.Deno?.env?.get(name)
  } catch {
    // Deno without --allow-env.
    return undefined
  }
}

function createEvent(
  app: StartApp,
  request: Request,
  url: URL,
  platform: Platform,
): InternalEvent {
  const cookies = createCookies(request, url)
  const headers = new Headers()
  return {
    request,
    url,
    params: {},
    cookies,
    locals: {} as Locals & Record<string, unknown>,
    platform,
    headers,
    setHeader(name, value) {
      if (name.toLowerCase() === 'set-cookie')
        throw new Error('Use event.cookies.set() for cookies')
      headers.set(name, value)
    },
    app,
    head: [],
    csrfToken: '',
    islands: null,
    action: undefined,
    data: {},
    raw: {},
    status: undefined,
    redirect: undefined,
  }
}

function errorInfo(error: unknown, dev: boolean): ErrorInfo {
  const status = errorStatus(error)
  // A 5xx message from an arbitrary error may carry internals: only the
  // development server shows it.
  const message =
    isStartError(error) && status < 500
      ? error.message
      : dev
        ? error instanceof Error
          ? error.message
          : String(error)
        : 'Internal error'
  return { status, message }
}

// ---------------------------------------------------------------- loaders

interface LoaderContext {
  params: Readonly<Record<string, string>>
  signal: AbortSignal
  context: unknown
}

/**
 * The server half of a generated route loader: runs the module's `loader`
 * with the request event, records the encoded result for the page, and
 * rethrows a sanitized error the browser will see too.
 */
export async function serverLoad(
  id: string,
  load: () => Promise<RouteModule>,
  context: LoaderContext,
): Promise<unknown> {
  const event = (context.context as EventBox).event
  const module = await load()
  if (!module.loader) return undefined
  try {
    const data = await (module.loader as (event: unknown) => unknown)(
      derive(event, { params: { ...context.params }, signal: context.signal }),
    )
    event.data[id] = { d: toWireValue(data) }
    event.raw[id] = data
    return data
  } catch (error) {
    if (isRedirect(error)) {
      event.redirect ??= error
      throw error
    }
    const info = errorInfo(error, event.app.dev === true)
    if (info.status >= 500) console.error(error)
    event.data[id] = { e: info }
    event.status = Math.max(event.status ?? 0, info.status)
    throw new StartError(info.status, info.message)
  }
}

/** The event with some fields replaced; writes to the rest reach the original. */
function derive<T extends object>(
  event: InternalEvent,
  fields: T,
): InternalEvent & T {
  return Object.assign(Object.create(event) as InternalEvent, fields)
}

/** Runs every loader of a matched branch, for the data endpoint. */
async function runBranch(
  event: InternalEvent,
  match: PageMatch,
): Promise<Record<string, LoaderRecord>> {
  const controller = new AbortController()
  const onAbort = () => controller.abort()
  event.request.signal.addEventListener('abort', onAbort)
  const box = new EventBox(event)
  try {
    const records: Record<string, LoaderRecord> = {}
    await Promise.all(
      match.page.branch.map(async (id) => {
        const load = event.app.modules[id]
        if (!load) return
        try {
          await serverLoad(id, load, {
            params: match.params,
            signal: controller.signal,
            context: box,
          })
        } catch (error) {
          if (isRedirect(error)) throw error
        }
        const record = event.data[id]
        if (record) records[id] = record
      }),
    )
    return records
  } finally {
    event.request.signal.removeEventListener('abort', onAbort)
  }
}

// ---------------------------------------------------------------- handler

export interface HandlerOptions {
  /** Called with errors the handler answers with a 500. */
  onError?: (error: unknown, event: RequestEvent) => void
}

export type Handler = (
  request: Request,
  platform?: Platform,
) => Promise<Response>

const FUNCTION_PREFIX = '/_benos/fn/'
const REVALIDATE_HEADER = 'x-benos-revalidate'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

interface CacheEntry {
  body: Uint8Array
  status: number
  headers: [string, string][]
  time: number
  refreshing: boolean
}

function randomToken(): string {
  const bytes = new Uint8Array(18)
  crypto.getRandomValues(bytes)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Constant-time string comparison for tokens. */
function sameToken(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false
  let difference = 0
  for (let i = 0; i < a.length; i++)
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return difference === 0
}

export function createHandler(
  app: StartApp,
  options: HandlerOptions = {},
): Handler {
  const match = createMatcher(app.pages)
  const middleware = app.middleware
    ? Array.isArray(app.middleware)
      ? (app.middleware as readonly Middleware[])
      : [app.middleware as Middleware]
    : []
  const cache = new Map<string, CacheEntry>()

  const route = async (event: InternalEvent): Promise<Response> => {
    const { pathname } = event.url
    if (
      pathname.startsWith(DATA_PREFIX + '/') &&
      pathname.endsWith(DATA_SUFFIX)
    )
      return data(
        event,
        pathname.slice(DATA_PREFIX.length, -DATA_SUFFIX.length) || '/',
      )
    const method = event.request.method
    if (pathname.startsWith(FUNCTION_PREFIX)) {
      if (method !== 'POST')
        return new Response('Method not allowed', {
          status: 405,
          headers: { allow: 'POST' },
        })
      return serverFunctionCall(event, pathname.slice(FUNCTION_PREFIX.length))
    }
    if (method === 'GET' || method === 'HEAD') return page(event)
    if (method === 'POST' && event.url.searchParams.has('_action'))
      return action(event)
    return new Response('Method not allowed', {
      status: 405,
      headers: { allow: 'GET, HEAD' },
    })
  }

  const data = async (
    event: InternalEvent,
    pathname: string,
  ): Promise<Response> => {
    const found = match(pathname)
    if (!found) return json({ entries: {} }, 404)
    event.params = found.params
    try {
      const entries = await runBranch(event, found)
      return json({ entries }, 200)
    } catch (error) {
      if (isRedirect(error)) return json({ redirect: error.location }, 200)
      throw error
    }
  }

  const serverFunctionCall = async (
    event: InternalEvent,
    id: string,
  ): Promise<Response> => {
    const load = app.functions?.[id]
    if (!load || !app.functions || !Object.hasOwn(app.functions, id))
      return encoded(
        { e: { status: 404, message: 'Unknown server function' } },
        404,
      )
    let args: unknown
    try {
      args = decode(await event.request.text())
    } catch {
      return encoded(
        { e: { status: 400, message: 'Malformed arguments' } },
        400,
      )
    }
    if (!Array.isArray(args))
      return encoded(
        { e: { status: 400, message: 'Malformed arguments' } },
        400,
      )
    try {
      const fn = (await load()) as (...args: unknown[]) => unknown
      if (typeof fn !== 'function')
        return encoded(
          { e: { status: 404, message: 'Unknown server function' } },
          404,
        )
      const result = await fn(...args)
      if (isRedirect(result)) return encoded({ redirect: result.location }, 200)
      return encoded({ r: result }, 200)
    } catch (error) {
      if (isRedirect(error)) return encoded({ redirect: error.location }, 200)
      const info = errorInfo(error, app.dev === true)
      if (info.status >= 500) {
        options.onError?.(error, event)
        console.error(error)
      }
      return encoded({ e: info }, info.status)
    }
  }

  const action = async (event: InternalEvent): Promise<Response> => {
    const name = event.url.searchParams.get('_action') ?? ''
    const script = event.request.headers.get('x-benos-action') === '1'
    const found = match(event.url.pathname)
    const module = found ? await app.modules[found.page.id]?.() : undefined
    const run =
      module?.actions && Object.hasOwn(module.actions, name)
        ? module.actions[name]
        : undefined
    if (!found || !run) {
      const message = `No action "${name}" here`
      return script
        ? json({ error: { status: 404, message } }, 404)
        : errorPage({ status: 404, message })
    }
    event.params = found.params
    let formData: FormData
    try {
      formData = await event.request.formData()
    } catch {
      const message = 'Malformed form data'
      return script
        ? json({ error: { status: 400, message } }, 400)
        : errorPage({ status: 400, message })
    }
    let result: unknown
    try {
      result = await (run as (event: unknown) => unknown)(
        derive(event, { params: { ...found.params }, formData }),
      )
    } catch (error) {
      if (isRedirect(error)) result = error
      else if (script) {
        const info = errorInfo(error, app.dev === true)
        if (info.status >= 500) {
          options.onError?.(error, event)
          console.error(error)
        }
        return json({ error: info }, info.status)
      } else throw error
    }
    if (isRedirect(result))
      return script
        ? json({ type: 'redirect', location: result.location }, 200)
        : redirectResponse(result, 303)
    if (isFailure(result)) {
      if (script)
        return json(
          {
            type: 'failure',
            status: result.status,
            data: toWireValue(result.data),
          },
          200,
        )
      // Without JavaScript the page renders again with the failure.
      event.action = { route: found.page.pattern, name, data: result.data }
      event.status = result.status
      return page(event)
    }
    if (script) return json({ type: 'success', data: toWireValue(result) }, 200)
    // Post/redirect/get: back to the page without the action parameter.
    const back = new URL(event.url)
    back.searchParams.delete('_action')
    return new Response(null, {
      status: 303,
      headers: { location: back.pathname + back.search },
    })
  }

  const page = async (event: InternalEvent): Promise<Response> => {
    const found = match(event.url.pathname)
    if (found) event.params = found.params
    const leaf = found ? await app.modules[found.page.id]?.() : undefined
    const prerendering = event.request.headers.has(PRERENDER_HEADER)
    const revalidate =
      typeof leaf?.revalidate === 'number' &&
      leaf.revalidate > 0 &&
      !event.action
        ? leaf.revalidate
        : 0
    const isGet = event.request.method === 'GET'
    if (revalidate && isGet && !event.request.headers.has(REVALIDATE_HEADER)) {
      const key = event.url.pathname + event.url.search
      const entry = cache.get(key)
      if (entry) {
        const stale = Date.now() - entry.time > revalidate * 1000
        if (stale && !entry.refreshing) {
          entry.refreshing = true
          const refresh = handler(
            new Request(event.url.href, {
              headers: { [REVALIDATE_HEADER]: '1' },
            }),
            event.platform,
          )
            .then(() => undefined)
            .catch(() => undefined)
            .finally(() => {
              entry.refreshing = false
            })
          event.platform.waitUntil?.(refresh)
        }
        const headers = new Headers(entry.headers)
        headers.set('x-benos-cache', stale ? 'stale' : 'hit')
        return new Response(entry.body.slice(), {
          status: entry.status,
          headers,
        })
      }
    }
    // Cacheable pages carry no per-visitor token: their forms rely on the
    // Origin check.
    if (
      !prerendering &&
      !revalidate &&
      !leaf?.prerender &&
      app.csrf !== false
    ) {
      let token = event.cookies.get(CSRF_COOKIE)
      if (!token) {
        token = randomToken()
        event.cookies.set(CSRF_COOKIE, token, { httpOnly: true })
      }
      event.csrfToken = token
    }
    const islands = leaf?.islands === true
    const response = islands
      ? await islandsPage(event, found)
      : await streamedPage(event, found)
    if (
      revalidate &&
      isGet &&
      response.status === 200 &&
      event.cookies.headers().length === 0
    ) {
      const body = new Uint8Array(await response.arrayBuffer())
      const headers = [...response.headers]
      cache.set(event.url.pathname + event.url.search, {
        body,
        status: response.status,
        headers,
        time: Date.now(),
        refreshing: false,
      })
      const out = new Headers(headers)
      out.set('x-benos-cache', 'miss')
      return new Response(body.slice(), {
        status: response.status,
        headers: out,
      })
    }
    return response
  }

  const view = (event: InternalEvent) => {
    const history = memoryHistory({
      initialEntries: [event.url.pathname + event.url.search],
    })
    // The router is created inside the render, so its signals belong to
    // the request.
    return () =>
      jsx(RouterOutlet as (props: object) => never, {
        router: app.createRouter(history, new EventBox(event)),
      })
  }

  const streamedPage = async (
    event: InternalEvent,
    found: PageMatch | null,
  ): Promise<Response> => {
    const result = await renderToStream(view(event), {
      signal: event.request.signal,
      onError(error, info) {
        if (info.phase !== 'data') options.onError?.(error, event)
      },
    })
    if (event.redirect) {
      void result.stream.cancel()
      return redirectResponse(event.redirect)
    }
    if (result.status === 302) {
      void result.stream.cancel()
      return new Response(null, { status: 302, headers: result.headers })
    }
    const status = event.status ?? result.status
    const branch = found?.page.branch ?? []
    const head = await documentHead(event, branch, found?.params ?? {})
    const start = documentStart(
      event,
      head,
      assetTags(event, branch),
      event.app.assets.entry,
    )
    const end = '</div></body></html>'
    const headers = new Headers(event.headers)
    headers.set('content-type', 'text/html; charset=utf-8')
    for (const [name, value] of result.headers) headers.set(name, value)
    if (event.request.method === 'HEAD') {
      void result.stream.cancel()
      return new Response(null, { status, headers })
    }
    return new Response(surround(start, result.stream, end), {
      status,
      headers,
    })
  }

  const islandsPage = async (
    event: InternalEvent,
    found: PageMatch | null,
  ): Promise<Response> => {
    const records: IslandRecord[] = []
    event.islands = records
    const result = await renderToString(view(event), {
      ...(event.request.signal ? { signal: event.request.signal } : {}),
      onError(error, info) {
        if (info.phase !== 'data') options.onError?.(error, event)
      },
    })
    if (event.redirect) return redirectResponse(event.redirect)
    if (result.status === 302)
      return new Response(null, { status: 302, headers: result.headers })
    // Each island renders as its own root; islands inside it render inline.
    event.islands = null
    let html = result.html
    for (const record of records) {
      const content = await renderToString(
        () =>
          jsx(
            record.component as (props: object) => never,
            record.props as object,
          ),
        { rootId: record.root },
      )
      html = spliceIsland(html, record.root, content.html)
    }
    event.islands = records
    const status = event.status ?? result.status
    const branch = found?.page.branch ?? []
    const head = await documentHead(event, branch, found?.params ?? {})
    const { assets } = event.app
    let tags = ''
    const css = new Set(assets.css)
    for (const id of branch)
      for (const file of assets.routes[id]?.css ?? []) css.add(file)
    const preload = new Set(assets.islandsPreload ?? [])
    for (const record of records) {
      const list = assets.islands?.[record.id]
      for (const file of list?.js ?? []) preload.add(file)
      for (const file of list?.css ?? []) css.add(file)
    }
    for (const href of css)
      tags += `<link rel="stylesheet" href="${escapeAttribute(href)}">`
    for (const href of preload)
      tags += `<link rel="modulepreload" href="${escapeAttribute(href)}">`
    const headers = new Headers(event.headers)
    headers.set('content-type', 'text/html; charset=utf-8')
    const entry = records.length ? assets.islandsEntry : undefined
    const body =
      documentStart(event, head, tags, entry) + html + '</div></body></html>'
    return new Response(event.request.method === 'HEAD' ? null : body, {
      status,
      headers,
    })
  }

  const csrfAllowed = async (event: InternalEvent): Promise<boolean> => {
    if (app.csrf === false || SAFE_METHODS.has(event.request.method))
      return true
    const origin = event.request.headers.get('origin')
    if (origin && origin !== 'null')
      return (
        origin === event.url.origin ||
        (app.csrf?.trustedOrigins ?? []).includes(origin)
      )
    // No Origin (an older browser or a non-browser client): the
    // double-submit token must match the cookie.
    const cookie = event.cookies.get(CSRF_COOKIE) ?? ''
    let supplied = event.request.headers.get(CSRF_HEADER) ?? ''
    if (!supplied) {
      const type = event.request.headers.get('content-type') ?? ''
      if (
        type.startsWith('application/x-www-form-urlencoded') ||
        type.startsWith('multipart/form-data')
      )
        try {
          const field = (await event.request.clone().formData()).get(CSRF_FIELD)
          if (typeof field === 'string') supplied = field
        } catch {
          // Unreadable body: no token.
        }
    }
    return sameToken(cookie, supplied)
  }

  const handler: Handler = async (request, platform = {}) => {
    const url = new URL(request.url)
    const event = createEvent(app, request, url, platform)
    let response: Response
    try {
      response = await storage.run(event, async () => {
        if (!(await csrfAllowed(event)))
          return new Response('Cross-site request refused', {
            status: 403,
            headers: { 'content-type': 'text/plain; charset=utf-8' },
          })
        const run = (index: number): Promise<Response> => {
          const next = middleware[index]
          if (!next) return route(event)
          return Promise.resolve(next(event, () => run(index + 1)))
        }
        return run(0)
      })
    } catch (error) {
      if (isRedirect(error)) response = redirectResponse(error)
      else {
        options.onError?.(error, event)
        if (errorStatus(error) >= 500) console.error(error)
        response = errorPage(errorInfo(error, app.dev === true))
      }
    }
    return withCookies(response, event)
  }
  return handler
}

/** Places an island root's markup inside its `<benos-island>` placeholder. */
function spliceIsland(html: string, root: string, content: string): string {
  const marker = `data-i="${root}"`
  const at = html.indexOf(marker)
  if (at < 0) return html
  const close = html.indexOf('</benos-island>', at)
  const open = html.lastIndexOf('>', close)
  if (close < 0 || open < at) return html
  return html.slice(0, open + 1) + content + html.slice(close)
}

function withCookies(response: Response, event: InternalEvent): Response {
  const cookies = event.cookies.headers()
  if (cookies.length === 0) return response
  const headers = new Headers(response.headers)
  for (const cookie of cookies) headers.append('set-cookie', cookie)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

export function redirectResponse(
  redirect: Redirect,
  status?: number,
): Response {
  return new Response(null, {
    status: status ?? redirect.status,
    headers: { location: redirect.location },
  })
}

function json(value: unknown, status: number): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

function encoded(value: unknown, status: number): Response {
  return new Response(encode(value), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

function errorPage(info: ErrorInfo): Response {
  return new Response(
    `<!doctype html><html><head><meta charset="utf-8"><title>${info.status}</title></head><body><h1>${info.status}</h1><p>${escapeText(info.message)}</p></body></html>`,
    {
      status: info.status,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    },
  )
}

// ---------------------------------------------------------------- document

async function documentHead(
  event: InternalEvent,
  branch: readonly string[],
  params: Record<string, string>,
): Promise<string> {
  const inputs: HeadInput[] = [DEFAULT_HEAD]
  for (const id of branch) {
    const module = await event.app.modules[id]?.()
    const head = module?.head
    if (!head) continue
    // A route whose loader failed has no data; its head sees undefined.
    inputs.push(
      typeof head === 'function'
        ? head({ params: { ...params }, data: event.raw[id] })
        : head,
    )
  }
  inputs.push(...event.head)
  return renderHeadTags(resolveHead(inputs))
}

function assetTags(event: InternalEvent, branch: readonly string[]): string {
  const { assets } = event.app
  const css = new Set(assets.css)
  const preload = new Set(assets.preload)
  for (const id of branch) {
    const route = assets.routes[id]
    if (!route) continue
    for (const file of route.css) css.add(file)
    for (const file of route.js) preload.add(file)
  }
  let out = ''
  for (const href of css)
    out += `<link rel="stylesheet" href="${escapeAttribute(href)}">`
  for (const href of preload)
    out += `<link rel="modulepreload" href="${escapeAttribute(href)}">`
  return out
}

function dataScript(event: InternalEvent): string {
  const payload: Record<string, unknown> = {
    url: event.url.pathname.replace(/\/+$/, '') || '/',
    entries: event.data,
  }
  if (event.action)
    payload.action = { ...event.action, data: toWireValue(event.action.data) }
  if (event.csrfToken) payload.csrf = event.csrfToken
  return `<script type="application/json" id="__benos_data">${scriptSafe(JSON.stringify(payload))}</script>`
}

function documentStart(
  event: InternalEvent,
  head: string,
  tags: string,
  entry: string | undefined,
): string {
  const { assets } = event.app
  return (
    `<!doctype html><html lang="${escapeAttribute(event.app.lang ?? 'en')}"><head>` +
    head +
    tags +
    dataScript(event) +
    (entry ? `<script>${REPLAY_SCRIPT}</script>` : '') +
    (assets.headExtra ?? '') +
    (entry
      ? `<script type="module" async src="${escapeAttribute(entry)}" data-benos-entry></script>`
      : '') +
    '</head><body><div id="app">'
  )
}

const encoder = new TextEncoder()

function surround(
  start: string,
  body: ReadableStream<Uint8Array>,
  end: string,
): ReadableStream<Uint8Array> {
  const reader = body.getReader()
  let started = false
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (!started) {
        started = true
        controller.enqueue(encoder.encode(start))
        return
      }
      const { value, done } = await reader.read()
      if (done) {
        controller.enqueue(encoder.encode(end))
        controller.close()
      } else controller.enqueue(value)
    },
    cancel: (reason) => reader.cancel(reason),
  })
}

export { encode, renderToString }
export type { IslandRecord }

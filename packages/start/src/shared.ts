/**
 * Values shared by every entry. Each package entry is bundled on its own, so
 * a class defined here exists once per entry: checks use symbol brands from
 * the global registry, never `instanceof`, and the request and head hooks
 * live on `globalThis` under registered symbols.
 */

const REDIRECT = Symbol.for('benos.start.redirect')
const FAILURE = Symbol.for('benos.start.failure')
const ERROR = Symbol.for('benos.start.error')
const EVENT_HOOK = Symbol.for('benos.start.event')
const HEAD_HOOK = Symbol.for('benos.start.head')
const CLIENT_HOOK = Symbol.for('benos.start.client')

/** A redirect a loader, action, or server function throws or returns. */
export interface Redirect {
  readonly [REDIRECT]: true
  readonly location: string
  readonly status: 301 | 302 | 303 | 307 | 308
}

/** Redirects the request: throw it from a loader or server function, or return it from an action. */
export function redirect(
  location: string,
  status: Redirect['status'] = 302,
): Redirect {
  return { [REDIRECT]: true, location, status }
}

export function isRedirect(value: unknown): value is Redirect {
  return Boolean(value && typeof value === 'object' && REDIRECT in value)
}

/** An action's failure: the page re-renders with `status`, and `actionData` returns `data`. */
export interface ActionFailure<D = unknown> {
  readonly [FAILURE]: true
  readonly status: number
  readonly data: D
}

export function fail<D>(status: number, data: D): ActionFailure<D> {
  if (!Number.isInteger(status) || status < 400 || status > 599)
    throw new RangeError(`fail() needs a 4xx or 5xx status, got ${status}`)
  return { [FAILURE]: true, status, data }
}

export function isFailure(value: unknown): value is ActionFailure {
  return Boolean(value && typeof value === 'object' && FAILURE in value)
}

/**
 * An error with an HTTP status. Loaders throw `notFound()` or
 * `new StartError(403, 'Forbidden')`; the nearest `_error.tsx` renders it and
 * the response carries its status.
 */
export class StartError extends Error {
  readonly [ERROR] = true
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'StartError'
    this.status = status
  }
}

export function notFound(message = 'Not found'): StartError {
  return new StartError(404, message)
}

/** The HTTP status an error stands for: its own for a `StartError`, otherwise 500. */
export function errorStatus(error: unknown): number {
  return error && typeof error === 'object' && ERROR in error
    ? (error as StartError).status
    : 500
}

export function isStartError(error: unknown): error is StartError {
  return Boolean(error && typeof error === 'object' && ERROR in error)
}

// Head entries.

export type HeadValue<T> = T | (() => T)
export interface MetaTag {
  name?: string
  property?: string
  'http-equiv'?: string
  charset?: string
  content?: string
  media?: string
  /** Deduplication key; defaults to the name, property, http-equiv, or charset. */
  key?: string
}
export interface LinkTag {
  rel: string
  href: string
  as?: string
  type?: string
  crossorigin?: '' | 'anonymous' | 'use-credentials'
  media?: string
  sizes?: string
  hreflang?: string
  title?: string
  fetchpriority?: 'high' | 'low' | 'auto'
  /** Deduplication key; defaults to `rel` + `href` (`rel` alone for canonical). */
  key?: string
}
export interface ScriptTag {
  src?: string
  type?: string
  async?: boolean
  defer?: boolean
  crossorigin?: '' | 'anonymous' | 'use-credentials'
  /** Inline content; it is placed verbatim, so never put user input here. */
  content?: string
  /** Deduplication key; defaults to `src`. */
  key?: string
}
export interface HeadInput {
  title?: string
  meta?: readonly MetaTag[]
  link?: readonly LinkTag[]
  script?: readonly ScriptTag[]
}

/** The tags every document starts with; routes and `<Head>` may replace them by key. */
export const DEFAULT_HEAD: HeadInput = {
  meta: [
    { charset: 'utf-8' },
    { name: 'viewport', content: 'width=device-width, initial-scale=1' },
  ],
}

/** One resolved tag. `key` is unique in a resolved list. */
export interface HeadTag {
  tag: 'title' | 'meta' | 'link' | 'script'
  key: string
  attributes: Record<string, string | true>
  text?: string
}

function attributesOf(
  source: object,
  skip: readonly string[],
): Record<string, string | true> {
  const out: Record<string, string | true> = {}
  for (const [name, value] of Object.entries(source)) {
    if (skip.includes(name) || value === undefined || value === false) continue
    out[name] = value === true ? true : String(value)
  }
  return out
}

/** Merges head inputs in order; a later tag with the same key replaces an earlier one in place. */
export function resolveHead(inputs: readonly HeadInput[]): HeadTag[] {
  const tags = new Map<string, HeadTag>()
  let unkeyed = 0
  // Map.set keeps an existing key's position: replacement is in place.
  const put = (tag: HeadTag): void => {
    tags.set(tag.key, tag)
  }
  for (const input of inputs) {
    if (input.title !== undefined)
      put({ tag: 'title', key: 'title', attributes: {}, text: input.title })
    for (const meta of input.meta ?? []) {
      const key =
        meta.key ??
        (meta.charset !== undefined
          ? 'charset'
          : meta.name !== undefined
            ? `name:${meta.name}`
            : meta.property !== undefined
              ? `property:${meta.property}`
              : meta['http-equiv'] !== undefined
                ? `http-equiv:${meta['http-equiv']}`
                : `meta#${unkeyed++}`)
      put({
        tag: 'meta',
        key: `meta:${key}`,
        attributes: attributesOf(meta, ['key']),
      })
    }
    for (const link of input.link ?? []) {
      const key =
        link.key ??
        (link.rel === 'canonical' ? 'canonical' : `${link.rel}:${link.href}`)
      put({
        tag: 'link',
        key: `link:${key}`,
        attributes: attributesOf(link, ['key']),
      })
    }
    for (const script of input.script ?? []) {
      const key = script.key ?? script.src ?? `script#${unkeyed++}`
      const tag: HeadTag = {
        tag: 'script',
        key: `script:${key}`,
        attributes: attributesOf(script, ['key', 'content']),
      }
      if (script.content !== undefined) tag.text = script.content
      put(tag)
    }
  }
  return [...tags.values()]
}

// Hooks between entries.

/** The subset of the server's request event other entries read. */
export interface EventHookValue {
  head: HeadInput[]
  csrfToken: string
  /** Islands rendered so far, when the page is an islands route; otherwise null. */
  islands: IslandRecord[] | null
  /** The action that ran for this render: its route path, name, and data. */
  action: { route: string; name: string; data: unknown } | undefined
}
export interface IslandRecord {
  /** The island's id (from the plugin). */
  id: string
  /** The root id its content renders under: `i0`, `i1`, … */
  root: string
  component: (props: never) => unknown
  props: unknown
}

/** What the client entry offers the shared components. */
export interface ClientHookValue {
  /** Follows an app URL through the router when it can, otherwise loads it. */
  navigate(href: string, replace?: boolean): void
  /** Re-runs the current page's loaders. */
  revalidate(): Promise<void>
}

export function clientHook(): ClientHookValue | undefined {
  return (globalThis as unknown as Holder)[CLIENT_HOOK] as
    ClientHookValue | undefined
}

export function setClientHook(hook: ClientHookValue): void {
  ;(globalThis as unknown as Holder)[CLIENT_HOOK] = hook
}

/** The page's embedded data script, parsed once per document. */
export interface PagePayload {
  url: string
  entries: Record<
    string,
    { d?: unknown; e?: { status: number; message: string } }
  >
  action?: { route: string; name: string; data: unknown }
  csrf?: string
}

let payloadCache:
  { element: Element | null; value: PagePayload | null } | undefined
export function pagePayload(): PagePayload | null {
  if (typeof document === 'undefined') return null
  const element = document.getElementById('__benos_data')
  if (payloadCache && payloadCache.element === element)
    return payloadCache.value
  let value: PagePayload | null = null
  if (element?.textContent)
    try {
      value = JSON.parse(element.textContent) as PagePayload
    } catch {
      value = null
    }
  payloadCache = { element, value }
  return value
}

type Holder = Record<symbol, unknown>

/** The current server request's event, when one is being handled. */
export function currentEvent(): EventHookValue | undefined {
  const hook = (globalThis as unknown as Holder)[EVENT_HOOK] as
    (() => EventHookValue | undefined) | undefined
  return hook?.()
}

export function setEventHook(hook: () => EventHookValue | undefined): void {
  ;(globalThis as unknown as Holder)[EVENT_HOOK] = hook
}

/** The client's head registry, installed by the client entry. */
export interface HeadRegistry {
  add(entry: () => HeadInput): () => void
}

export function headRegistry(): HeadRegistry | undefined {
  return (globalThis as unknown as Holder)[HEAD_HOOK] as
    HeadRegistry | undefined
}

export function setHeadRegistry(registry: HeadRegistry): void {
  ;(globalThis as unknown as Holder)[HEAD_HOOK] = registry
}

/** The CSRF cookie and field names. */
export const CSRF_COOKIE = 'benos_csrf'
export const CSRF_FIELD = '_csrf'
export const CSRF_HEADER = 'x-benos-csrf'

/** Reads one cookie from `document.cookie`. */
export function readDocumentCookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined
  for (const part of document.cookie.split(';')) {
    const at = part.indexOf('=')
    if (at < 0) continue
    if (part.slice(0, at).trim() === name)
      return decodeURIComponent(part.slice(at + 1).trim())
  }
  return undefined
}

/**
 * `@benosjs/start`: the components and helpers route modules use on both
 * sides. Nothing here imports server-only code; the server and client
 * entries install hooks this module reads.
 */
import { effect, onCleanup, signal, untrack } from '@benosjs/core'
import type { Signal } from '@benosjs/core'
import { Fragment, jsx } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import type { PathParams } from '@benosjs/router'
import { decode, encode, fromWireValue, toWireValue } from './codec.js'
import {
  clientHook,
  CSRF_FIELD,
  CSRF_HEADER,
  currentEvent,
  headRegistry,
  pagePayload,
  readDocumentCookie,
  CSRF_COOKIE,
  StartError,
  type ActionFailure,
  type Redirect,
  type HeadInput,
  type HeadValue,
  type LinkTag,
  type MetaTag,
  type ScriptTag,
} from './shared.js'
import { startDevtools } from './devtools.js'

// Development-only devtools reporting (the Start panel, DX-15b). Each use is
// a standalone `if (devtoolsBuild && devtools)` statement; production builds
// fold `devtoolsBuild` to false and drop `./devtools.js`.
const devtoolsBuild = process.env.NODE_ENV !== 'production'
const devtools = devtoolsBuild ? startDevtools() : undefined

export {
  errorStatus,
  fail,
  isFailure,
  isRedirect,
  isStartError,
  notFound,
  redirect,
  StartError,
} from './shared.js'
export type {
  ActionFailure,
  HeadInput,
  HeadTag,
  HeadValue,
  LinkTag,
  MetaTag,
  Redirect,
  ScriptTag,
} from './shared.js'

/**
 * Filled in by the generated `.benos/routes.d.ts`: `routes` is the typed
 * route tree and `actions` maps a route path to its module's `actions`.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface Register {}
/** App-defined request locals; augment it to type `event.locals`. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface Locals {}

export type RegisteredRoutes = Register extends { routes: infer R }
  ? R
  : Record<string, never>
export type RegisteredActions = Register extends { actions: infer A }
  ? A
  : Record<string, never>

/** The loader data type of a route module (`typeof import('./route')`). */
export type LoaderData<M> = M extends {
  loader: (...args: never[]) => infer R
}
  ? Awaited<R>
  : never

/** Cookies of one request; `set` and `delete` queue `Set-Cookie` headers. */
export interface Cookies {
  get(name: string): string | undefined
  getAll(): Record<string, string>
  set(name: string, value: string, options?: CookieOptions): void
  delete(name: string, options?: Pick<CookieOptions, 'path' | 'domain'>): void
}
export interface CookieOptions {
  path?: string
  domain?: string
  maxAge?: number
  expires?: Date
  httpOnly?: boolean
  secure?: boolean
  sameSite?: 'lax' | 'strict' | 'none'
  partitioned?: boolean
}

/** What the platform provides: bindings, `waitUntil`, and anything an adapter adds. */
export interface Platform {
  env?: Record<string, unknown>
  waitUntil?(promise: Promise<unknown>): void
  [key: string]: unknown
}

/** The request a loader, action, middleware, or server function runs for. */
export interface RequestEvent<P extends string = string> {
  readonly request: Request
  readonly url: URL
  readonly params: Readonly<
    string extends P ? Record<string, string> : PathParams<P>
  >
  readonly cookies: Cookies
  readonly locals: Locals & Record<string, unknown>
  readonly platform: Platform
  /** Adds a response header; `set-cookie` goes through `cookies`. */
  setHeader(name: string, value: string): void
}

/** A route loader's argument: `LoaderEvent<'/projects/:id'>` types `params.id`. */
export interface LoaderEvent<
  P extends string = string,
> extends RequestEvent<P> {
  readonly signal: AbortSignal
}

/** A route action's argument, with the posted form data. */
export interface ActionEvent<
  P extends string = string,
> extends RequestEvent<P> {
  readonly formData: FormData
}

export interface HeadProps {
  title?: HeadValue<string | undefined>
  meta?: HeadValue<readonly MetaTag[] | undefined>
  link?: HeadValue<readonly LinkTag[] | undefined>
  script?: HeadValue<readonly ScriptTag[] | undefined>
}

const read = <T>(value: HeadValue<T>): T =>
  typeof value === 'function' ? (value as () => T)() : value

function headOf(props: HeadProps): HeadInput {
  const out: HeadInput = {}
  const title = read(props.title)
  const meta = read(props.meta)
  const link = read(props.link)
  const script = read(props.script)
  if (title !== undefined) out.title = title
  if (meta) out.meta = meta
  if (link) out.link = link
  if (script) out.script = script
  return out
}

/**
 * Adds tags to the document head. On the server they are rendered before the
 * body streams; in the browser they follow the props (accessors are tracked)
 * and leave when the component is disposed. Deeper and later entries win
 * over earlier ones with the same key, and over the routes' `head` exports.
 */
export function Head(props: HeadProps): JSX.Element | null {
  const event = currentEvent()
  if (event) {
    event.head.push(untrack(() => headOf(props)))
    return null
  }
  const registry = headRegistry()
  if (!registry) return null
  let remove: (() => void) | undefined
  effect(() => {
    // Read inside the effect so accessor props are tracked.
    const entry = headOf(props)
    untrack(() => {
      remove?.()
      remove = registry.add(() => entry)
    })
  })
  onCleanup(() => remove?.())
  return null
}

/** A route reference from `@benosjs/start/routes`. */
export type AnyRoute = { readonly path: string }

export { decode, encode } from './codec.js'

// ---------------------------------------------------------------- actions

type ActionsOf<R extends AnyRoute> = R['path'] extends keyof RegisteredActions
  ? NonNullable<RegisteredActions[R['path']]>
  : Record<string, (event: never) => unknown>
/** The names of the actions a route's module exports. */
export type ActionName<R extends AnyRoute> = Extract<keyof ActionsOf<R>, string>
type ActionReturn<R extends AnyRoute, A extends string> =
  ActionsOf<R> extends Record<A, (...args: never[]) => infer T>
    ? Awaited<T>
    : unknown
/** The `data` of the `fail()` results an action returns. */
export type ActionFailureData<
  R extends AnyRoute,
  A extends string = ActionName<R>,
> =
  Extract<ActionReturn<R, A>, ActionFailure> extends ActionFailure<infer D>
    ? D
    : never
/** What an action returns when it neither fails nor redirects. */
export type ActionSuccessData<
  R extends AnyRoute,
  A extends string = ActionName<R>,
> = Exclude<ActionReturn<R, A>, ActionFailure | Redirect | undefined>

/** The outcome of an action submitted from the browser. */
export type ActionResult<D = unknown, F = unknown> =
  | { type: 'success'; data: D }
  | { type: 'failure'; status: number; data: F }
  | { type: 'redirect'; location: string }

const actionStore = new Map<string, Signal<unknown>>()
let initialActionRead = false

function actionSignal(path: string): Signal<unknown> {
  let entry = actionStore.get(path)
  if (!entry) {
    entry = signal<unknown>(undefined)
    actionStore.set(path, entry)
  }
  if (!initialActionRead) {
    initialActionRead = true
    const action = pagePayload()?.action
    if (action) actionSignal(action.route).set(fromWireValue(action.data))
  }
  return entry
}

/**
 * The failure data of the latest action of `route`: what the action passed
 * to `fail()`, while the page shows that failure. On the server it is set
 * for the render that answers a failed form post; in the browser it follows
 * `<Form>` submissions. Read it in a component: it is tracked.
 */
export function actionData<R extends AnyRoute>(
  route: R,
): () => ActionFailureData<R> | undefined {
  const event = currentEvent()
  if (event) {
    const action = event.action
    const value =
      action && action.route === route.path ? action.data : undefined
    return () => value as ActionFailureData<R> | undefined
  }
  const entry = actionSignal(route.path)
  return () => entry() as ActionFailureData<R> | undefined
}

function csrfToken(): string {
  return pagePayload()?.csrf ?? readDocumentCookie(CSRF_COOKIE) ?? ''
}

function actionUrl(path: string, name: string): string {
  return `${path}?_action=${encodeURIComponent(name)}`
}

async function postAction(url: string, body: FormData): Promise<ActionResult> {
  if (devtoolsBuild && devtools) devtools.begin('action', url, body)
  const response = await fetch(url, {
    method: 'POST',
    body,
    headers: { 'x-benos-action': '1', [CSRF_HEADER]: csrfToken() },
  })
  if (devtoolsBuild && devtools) devtools.status(body, response.status)
  const type = response.headers.get('content-type') ?? ''
  if (!type.includes('application/json')) {
    if (devtoolsBuild && devtools)
      devtools.end(body, 'error', `answered ${response.status}`)
    throw new StartError(response.status, `Action answered ${response.status}`)
  }
  const result = (await response.json()) as {
    type: ActionResult['type']
    status?: number
    data?: unknown
    location?: string
    error?: { status: number; message: string }
  }
  if (devtoolsBuild && devtools)
    devtools.end(
      body,
      result.error ? 'error' : result.type,
      result.error?.message ?? result.location ?? result.data,
    )
  if (result.error)
    throw new StartError(result.error.status, result.error.message)
  if (result.type === 'redirect')
    return { type: 'redirect', location: result.location ?? '/' }
  if (result.type === 'failure')
    return {
      type: 'failure',
      status: result.status ?? 400,
      data: fromWireValue(result.data),
    }
  return { type: 'success', data: fromWireValue(result.data) }
}

/** Thrown by `callAction` when the action returned `fail()`. */
export class ActionFailedError<D = unknown> extends Error {
  readonly status: number
  readonly data: D
  constructor(status: number, data: D) {
    super(`Action failed with ${status}`)
    this.name = 'ActionFailedError'
    this.status = status
    this.data = data
  }
}

function toFormData(values: unknown): FormData {
  if (values instanceof FormData) return values
  const body = new FormData()
  const add = (name: string, value: unknown): void => {
    if (value === undefined || value === null) return
    if (Array.isArray(value)) for (const item of value) add(name, item)
    else if (value instanceof Blob) body.append(name, value)
    else if (value instanceof Date) body.append(name, value.toISOString())
    else if (typeof value === 'object')
      for (const [key, item] of Object.entries(value))
        add(name ? `${name}.${key}` : key, item)
    else body.append(name, String(value))
  }
  add('', values)
  return body
}

/**
 * Runs a route action from code, as `<Form>` does: the values are sent as
 * form data (nested keys dotted), a redirect is followed, and the page's
 * loaders are revalidated after a success. A `fail()` result rejects with
 * `ActionFailedError`, which is what a `@benosjs/forms` `save` mutation
 * built on it reports.
 */
export async function callAction<R extends AnyRoute, A extends ActionName<R>>(
  route: R,
  action: A,
  values: unknown,
  path: string = typeof location === 'undefined'
    ? route.path
    : location.pathname,
): Promise<ActionSuccessData<R, A>> {
  const result = await postAction(actionUrl(path, action), toFormData(values))
  return settleResult(route.path, result) as ActionSuccessData<R, A>
}

async function settleResult(
  routePath: string,
  result: ActionResult,
): Promise<unknown> {
  const hook = clientHook()
  if (result.type === 'redirect') {
    actionSignal(routePath).set(undefined)
    if (hook) hook.navigate(result.location)
    else location.assign(result.location)
    return undefined
  }
  if (result.type === 'failure') {
    actionSignal(routePath).set(result.data)
    throw new ActionFailedError(result.status, result.data)
  }
  actionSignal(routePath).set(undefined)
  await hook?.revalidate()
  return result.data
}

/** The part of a `@benosjs/forms` form that `<Form>` drives. */
export interface ValidatingForm {
  submit(event?: Event): Promise<{ ok: boolean }>
}

type FormElementProps = Omit<
  JSX.IntrinsicElements['form'],
  'action' | 'method' | 'onSubmit' | 'children' | 'enctype'
>

export type FormProps<
  R extends AnyRoute,
  A extends ActionName<R>,
> = FormElementProps & {
  /** The route whose module exports the action. */
  route: R
  /** The action's name in the module's `actions`. */
  action: A
  children?: Child
  /** Uploads files: `multipart/form-data` instead of URL encoding. */
  multipart?: boolean
  /**
   * A `@benosjs/forms` form: `<Form>` calls its `submit`, so it validates in
   * the browser first, and its `save` mutation (built on `callAction`) posts.
   * Without JavaScript the browser posts the fields itself.
   */
  form?: ValidatingForm
  /** Resets the form element after a success; default true. */
  resetOnSuccess?: boolean
  /** Called with the outcome of a submission made with JavaScript. */
  onResult?: (
    result: ActionResult<ActionSuccessData<R, A>, ActionFailureData<R, A>>,
  ) => void
}

/**
 * A form that posts to a route action. It works without JavaScript (the
 * browser posts, the server answers 303 or re-renders with the failure);
 * with JavaScript it submits with `fetch`, follows redirects through the
 * router, revalidates the page's loaders after a success, and exposes a
 * failure through `actionData(route)` without a reload.
 */
export function Form<R extends AnyRoute, A extends ActionName<R>>(
  props: FormProps<R, A>,
): JSX.Element {
  const {
    route,
    action,
    children,
    multipart,
    form,
    resetOnSuccess,
    onResult,
    ...rest
  } = props
  const event = currentEvent()
  const token = event ? event.csrfToken : csrfToken()
  return jsx('form', {
    ...rest,
    method: 'post',
    action: `?_action=${encodeURIComponent(action)}`,
    ...(multipart ? { enctype: 'multipart/form-data' } : {}),
    'data-benos-form': '',
    async onSubmit(submit: SubmitEvent & { currentTarget: HTMLFormElement }) {
      if (submit.defaultPrevented) return
      submit.preventDefault()
      const element = submit.currentTarget
      if (form) {
        await form.submit(submit)
        return
      }
      const body = new FormData(element, submit.submitter ?? undefined)
      let result: ActionResult
      try {
        result = await postAction(actionUrl(location.pathname, action), body)
      } catch {
        // The fetch failed (offline, server error page): let the browser
        // post, so the user sees what the server answers.
        if (devtoolsBuild && devtools) devtools.end(body, 'error')
        HTMLFormElement.prototype.submit.call(element)
        return
      }
      try {
        await settleResult(route.path, result)
        if (result.type === 'success' && resetOnSuccess !== false)
          element.reset()
      } catch {
        // A failure is reported through actionData and onResult.
      }
      onResult?.(result as never)
    },
    children: [
      jsx('input', { type: 'hidden', name: CSRF_FIELD, value: token }),
      children,
    ],
  })
}

// ---------------------------------------------------------------- server functions

/**
 * The browser stub of an exported `*.server.ts` function: the plugin
 * generates `serverFunction("<id>")` in its place. It posts the encoded
 * arguments and decodes the result; a thrown error arrives as a
 * `StartError`, a thrown `redirect()` navigates.
 */
export function serverFunction<F extends (...args: never[]) => unknown>(
  id: string,
): (...args: Parameters<F>) => Promise<Awaited<ReturnType<F>>> {
  return (async (...args: Parameters<F>) => {
    if (devtoolsBuild && devtools) devtools.begin('function', id, args)
    const response = await fetch(`/_benos/fn/${id}`, {
      method: 'POST',
      body: encode(args),
      headers: {
        'content-type': 'application/json',
        [CSRF_HEADER]: csrfToken(),
      },
    })
    if (devtoolsBuild && devtools) devtools.status(args, response.status)
    const type = response.headers.get('content-type') ?? ''
    if (!type.includes('application/json')) {
      if (devtoolsBuild && devtools)
        devtools.end(args, 'error', `answered ${response.status}`)
      throw new StartError(
        response.status,
        `Server function answered ${response.status}`,
      )
    }
    const result = decode<{
      r?: unknown
      e?: { status: number; message: string }
      redirect?: string
    }>(await response.text())
    if (devtoolsBuild && devtools)
      devtools.end(
        args,
        result.redirect !== undefined ? 'redirect' : result.e ? 'error' : 'ok',
        result.e?.message ?? result.redirect ?? result.r,
      )
    if (result.redirect !== undefined) {
      const hook = clientHook()
      if (hook) hook.navigate(result.redirect)
      else location.assign(result.redirect)
      return new Promise<never>(() => undefined)
    }
    if (result.e) throw new StartError(result.e.status, result.e.message)
    return result.r as Awaited<ReturnType<F>>
  }) as (...args: Parameters<F>) => Promise<Awaited<ReturnType<F>>>
}

// ---------------------------------------------------------------- islands

const ISLANDS = Symbol.for('benos.start.islands')
type IslandRegistry = Map<string, (props: never) => Child>

/** Islands by id, filled as island modules evaluate. */
export function islandRegistry(): IslandRegistry {
  const holder = globalThis as unknown as Record<symbol, IslandRegistry>
  return (holder[ISLANDS] ??= new Map())
}

/**
 * Marks a component as an island. On a page whose route exports
 * `islands = true`, only islands ship JavaScript: each renders as its own
 * root inside `<benos-island>` and hydrates alone. Elsewhere it renders and
 * hydrates with the page like any component. Props must be encodable
 * (plain data); children and functions are not passed. The Benos Start
 * plugin supplies `id`.
 */
export function island<P extends object>(
  component: (props: P) => Child,
  id?: string,
): (props: P) => JSX.Element {
  if (!id)
    throw new Error(
      'island() needs the Benos Start Vite plugin, which gives each island its id',
    )
  islandRegistry().set(id, component as (props: never) => Child)
  const Island = (props: P): JSX.Element => {
    const event = currentEvent()
    if (event?.islands) {
      const root = `i${event.islands.length}`
      const data: Record<string, unknown> = {}
      for (const key of Object.keys(props)) {
        if (key === 'children') continue
        data[key] = (props as Record<string, unknown>)[key]
      }
      event.islands.push({
        id,
        root,
        component: component as never,
        props: data,
      })
      return jsx('benos-island', {
        'data-i': root,
        'data-island': id,
        'data-props': JSON.stringify(toWireValue(data)),
      })
    }
    return jsx(component as (props: object) => Child, props)
  }
  return Island
}

// ---------------------------------------------------------------- images and fonts

type ImageElementProps = Omit<
  JSX.IntrinsicElements['img'],
  'src' | 'width' | 'height' | 'alt' | 'loading' | 'decoding' | 'fetchpriority'
>

export type ImageProps = ImageElementProps & {
  /** The image URL; import it (`import hero from './hero.jpg'`) so Vite hashes it. */
  src: string
  /** Intrinsic size in pixels: required, so the layout does not shift. */
  width: number
  height: number
  /** Required; use `alt=""` for a decorative image. */
  alt: string
  /**
   * An above-the-fold image: loaded eagerly with high priority and preloaded
   * from the head. Others load lazily.
   */
  priority?: boolean
}

/**
 * An `<img>` with the defaults that keep pages fast: explicit size, lazy
 * loading and async decoding, or for `priority` images eager loading, high
 * fetch priority, and a preload link in the head.
 */
export function Image(props: ImageProps): JSX.Element {
  const { priority, ...rest } = props
  const preload = priority
    ? jsx(Head as (props: HeadProps) => JSX.Element, {
        link: [
          {
            rel: 'preload',
            as: 'image',
            href: props.src,
            fetchpriority: 'high',
            ...(props.srcset ? { key: `image:${props.src}` } : {}),
          },
        ],
      })
    : null
  const image = jsx('img', {
    ...rest,
    loading: priority ? 'eager' : 'lazy',
    decoding: 'async',
    ...(priority ? { fetchpriority: 'high' } : {}),
  })
  return preload ? jsx(Fragment, { children: [preload, image] }) : image
}

/**
 * A preload link for a font file, for a route's `head.link` or
 * `<Head link>`: `preloadFont(interUrl)` with
 * `import interUrl from './inter.woff2?url'`.
 */
export function preloadFont(href: string, type?: string): LinkTag {
  const format =
    type ??
    (/\.woff2(?:$|\?)/.test(href)
      ? 'font/woff2'
      : /\.woff(?:$|\?)/.test(href)
        ? 'font/woff'
        : /\.ttf(?:$|\?)/.test(href)
          ? 'font/ttf'
          : /\.otf(?:$|\?)/.test(href)
            ? 'font/otf'
            : undefined)
  return {
    rel: 'preload',
    as: 'font',
    href,
    crossorigin: 'anonymous',
    ...(format ? { type: format } : {}),
  }
}

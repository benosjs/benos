/**
 * `@benosjs/start/client`: the browser entry. It hydrates the server's page
 * (or renders it when the page was not server rendered), feeds the route
 * loaders from the page's data script and then from the data endpoint, keeps
 * the document head in step with navigation, and replays events captured
 * before hydration.
 */
import { createRoot, effect, onMount, untrack } from '@benosjs/core'
import { jsx, render } from '@benosjs/dom'
import { hydrate } from '@benosjs/dom/hydrate'
import { browserHistory, RouterOutlet } from '@benosjs/router'
import type { Router, RouterHistory } from '@benosjs/router'
import { fromWireValue } from './codec.js'
import { applyHeadTags } from './head.js'
import { createMatcher, type Matcher, type PageEntry } from './match.js'
import { startDevtools } from './devtools.js'
import { replayEvents } from './replay.js'
import {
  DEFAULT_HEAD,
  pagePayload,
  resolveHead,
  setClientHook,
  setHeadRegistry,
  StartError,
  type HeadInput,
  type PagePayload,
} from './shared.js'

interface RouteModule {
  head?:
    | HeadInput
    | ((input: { params: Record<string, string>; data: unknown }) => HeadInput)
}

/** The generated client app. */
export interface ClientApp {
  pages: readonly PageEntry[]
  modules: Readonly<Record<string, () => Promise<RouteModule>>>
  /** Route references by id. */
  refs: Readonly<Record<string, object>>
  createRouter(history: RouterHistory, context: unknown): Router
}

type LoaderRecord = PagePayload['entries'][string]

interface ClientContext {
  destination(): string
}

// Development-only devtools reporting (the Start panel, DX-15b). Each use is
// a standalone `if (devtoolsBuild && devtools)` statement; production builds
// fold `devtoolsBuild` to false and drop `./devtools.js`.
const devtoolsBuild = process.env.NODE_ENV !== 'production'
const devtools = devtoolsBuild ? startDevtools() : undefined

let initial: PagePayload | null = null
const consumed = new Set<string>()
let started: {
  router: Router
  match: Matcher
  history: NavigableHistory
} | null = null
const inflight = new Map<string, Promise<DataResponse>>()

interface DataResponse {
  entries?: Record<string, LoaderRecord>
  redirect?: string
}

interface NavigableHistory extends RouterHistory {
  /** Moves to a URL and lets the router follow it, as it follows back and forward. */
  visit(url: string, replace: boolean): void
}

/**
 * The browser history with one addition: `visit` moves to any app URL
 * (query string included) and notifies the router's listener. The router
 * itself only navigates to route references; this is the workaround for its
 * missing URL navigation, recorded as a follow-up.
 */
function navigable(base: RouterHistory): NavigableHistory {
  const listeners = new Set<(url: string) => void>()
  return {
    location: () => base.location(),
    push: (url) => base.push(url),
    replace: (url) => base.replace(url),
    listen(listener) {
      listeners.add(listener)
      const stop = base.listen(listener)
      return () => {
        listeners.delete(listener)
        stop()
      }
    },
    back: () => base.back(),
    forward: () => base.forward(),
    ...(base.saveScroll ? { saveScroll: base.saveScroll.bind(base) } : {}),
    ...(base.scrollPosition
      ? { scrollPosition: base.scrollPosition.bind(base) }
      : {}),
    ...(base.completeScrollRestoration
      ? { completeScrollRestoration: base.completeScrollRestoration.bind(base) }
      : {}),
    ...(base.index ? { index: base.index.bind(base) } : {}),
    ...(base.go ? { go: base.go.bind(base) } : {}),
    visit(url, replace) {
      if (replace) base.replace(url)
      else {
        base.saveScroll?.()
        base.push(url)
      }
      const current = base.location()
      for (const listener of listeners) listener(current)
    },
  }
}

function recordValue(record: LoaderRecord): unknown {
  if (record.e) throw new StartError(record.e.status, record.e.message)
  return fromWireValue(record.d)
}

/** The data endpoint URL for a page URL. */
function dataUrl(href: string): string {
  const url = new URL(href, location.href)
  const path = url.pathname.replace(/\/+$/, '')
  return `/_benos/data${path}/_.json${url.search}`
}

function fetchData(href: string): Promise<DataResponse> {
  const key = dataUrl(href)
  let request = inflight.get(key)
  if (!request) {
    request = fetch(key, { headers: { accept: 'application/json' } }).then(
      async (response) => {
        const type = response.headers.get('content-type') ?? ''
        if (!type.includes('application/json'))
          throw new Error(
            `Data request for ${href} answered ${response.status}`,
          )
        return (await response.json()) as DataResponse
      },
    )
    inflight.set(key, request)
    if (devtoolsBuild && devtools) devtools.data(key, request)
    const clear = () => {
      // Loaders of one navigation share the request; the next navigation
      // fetches again.
      setTimeout(() => inflight.delete(key), 0)
    }
    request.then(clear, clear)
  }
  return request
}

/**
 * The browser half of a generated route loader. The first load of a page
 * uses the data the server rendered it with; later navigations fetch the
 * destination's loader results from the data endpoint, one request per
 * navigation.
 */
export async function clientLoad(
  id: string,
  _load: unknown,
  context: { context: unknown },
): Promise<unknown> {
  const destination = (context.context as ClientContext).destination()
  const path =
    new URL(destination, location.href).pathname.replace(/\/+$/, '') || '/'
  const embedded =
    initial && initial.url === path && !consumed.has(id)
      ? initial.entries[id]
      : undefined
  if (embedded) {
    // The embedded data serves the first load only.
    consumed.add(id)
    return recordValue(embedded)
  }
  let response: DataResponse
  try {
    response = await fetchData(destination)
  } catch {
    // A host without the data endpoint (a static export without this page's
    // data file): load the page itself.
    location.assign(destination)
    return new Promise(() => undefined)
  }
  if (response.redirect) {
    navigateTo(response.redirect)
    return new Promise(() => undefined)
  }
  const record = response.entries?.[id]
  return record ? recordValue(record) : undefined
}

/**
 * Navigates to an app URL through the router when a page matches it;
 * otherwise (another origin, no matching page, no router) loads it.
 */
export function navigateTo(href: string, replace = false): void {
  const url = new URL(href, location.href)
  if (
    !started ||
    url.origin !== location.origin ||
    !started.match(url.pathname)
  ) {
    if (replace) location.replace(url.href)
    else location.assign(url.href)
    return
  }
  started.history.visit(url.pathname + url.search + url.hash, replace)
  // A new entry starts at the top once the router has committed it.
  if (!replace && !url.hash) whenIdle(started.router, () => scrollTo(0, 0))
}

/** Calls `callback` once the router has no navigation in progress. */
function whenIdle(router: Router, callback: () => void): void {
  createRoot((dispose) => {
    let done = false
    effect(() => {
      if (done || router.navigation().status !== 'idle') return
      done = true
      queueMicrotask(() => {
        dispose()
        callback()
      })
    })
  })
}

/** Re-runs the current page's loaders, as after a successful action. */
export function revalidate(): Promise<void> {
  if (!started) return Promise.resolve()
  const { router, history } = started
  const current = untrack(router.location)
  return new Promise<void>((resolve) => {
    history.visit(current, true)
    whenIdle(router, resolve)
  })
}

type Hydrated = () => void
const hydratedCallbacks: Hydrated[] = []
let hydrated = false

/** Runs `callback` once the page is interactive (immediately if it already is). */
export function whenHydrated(callback: Hydrated): void {
  if (hydrated) callback()
  else hydratedCallbacks.push(callback)
}

function markHydrated(): void {
  if (hydrated) return
  hydrated = true
  if (devtoolsBuild && devtools) devtools.hydrated()
  for (const callback of hydratedCallbacks.splice(0)) callback()
}

/** True when the host holds server-rendered markup (or a shell still arriving). */
export function isServerRendered(host: Element): boolean {
  const first = host.firstChild
  return (
    (first?.nodeType === Node.COMMENT_NODE &&
      (first as Comment).data.startsWith('benos:')) ||
    (!first && document.readyState === 'loading')
  )
}

/** Starts the app: hydrates `#app`, or renders into it when the page was not server rendered. */
export function startClient(app: ClientApp): () => void {
  const host = document.getElementById('app')
  if (!host) throw new Error('Benos Start: the document has no #app element')
  hydrated = false
  initial = pagePayload()
  consumed.clear()
  if (devtoolsBuild && devtools)
    devtools.page(
      initial,
      isServerRendered(host) ? 'server rendered' : 'client rendered',
      consumed,
    )
  const history = navigable(browserHistory())
  // `router` is read only once loaders run, after it is created below.
  const context: ClientContext = {
    destination() {
      const state = untrack(router.navigation)
      return state.status === 'loading'
        ? state.destination
        : untrack(router.location)
    },
  }
  const router: Router = app.createRouter(history, context)
  started = { router, match: createMatcher(app.pages), history }
  setClientHook({ navigate: navigateTo, revalidate })

  // Head: route `head` exports for the committed branch, then <Head> entries.
  const idOf = new Map<object, string>()
  for (const [id, ref] of Object.entries(app.refs)) idOf.set(ref, id)
  const entries = new Set<() => HeadInput>()
  let queued = false
  let version = 0
  const applyHead = async (): Promise<void> => {
    const current = ++version
    const inputs: HeadInput[] = [DEFAULT_HEAD]
    for (const match of untrack(router.matches)) {
      const id = match.route ? idOf.get(match.route) : undefined
      const module = id ? await app.modules[id]?.() : undefined
      const head = module?.head
      if (!head) continue
      inputs.push(
        typeof head === 'function'
          ? head({ params: { ...match.params }, data: match.data })
          : head,
      )
    }
    if (current !== version) return
    for (const entry of entries) inputs.push(entry())
    applyHeadTags(document, resolveHead(inputs))
  }
  const scheduleHead = (): void => {
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      void applyHead()
    })
  }
  setHeadRegistry({
    add(entry) {
      entries.add(entry)
      scheduleHead()
      return () => {
        entries.delete(entry)
        scheduleHead()
      }
    },
  })
  const disposeHead = createRoot((dispose) => {
    effect(() => {
      router.matches()
      scheduleHead()
    })
    return dispose
  })

  const view = () => {
    onMount(() => {
      markHydrated()
      replayEvents()
    })
    return jsx(RouterOutlet as (props: object) => never, { router })
  }
  const dispose = isServerRendered(host)
    ? hydrate(view, host)
    : render(view, host)
  return () => {
    disposeHead()
    dispose()
  }
}

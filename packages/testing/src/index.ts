import { createRoot } from '@benosjs/core'
import { render as renderApp, type Child } from '@benosjs/dom'

/** What a text matcher accepts: exact text, a pattern, or a predicate. */
export type Matcher =
  string | RegExp | ((text: string, element: Element) => boolean)

export interface MatchOptions {
  /** Match the whole normalized string (default) or a case-insensitive substring. */
  exact?: boolean
  /** Include elements hidden with `hidden` or `aria-hidden="true"`. */
  hidden?: boolean
}

export interface RoleOptions extends MatchOptions {
  /** The accessible name. */
  name?: Matcher
  /** For `heading`: the level (1–6). */
  level?: number
  checked?: boolean
}

const normalize = (text: string): string => text.replace(/\s+/g, ' ').trim()

function matches(
  value: string | null | undefined,
  matcher: Matcher,
  element: Element,
  exact = true,
): boolean {
  if (value === null || value === undefined) return false
  const text = normalize(value)
  if (typeof matcher === 'function') return matcher(text, element)
  if (matcher instanceof RegExp) return matcher.test(text)
  return exact
    ? text === normalize(matcher)
    : text.toLowerCase().includes(normalize(matcher).toLowerCase())
}

function isHidden(element: Element): boolean {
  for (let node: Element | null = element; node; node = node.parentElement)
    if (
      node.hasAttribute('hidden') ||
      node.getAttribute('aria-hidden') === 'true' ||
      (node as HTMLElement).style?.display === 'none'
    )
      return true
  return false
}

const headingLevel = (element: Element): number | undefined => {
  const match = /^h([1-6])$/.exec(element.localName)
  if (match) return Number(match[1])
  const level = element.getAttribute('aria-level')
  return level ? Number(level) : undefined
}

const textInputTypes = new Set(['', 'text', 'email', 'tel', 'url', 'search'])

/** The element's role: explicit, or the implicit role of its tag. */
export function roleOf(element: Element): string | null {
  const explicit = element.getAttribute('role')
  if (explicit) return explicit.split(/\s+/)[0] ?? null
  const tag = element.localName
  const type = (element.getAttribute('type') ?? '').toLowerCase()
  switch (tag) {
    case 'button':
      return 'button'
    case 'a':
    case 'area':
      return element.hasAttribute('href') ? 'link' : null
    case 'input':
      if (['button', 'submit', 'reset', 'image'].includes(type)) return 'button'
      if (type === 'checkbox') return 'checkbox'
      if (type === 'radio') return 'radio'
      if (type === 'range') return 'slider'
      if (type === 'number') return 'spinbutton'
      if (type === 'search') return 'searchbox'
      return textInputTypes.has(type) ? 'textbox' : null
    case 'textarea':
      return 'textbox'
    case 'select':
      return element.hasAttribute('multiple') ? 'listbox' : 'combobox'
    case 'option':
      return 'option'
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
      return 'heading'
    case 'ul':
    case 'ol':
      return 'list'
    case 'li':
      return 'listitem'
    case 'img':
      return element.getAttribute('alt') === '' ? 'presentation' : 'img'
    case 'nav':
      return 'navigation'
    case 'main':
      return 'main'
    case 'header':
      return 'banner'
    case 'footer':
      return 'contentinfo'
    case 'aside':
      return 'complementary'
    case 'form':
      return 'form'
    case 'section':
      return accessibleName(element) ? 'region' : null
    case 'article':
      return 'article'
    case 'table':
      return 'table'
    case 'tr':
      return 'row'
    case 'td':
      return 'cell'
    case 'th':
      return 'columnheader'
    case 'dialog':
      return 'dialog'
    case 'progress':
      return 'progressbar'
    case 'hr':
      return 'separator'
    case 'fieldset':
      return 'group'
    case 'output':
      return 'status'
    default:
      return null
  }
}

function labelsOf(element: Element): Element[] {
  const labels: Element[] = []
  const id = element.getAttribute('id')
  const root = element.getRootNode() as Document | ShadowRoot
  if (id && 'querySelectorAll' in root)
    labels.push(...root.querySelectorAll(`label[for="${CSS.escape(id)}"]`))
  const wrapping = element.closest('label')
  if (wrapping && !labels.includes(wrapping)) labels.push(wrapping)
  return labels
}

/** The accessible name, by the common rules of the accessible-name algorithm. */
export function accessibleName(element: Element): string {
  const labelledBy = element.getAttribute('aria-labelledby')
  if (labelledBy) {
    const root = element.getRootNode() as Document
    return normalize(
      labelledBy
        .split(/\s+/)
        .map((id) => root.getElementById?.(id)?.textContent ?? '')
        .join(' '),
    )
  }
  const label = element.getAttribute('aria-label')
  if (label) return normalize(label)
  const tag = element.localName
  if (['input', 'select', 'textarea'].includes(tag)) {
    const type = (element.getAttribute('type') ?? '').toLowerCase()
    if (tag === 'input' && ['button', 'submit', 'reset'].includes(type))
      return normalize((element as HTMLInputElement).value || type)
    const text = labelsOf(element)
      .map((item) => item.textContent ?? '')
      .join(' ')
    if (text.trim()) return normalize(text)
  }
  if (tag === 'img') return normalize(element.getAttribute('alt') ?? '')
  if (['fieldset'].includes(tag)) {
    const legend = element.querySelector('legend')
    if (legend) return normalize(legend.textContent ?? '')
  }
  const role = roleOf(element)
  if (
    role &&
    [
      'button',
      'link',
      'heading',
      'option',
      'cell',
      'columnheader',
      'listitem',
      'checkbox',
      'radio',
      'tab',
      'menuitem',
    ].includes(role)
  )
    return normalize(element.textContent ?? '')
  return normalize(element.getAttribute('title') ?? '')
}

type Finder = (container: ParentNode) => Element[]

function all(container: ParentNode, hidden = false): Element[] {
  return [...container.querySelectorAll('*')].filter(
    (element) => hidden || !isHidden(element),
  )
}

const finders = {
  Text:
    (matcher: Matcher, options: MatchOptions = {}): Finder =>
    (container) =>
      all(container, options.hidden).filter(
        (element) =>
          !['script', 'style'].includes(element.localName) &&
          [...element.childNodes].some((node) => node.nodeType === 3) &&
          matches(
            [...element.childNodes]
              .filter((node) => node.nodeType === 3)
              .map((node) => node.textContent)
              .join(''),
            matcher,
            element,
            options.exact,
          ),
      ),
  Role:
    (role: string, options: RoleOptions = {}): Finder =>
    (container) =>
      all(container, options.hidden).filter(
        (element) =>
          roleOf(element) === role &&
          (options.name === undefined ||
            matches(
              accessibleName(element),
              options.name,
              element,
              options.exact,
            )) &&
          (options.level === undefined ||
            headingLevel(element) === options.level) &&
          (options.checked === undefined ||
            ((element as HTMLInputElement).checked ??
              element.getAttribute('aria-checked') === 'true') ===
              options.checked),
      ),
  LabelText:
    (matcher: Matcher, options: MatchOptions = {}): Finder =>
    (container) =>
      all(container, options.hidden).filter((element) =>
        ['input', 'select', 'textarea'].includes(element.localName) ||
        element.hasAttribute('aria-label') ||
        element.hasAttribute('aria-labelledby')
          ? matches(accessibleName(element), matcher, element, options.exact)
          : false,
      ),
  PlaceholderText:
    (matcher: Matcher, options: MatchOptions = {}): Finder =>
    (container) =>
      all(container, options.hidden).filter((element) =>
        matches(
          element.getAttribute('placeholder'),
          matcher,
          element,
          options.exact,
        ),
      ),
  TestId:
    (id: Matcher, options: MatchOptions = {}): Finder =>
    (container) =>
      all(container, true).filter((element) =>
        matches(
          element.getAttribute('data-testid'),
          id,
          element,
          options.exact,
        ),
      ),
  DisplayValue:
    (matcher: Matcher, options: MatchOptions = {}): Finder =>
    (container) =>
      all(container, options.hidden).filter(
        (element) =>
          ['input', 'select', 'textarea'].includes(element.localName) &&
          matches(
            (element as HTMLInputElement).value,
            matcher,
            element,
            options.exact,
          ),
      ),
}

type FinderArgs<K extends keyof typeof finders> = Parameters<
  (typeof finders)[K]
>

export class QueryError extends Error {}

function describeQuery(kind: string, args: unknown[]): string {
  return `${kind}(${args
    .filter((item) => item !== undefined)
    .map((item) =>
      typeof item === 'string' ? JSON.stringify(item) : String(item),
    )
    .join(', ')})`
}

function prettyDom(container: ParentNode): string {
  const html =
    (container as Element).outerHTML ??
    (container as Document).body?.outerHTML ??
    ''
  return html.length > 2000 ? `${html.slice(0, 2000)}…` : html
}

export interface WaitOptions {
  timeout?: number
  interval?: number
}

/** Retries `callback` until it stops throwing (or returns), up to `timeout` ms. */
export async function waitFor<T>(
  callback: () => T | Promise<T>,
  { timeout = 1000, interval = 20 }: WaitOptions = {},
): Promise<T> {
  const start = Date.now()
  let last: unknown
  for (;;) {
    try {
      return await callback()
    } catch (error) {
      last = error
    }
    if (Date.now() - start >= timeout) throw last
    await new Promise((resolve) => setTimeout(resolve, interval))
  }
}

type Queries = {
  [K in keyof typeof finders as `getBy${K}`]: (
    ...args: FinderArgs<K>
  ) => HTMLElement
} & {
  [K in keyof typeof finders as `getAllBy${K}`]: (
    ...args: FinderArgs<K>
  ) => HTMLElement[]
} & {
  [K in keyof typeof finders as `queryBy${K}`]: (
    ...args: FinderArgs<K>
  ) => HTMLElement | null
} & {
  [K in keyof typeof finders as `queryAllBy${K}`]: (
    ...args: FinderArgs<K>
  ) => HTMLElement[]
} & {
  [K in keyof typeof finders as `findBy${K}`]: (
    ...args: [...FinderArgs<K>, WaitOptions?]
  ) => Promise<HTMLElement>
} & {
  [K in keyof typeof finders as `findAllBy${K}`]: (
    ...args: [...FinderArgs<K>, WaitOptions?]
  ) => Promise<HTMLElement[]>
}

/** Queries bound to `container`, in Testing Library's six variants. */
export function within(container: ParentNode): Queries {
  const queries: Record<string, unknown> = {}
  for (const kind of Object.keys(finders) as (keyof typeof finders)[]) {
    const make = finders[kind] as (...args: unknown[]) => Finder
    const run = (args: unknown[]): HTMLElement[] =>
      make(...args)(container) as HTMLElement[]
    const getAll = (args: unknown[]): HTMLElement[] => {
      const found = run(args)
      if (!found.length)
        throw new QueryError(
          `Unable to find an element by ${describeQuery(kind, args)}.\n\n${prettyDom(container)}`,
        )
      return found
    }
    const get = (args: unknown[]): HTMLElement => {
      const found = getAll(args)
      if (found.length > 1)
        throw new QueryError(
          `Found ${found.length} elements by ${describeQuery(kind, args)}; use getAllBy${kind}.`,
        )
      return found[0] as HTMLElement
    }
    const split = (
      args: unknown[],
      arity: number,
    ): [unknown[], WaitOptions] => [
      args.slice(0, arity),
      (args[arity] as WaitOptions | undefined) ?? {},
    ]
    // (matcher, options), then the wait options.
    const arity = 2
    queries[`getBy${kind}`] = (...args: unknown[]) => get(args)
    queries[`getAllBy${kind}`] = (...args: unknown[]) => getAll(args)
    queries[`queryBy${kind}`] = (...args: unknown[]) => {
      const found = run(args)
      if (found.length > 1)
        throw new QueryError(
          `Found ${found.length} elements by ${describeQuery(kind, args)}; use queryAllBy${kind}.`,
        )
      return found[0] ?? null
    }
    queries[`queryAllBy${kind}`] = (...args: unknown[]) => run(args)
    queries[`findBy${kind}`] = (...args: unknown[]) => {
      const [rest, options] = split(args, arity)
      return waitFor(() => get(rest), options)
    }
    queries[`findAllBy${kind}`] = (...args: unknown[]) => {
      const [rest, options] = split(args, arity)
      return waitFor(() => getAll(rest), options)
    }
  }
  return queries as Queries
}

/** Queries over `document.body`. */
export const screen: Queries & { debug(): string } = new Proxy(
  {} as Queries & { debug(): string },
  {
    get(_, key) {
      if (key === 'debug') return () => prettyDom(document.body)
      return (within(document.body) as Record<PropertyKey, unknown>)[key]
    },
  },
)

export interface RenderOptions {
  /** Where to mount; default a new `<div>` appended to `document.body`. */
  container?: HTMLElement
  /** Wraps the app, for context providers or a router. */
  wrapper?: (props: { children: Child }) => Child
}

export type RenderResult = Queries & {
  container: HTMLElement
  /** Disposes the app's owner tree and removes its nodes. */
  unmount(): void
  /** The container's HTML, for snapshots and failure messages. */
  html(): string
}

const mounted = new Set<() => void>()

/** Mounts `app` with the real DOM renderer and returns bound queries. */
export function render(
  app: () => Child,
  options: RenderOptions = {},
): RenderResult {
  const container =
    options.container ??
    document.body.appendChild(document.createElement('div'))
  const wrapper = options.wrapper
  const dispose = renderApp(
    (wrapper ? () => wrapper({ children: app() }) : app) as never,
    container,
  )
  let done = false
  const unmount = (): void => {
    if (done) return
    done = true
    mounted.delete(unmount)
    dispose()
    if (!options.container) container.remove()
  }
  mounted.add(unmount)
  return Object.assign(within(container), {
    container,
    unmount,
    html: () => container.innerHTML,
  })
}

/** Unmounts everything `render` mounted. Call it after each test. */
export function cleanup(): void {
  for (const unmount of [...mounted]) unmount()
}

/**
 * Runs `fn` inside its own root, for testing signals, computeds, and effects
 * without a DOM; `dispose` runs the root's cleanups.
 */
export function renderRoot<T>(fn: () => T): { result: T; dispose(): void } {
  let dispose!: () => void
  const result = createRoot((done) => {
    dispose = done
    return fn()
  })
  return { result, dispose }
}

type EventInit = Record<string, unknown>
const eventTypes = {
  click: ['click', 'MouseEvent'],
  dblClick: ['dblclick', 'MouseEvent'],
  mouseDown: ['mousedown', 'MouseEvent'],
  mouseUp: ['mouseup', 'MouseEvent'],
  mouseOver: ['mouseover', 'MouseEvent'],
  mouseEnter: ['mouseenter', 'MouseEvent'],
  mouseLeave: ['mouseleave', 'MouseEvent'],
  pointerDown: ['pointerdown', 'PointerEvent'],
  pointerUp: ['pointerup', 'PointerEvent'],
  keyDown: ['keydown', 'KeyboardEvent'],
  keyUp: ['keyup', 'KeyboardEvent'],
  focus: ['focus', 'FocusEvent'],
  blur: ['blur', 'FocusEvent'],
  focusIn: ['focusin', 'FocusEvent'],
  focusOut: ['focusout', 'FocusEvent'],
  input: ['input', 'InputEvent'],
  change: ['change', 'Event'],
  submit: ['submit', 'SubmitEvent'],
  scroll: ['scroll', 'Event'],
} as const satisfies Record<string, readonly [string, string]>

function create(
  target: EventTarget,
  type: string,
  kind: string,
  init: EventInit,
): Event {
  const view = ((target as Node).ownerDocument?.defaultView ??
    globalThis) as unknown as Record<string, typeof Event>
  const Ctor = view[kind] ?? view.Event ?? Event
  const bubbles = ![
    'focus',
    'blur',
    'mouseenter',
    'mouseleave',
    'scroll',
  ].includes(type)
  return new Ctor(type, { bubbles, cancelable: true, composed: true, ...init })
}

type FireEvent = ((target: EventTarget, event: Event) => boolean) & {
  [K in keyof typeof eventTypes]: (
    target: EventTarget,
    init?: EventInit,
  ) => boolean
}

/** Dispatches DOM events; helpers create the right event type, bubbling. */
export const fireEvent = Object.assign(
  (target: EventTarget, event: Event) => target.dispatchEvent(event),
  Object.fromEntries(
    Object.entries(eventTypes).map(([name, [type, kind]]) => [
      name,
      (target: EventTarget, init: EventInit = {}) => {
        // `{ target: { value } }` sets properties first, as in Testing Library.
        const rest = { ...init }
        if (rest.target && typeof rest.target === 'object')
          Object.assign(target, rest.target)
        delete rest.target
        return target.dispatchEvent(create(target, type, kind, rest))
      },
    ]),
  ),
) as unknown as FireEvent

function setValue(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): void {
  const prototype = Object.getPrototypeOf(element) as object
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set
  if (setter) setter.call(element, value)
  else element.value = value
}

/** Interactions as a user performs them: focus, pointer, keys, input. */
export const user = {
  async click(element: Element): Promise<void> {
    fireEvent.pointerDown(element)
    fireEvent.mouseDown(element)
    if (element instanceof HTMLElement && element.tabIndex >= -1)
      element.focus()
    fireEvent.pointerUp(element)
    fireEvent.mouseUp(element)
    if (element instanceof HTMLElement) element.click()
    else fireEvent.click(element)
    await flush()
  },
  async type(element: Element, text: string): Promise<void> {
    const field = element as HTMLInputElement
    field.focus?.()
    for (const character of text) {
      fireEvent.keyDown(field, { key: character })
      setValue(field, `${field.value}${character}`)
      fireEvent.input(field, { data: character, inputType: 'insertText' })
      fireEvent.keyUp(field, { key: character })
    }
    await flush()
  },
  async clear(element: Element): Promise<void> {
    const field = element as HTMLInputElement
    field.focus?.()
    setValue(field, '')
    fireEvent.input(field, { inputType: 'deleteContentBackward' })
    await flush()
  },
  async selectOptions(
    element: Element,
    values: string | string[],
  ): Promise<void> {
    const select = element as HTMLSelectElement
    const wanted = new Set(Array.isArray(values) ? values : [values])
    for (const option of select.options)
      option.selected =
        wanted.has(option.value) || wanted.has(option.textContent ?? '')
    fireEvent.input(select)
    fireEvent.change(select)
    await flush()
  },
  async check(element: Element): Promise<void> {
    await user.click(element)
  },
  async keyboard(element: Element, key: string): Promise<void> {
    fireEvent.keyDown(element, { key })
    fireEvent.keyUp(element, { key })
    await flush()
  },
}

/** Lets pending microtasks (promise reactions, settled loaders) run. */
export async function flush(rounds = 5): Promise<void> {
  for (let i = 0; i < rounds; i++) await Promise.resolve()
}

export interface Deferred<T> {
  promise: Promise<T>
  resolve(value: T): void
  reject(reason?: unknown): void
}

/** A promise you settle by hand. */
export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

export interface ControlledLoader<K, T> {
  /** Pass this as a resource fetcher or query function. */
  load: (key: K) => Promise<T>
  /** Every key requested, in order. */
  calls: K[]
  /** Settles every pending request for `key`, then flushes. */
  resolve(key: K, value: T): Promise<void>
  reject(key: K, reason: unknown): Promise<void>
  /** Requests not settled yet. */
  pending(): K[]
}

/**
 * A loader whose requests stay pending until the test settles them: data
 * loading without timers, in any order the test chooses.
 */
export function controlledLoader<K, T>(): ControlledLoader<K, T> {
  const waiting: { key: K; deferred: Deferred<T> }[] = []
  const calls: K[] = []
  // Every pending request for `key`: a component that remounts (a Suspense
  // boundary falling back without a transition) asks again for the same key.
  const take = (key: K): Deferred<T>[] => {
    const found = waiting.filter((item) => Object.is(item.key, key))
    if (!found.length) throw new Error(`No pending request for ${String(key)}`)
    for (const item of found) waiting.splice(waiting.indexOf(item), 1)
    return found.map((item) => item.deferred)
  }
  return {
    calls,
    load(key) {
      calls.push(key)
      const request = deferred<T>()
      waiting.push({ key, deferred: request })
      return request.promise
    },
    async resolve(key, value) {
      // Let remounts queued by the change that asked for `key` ask first.
      await flush()
      for (const request of take(key)) request.resolve(value)
      await flush()
    },
    async reject(key, reason) {
      await flush()
      for (const request of take(key)) request.reject(reason)
      await flush()
    },
    pending: () => waiting.map((item) => item.key),
  }
}

// Clean up after each test when the runner exposes `afterEach` globally.
const hook = (globalThis as { afterEach?: (fn: () => void) => void }).afterEach
if (typeof hook === 'function') hook(cleanup)

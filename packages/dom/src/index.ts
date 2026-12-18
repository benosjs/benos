import { batch, computed, createRoot, onCleanup, untrack } from '@benosjs/core'
import {
  claimInternalOrdinal,
  createInternalOwner,
  createRenderEffect,
  disposeInternalOwner,
  getInternalProviderOwner,
  hasPendingMounts,
  internalState,
  notifyMount,
  reportInternalError,
  runWithOwner,
  setInternalErrorHandler,
  setInternalOwnerGate,
} from '@benosjs/core/internal'
import type { InternalOwner } from '@benosjs/core/internal'
import type { ReadonlySignal } from '@benosjs/core'
import type {
  DirectBindingDefinition,
  DirectTemplateDefinition,
  DirectTemplateDescriptor,
  DirectValues,
} from './experimental-direct.js'
import type {
  EventHandler as GeneratedEventHandler,
  GeneratedAttributes,
  GeneratedIntrinsicElements,
  Style as GeneratedStyle,
} from './generated-jsx.js'

export type Child =
  JSX.Element | string | number | boolean | null | undefined | readonly Child[]

type Props = Record<PropertyKey, unknown>
export type Component<P extends object = Props> = (props: Readonly<P>) => Child
type ControlKind =
  'show' | 'for' | 'switch' | 'match' | 'dynamic' | 'portal' | 'boundary'

interface ElementDescriptor {
  readonly kind: 'element'
  readonly tag: string
  readonly props: Props
  readonly namespace: 'html' | 'svg' | 'mathml'
}

interface ComponentDescriptor {
  readonly kind: 'component'
  readonly component: Component
  readonly props: Props
}

interface TemplateDescriptor {
  readonly kind: 'template'
  readonly plan: TemplatePlan
  readonly setup: (scope: TemplateScope) => void
}

type Descriptor =
  | ElementDescriptor
  | ComponentDescriptor
  | TemplateDescriptor
  | DirectTemplateDescriptor

const fragment = Symbol('benos.fragment')
export const Fragment = fragment
const controlKinds = new WeakMap<object, ControlKind>()
/**
 * Marker, insertion, removal, and staging operations a host gives an internal
 * control (Suspense, RouterOutlet), so one mount function serves the DOM and
 * server hosts.
 */
export interface InternalHost<N = Node> {
  comment(parent: N, before?: N | null): N
  insert(parent: N, node: N, before: N | null): void
  remove(node: N): void
  stage(
    renderChild: () => Child,
    target: N,
  ): {
    owner: InternalOwner
    nodes: N[]
    commit: (before?: N | null) => void
    dispose: () => void
    /** Takes a stage claimed in place back out of the document until commit. */
    hold?: () => void
  }
}
type InternalControls = WeakMap<
  object,
  (
    props: Props,
    parent: Node,
    before: Node | null,
    owner: InternalOwner,
    host: InternalHost,
  ) => Node[]
>
const internalControls = ((
  globalThis as typeof globalThis & {
    __benosDomControls?: InternalControls
  }
).__benosDomControls ??= new WeakMap())
const development =
  (
    globalThis as typeof globalThis & {
      process?: { env?: { NODE_ENV?: string } }
    }
  ).process?.env?.NODE_ENV !== 'production'
const childrenDiagnostics = process.env.NODE_ENV !== 'production'

// Development-only devtools reporting (docs/architecture/devtools.md). Each
// use is a standalone `if (devtoolsBuild && devtools…)` statement; the
// production build folds `devtoolsBuild` to false and drops all of it. The
// run-time `development` above must not be used for this: it survives into
// production bundles.
const devtoolsBuild = process.env.NODE_ENV !== 'production'
type DevtoolsBindingKind = 'attribute' | 'text' | 'child' | 'event'
interface DomDevtoolsReporter {
  sink: { dispatch(event: Event, element: Element): void } | null
  /** Whether bindings are recorded; checked before building a report. */
  recording: boolean
  host(owner: InternalOwner, host: Node, range: DomRange): void
  component(
    owner: InternalOwner,
    descriptor: object,
    range: DomRange,
    control: string | undefined,
  ): void
  binding(
    target: Node,
    kind: DevtoolsBindingKind,
    name: string | undefined,
    source: unknown,
    slot?: number,
    handler?: () => unknown,
  ): void
}
const devtools: DomDevtoolsReporter | undefined = devtoolsBuild
  ? (
      globalThis as typeof globalThis & {
        __BENOS_DEVTOOLS_HOOK__?: {
          dom?: (adapter: object) => DomDevtoolsReporter | undefined
        }
      }
    ).__BENOS_DEVTOOLS_HOOK__?.dom?.({
      protocol: 1,
      benos: process.env.BENOS_VERSION ?? 'source',
    })
  : undefined

interface ChildrenMountState {
  active: number
  warned: boolean
}

let childrenMountStates: WeakMap<object, ChildrenMountState> | undefined

function markChildrenValue(value: Child): void {
  if (
    !childrenDiagnostics ||
    ((typeof value !== 'object' || value === null) &&
      typeof value !== 'function')
  )
    return
  ;(childrenMountStates ??= new WeakMap()).set(value as object, {
    active: 0,
    warned: false,
  })
}

function claimChildrenValue(value: Child, owner: InternalOwner): void {
  if (!childrenDiagnostics || !childrenMountStates) return
  if (
    (typeof value !== 'object' || value === null) &&
    typeof value !== 'function'
  )
    return
  const state = childrenMountStates.get(value as object)
  if (!state) return
  if (state.active > 0 && !state.warned) {
    state.warned = true
    console.warn(
      'A children() value was mounted more than once; create a fresh child descriptor for each location.',
    )
  }
  state.active++
  runWithOwner(owner, () =>
    onCleanup(() => {
      state.active--
      if (state.active === 0) state.warned = false
    }),
  )
}

function markControl<T extends object>(fn: T, kind: ControlKind): T {
  controlKinds.set(fn, kind)
  return fn
}

function copyProps(value: unknown): Props {
  const source = value && typeof value === 'object' ? value : {}
  const result = Object.create(Object.getPrototypeOf(source)) as Props
  Object.defineProperties(result, Object.getOwnPropertyDescriptors(source))
  return result
}

function isComponent(value: unknown): value is Component {
  return typeof value === 'function'
}

export function jsx(
  type: string | typeof Fragment | Component,
  props: unknown,
  key?: unknown,
): JSX.Element {
  const next = copyProps(props)
  if (key !== undefined)
    Object.defineProperty(next, 'key', {
      configurable: true,
      enumerable: false,
      value: key,
    })
  if (type === fragment)
    return { kind: 'component', component: FragmentComponent, props: next }
  if (typeof type === 'string')
    return {
      kind: 'element',
      tag: type,
      props: next,
      namespace: namespaceFor(type, 'html'),
    }
  if (!isComponent(type)) throw new Error('Invalid Benos JSX element type')
  return { kind: 'component', component: type, props: next }
}

export function jsxs(
  type: string | typeof Fragment | Component,
  props: unknown,
  key?: unknown,
): JSX.Element {
  return jsx(type, props, key)
}

export function jsxDEV(
  type: string | typeof Fragment | Component,
  props: unknown,
  key?: unknown,
  _isStaticChildren?: boolean,
  _source?: unknown,
  _self?: unknown,
): JSX.Element {
  void _isStaticChildren
  void _source
  void _self
  return jsx(type, props, key)
}

function FragmentComponent(props: Props): Child {
  return props.children as Child
}

function namespaceFor(
  tag: string,
  parent: 'html' | 'svg' | 'mathml',
): 'html' | 'svg' | 'mathml' {
  if (tag === 'svg') return 'svg'
  if (tag === 'math') return 'mathml'
  if (parent === 'svg') return 'svg'
  if (parent === 'mathml') return 'mathml'
  return 'html'
}

interface DomRange {
  /**
   * Read when needed and never kept: a slot, and a list of ranges that holds
   * one, build this on each read, because a slot's nodes change after mount.
   */
  readonly nodes: Node[]
  readonly owner: InternalOwner
}

interface Mounted {
  range: DomRange
  owner: InternalOwner
}

// A slot is its own range: its branch's nodes (or a list's rows), then its
// marker while the marker is in the DOM, read on each access. Parents keep
// the slot, and its nodes change after they are built: the first render is
// deferred, a singleton branch drops the marker, and a portal moves into its
// target.
class Slot implements DomRange {
  declare parent: Node
  declare marker: Comment
  declare after: Node | null
  declare current: Mounted | null
  declare initialized: boolean
  declare value: Child
  /** A list's rows, which stand in for `current` while it has any. */
  declare rows: ForEntry[] | undefined
  /** The slot's child ordinal under its owner; every branch reuses it. */
  declare readonly ordinal: number
  declare readonly owner: InternalOwner
  constructor(
    parent: Node,
    marker: Comment,
    owner: InternalOwner,
    ordinal: number,
  ) {
    this.parent = parent
    this.marker = marker
    this.after = marker.nextSibling
    this.current = null
    this.initialized = false
    this.value = undefined
    this.rows = undefined
    this.ordinal = ordinal
    this.owner = owner
    runWithOwner(owner, () =>
      onCleanup(() => {
        disposeMounted(this.current)
        this.current = null
        this.rows = undefined
        domHost.remove(this.marker)
      }),
    )
  }
  get nodes(): Node[] {
    const nodes =
      this.current?.range.nodes ??
      this.rows?.flatMap((row) => row.range.nodes) ??
      []
    return this.marker.parentNode ? [...nodes, this.marker] : nodes
  }
}

// Ranges of which one or more is a slot, read on each access for that reason.
class RangeList implements DomRange {
  declare readonly parts: readonly DomRange[]
  declare readonly owner: InternalOwner
  constructor(parts: readonly DomRange[], owner: InternalOwner) {
    this.parts = parts
    this.owner = owner
  }
  get nodes(): Node[] {
    return this.parts.flatMap((part) => part.nodes)
  }
}

type Key = string | symbol

function ownerDocumentOf(node: Node): Document {
  if (node instanceof Document) return node
  const document = node.ownerDocument
  if (!document) throw new Error('Benos DOM node has no owner document')
  return document
}

// A staged range can move out of the fragment it was mounted into, so an
// anchor's current parent wins over the parent captured at setup.
function insert(parent: Node, node: Node, before: Node | null): void {
  // A claimed node is already in place; moving it would drop focus and state.
  const target = before?.parentNode ?? parent
  if (claim && node.parentNode === target) return
  target.insertBefore(node, before)
}

/**
 * The hydrate entry's claim hook. While set, creation sites ask it for the
 * server-rendered node at a position and skip their first attribute write;
 * it answers `undefined` for positions it does not cover.
 */
type ClaimKind =
  | 'text'
  | 'comment'
  | 'marker'
  | 'element'
  | 'template'
  | 'direct'
  | 'stage'
  | 'write'
let claim:
  | ((
      kind: ClaimKind,
      parent: Node,
      before: Node | null,
      arg?: unknown,
    ) => unknown)
  | null = null

function connected(nodes: Node[]): boolean {
  return nodes.length > 0 && nodes.every((node) => node.isConnected)
}

function rangeConnected(range: DomRange): boolean {
  return connected(range.nodes)
}

function removeRange(range: DomRange): void {
  for (const node of range.nodes) domHost.remove(node)
}

function moveRange(range: DomRange, parent: Node, before: Node | null): void {
  for (const node of range.nodes) insert(parent, node, before)
}

function disposeMounted(mounted: Mounted | null): void {
  if (!mounted) return
  disposeInternalOwner(mounted.owner)
  removeRange(mounted.range)
}

function ensureSlotMarker(slot: Slot): void {
  if (slot.marker.parentNode) return
  const nodes = slot.nodes
  const last = nodes[nodes.length - 1]
  if (last?.parentNode) insert(last.parentNode, slot.marker, last.nextSibling)
  else
    insert(
      slot.parent,
      slot.marker,
      slot.after?.parentNode === slot.parent ? slot.after : null,
    )
}

function updateSlot(
  slot: Slot,
  value: Child,
  owner: InternalOwner,
  createBranch: (owner: InternalOwner, before: Node | null) => Mounted,
): void {
  const current = slot.current?.range.nodes
  const currentNode = current?.[0]
  if (
    currentNode instanceof Text &&
    current?.length === 1 &&
    (typeof value === 'string' || typeof value === 'number')
  ) {
    currentNode.data = String(value)
    slot.value = value
    slot.initialized = true
    return
  }
  if (slot.current && slot.initialized && Object.is(slot.value, value)) return
  ensureSlotMarker(slot)
  disposeMounted(slot.current)
  slot.current = null
  const branch = runWithOwner(owner, () =>
    createInternalOwner(
      'branch',
      () => (slot.current ? rangeConnected(slot.current.range) : false),
      undefined,
      slot.ordinal,
    ),
  )
  try {
    slot.current = createBranch(branch, slot.marker)
    slot.value = value
    slot.initialized = true
    const nodes = slot.current.range.nodes
    if (nodes.length === 1 && nodes[0]?.nodeType === Node.ELEMENT_NODE)
      domHost.remove(slot.marker)
    if (connected(nodes)) notifyMount(branch)
    else trackMount(branch, slot.current.range)
  } catch (error) {
    disposeInternalOwner(branch)
    throw error
  }
}

function createSlot(
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
): Slot {
  const marker =
    (claim?.('marker', parent, before) as Comment | undefined) ??
    (domHost.comment(parent) as Comment)
  insert(parent, marker, before)
  return new Slot(
    parent,
    marker,
    owner,
    runWithOwner(owner, claimInternalOrdinal),
  )
}

function holdsSlot(range: DomRange): boolean {
  return range instanceof Slot || range instanceof RangeList
}

function mountValue(
  value: Child,
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
  providerHandled = false,
  share = false,
): DomRange {
  const providerOwner = providerHandled ? null : getInternalProviderOwner(value)
  if (providerOwner)
    return mountValue(value as Child, parent, before, providerOwner, true)
  if (childrenDiagnostics) claimChildrenValue(value, owner)
  if (Array.isArray(value)) {
    const values = value.flat(Infinity) as Child[]
    if (values.length === 1) return mountValue(values[0], parent, before, owner)
    const ranges: DomRange[] = []
    const nodes: Node[] = []
    for (const item of values) {
      const range = mountValue(item, parent, before, owner)
      ranges.push(range)
      nodes.push(...range.nodes)
    }
    // A list holding a slot reads its nodes on each access; any other keeps
    // one list, since its items' nodes never change.
    if (ranges.some(holdsSlot)) return new RangeList(ranges, owner)
    if (nodes.length > 0) return { nodes, owner }
    const empty = domHost.comment(parent, before)
    insert(parent, empty, before)
    return { nodes: [empty], owner }
  }
  if (value === null || value === undefined || typeof value === 'boolean') {
    const empty = domHost.comment(parent, before)
    insert(parent, empty, before)
    return { nodes: [empty], owner }
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const text =
      (claim?.('text', parent, before, String(value)) as Text | undefined) ??
      ownerDocumentOf(parent).createTextNode(String(value))
    insert(parent, text, before)
    return { nodes: [text], owner }
  }
  if (typeof value !== 'object')
    throw new Error('Unsupported Benos child value')
  const descriptor = value as Descriptor
  if (descriptor.kind === 'element')
    return mountElement(descriptor, parent, before, owner)
  if (descriptor.kind === 'component')
    return mountComponent(descriptor, parent, before, owner, share)
  if (descriptor.kind === 'template')
    return mountTemplate(descriptor, parent, before, owner)
  return mountDirectTemplate(descriptor, parent, before, owner)
}

function mountElement(
  descriptor: ElementDescriptor,
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
): DomRange {
  const document = ownerDocumentOf(parent)
  const parentNamespace =
    parent.nodeType === Node.ELEMENT_NODE
      ? (parent as Element).localName === 'foreignObject'
        ? 'html'
        : (parent as Element).namespaceURI === 'http://www.w3.org/2000/svg'
          ? 'svg'
          : (parent as Element).namespaceURI ===
              'http://www.w3.org/1998/Math/MathML'
            ? 'mathml'
            : 'html'
      : 'html'
  const namespace = namespaceFor(descriptor.tag, parentNamespace)
  const element =
    (claim?.('element', parent, before, [descriptor.tag, namespace]) as
      Element | undefined) ??
    (namespace === 'html'
      ? document.createElement(descriptor.tag)
      : document.createElementNS(
          namespace === 'svg'
            ? 'http://www.w3.org/2000/svg'
            : 'http://www.w3.org/1998/Math/MathML',
          descriptor.tag,
        ))
  insert(parent, element, before)
  const range: DomRange = { nodes: [element], owner }
  runWithOwner(owner, () => {
    onCleanup(() => removeRange(range))
    applyProps(element, descriptor.props, owner, namespace)
  })
  return range
}

function readProp(props: Props, key: PropertyKey): unknown {
  return untrack(() => props[key])
}

function isGetter(props: Props, key: PropertyKey): boolean {
  return Boolean(Object.getOwnPropertyDescriptor(props, key)?.get)
}

const booleanAttributes = new Set([
  'allowfullscreen',
  'async',
  'autofocus',
  'autoplay',
  'checked',
  'controls',
  'default',
  'defer',
  'disabled',
  'formnovalidate',
  'hidden',
  'ismap',
  'itemscope',
  'loop',
  'multiple',
  'muted',
  'nomodule',
  'novalidate',
  'open',
  'playsinline',
  'readonly',
  'required',
  'reversed',
  'selected',
])
const propertyNames = new Set(['value', 'checked', 'selected', 'selectedIndex'])
const urlAttributes = new Set([
  'href',
  'src',
  'action',
  'formaction',
  'poster',
  'xlink:href',
])
const delegatedEvents = new Set([
  'click',
  'input',
  'change',
  'keydown',
  'keyup',
  'pointerdown',
  'pointerup',
  'submit',
  'focusin',
  'focusout',
  'dblclick',
])

type EventHandlerGetter = () => unknown
type EventSlot = EventHandlerGetter | EventHandlerGetter[]
interface EventHub {
  root: Document | ShadowRoot
  byType: Map<string, Map<Element, EventSlot>>
  /** Direct-template handlers per type, which live on their elements. */
  direct: Map<string, number>
  listeners: Map<string, EventListener>
}

/**
 * A direct template's delegated handler is not recorded in the hub: its
 * element carries the template instance under this key, and dispatch reads
 * the handler from the instance's bindings.
 */
const directKeys: Record<string, string> = {}
const directKey = (name: string): string =>
  (directKeys[name] ??= `$$benos:${name}`)
type DirectCarrier = Element & Record<string, DirectInstance | undefined>
const hubs = new WeakMap<Document | ShadowRoot, EventHub>()

function eventName(
  key: PropertyKey,
): { name: string; capture: boolean } | null {
  if (typeof key !== 'string') return null
  if (key.startsWith('on:'))
    return { name: key.slice(3).toLowerCase(), capture: false }
  if (!key.startsWith('on') || key.length < 3) return null
  const capture = key.endsWith('Capture')
  const base = capture ? key.slice(2, -7) : key.slice(2)
  return base ? { name: base.toLowerCase(), capture } : null
}

function rootFor(element: Element): Document | ShadowRoot {
  const root = element.getRootNode()
  // A shadow root is the one fragment with a host.
  if (root.nodeType === 11 && (root as ShadowRoot).host)
    return root as ShadowRoot
  if (!element.ownerDocument)
    throw new Error('Benos element has no owner document')
  return element.ownerDocument
}

function invokeHandler(
  element: Element,
  getHandler: EventHandlerGetter,
  event: Event,
): void {
  if (devtoolsBuild && devtools?.sink) devtools.sink.dispatch(event, element)
  const handler = untrack(getHandler)
  if (typeof handler !== 'function') return
  try {
    const result = batch(() =>
      (handler as (event: Event) => unknown).call(element, event),
    )
    if (result && typeof (result as Promise<unknown>).then === 'function')
      void (result as Promise<unknown>).catch(reportInternalError)
  } catch (error) {
    reportInternalError(error)
  }
}

function getHub(root: Document | ShadowRoot): EventHub {
  const existing = hubs.get(root)
  if (existing) return existing
  const hub: EventHub = {
    root,
    byType: new Map(),
    direct: new Map(),
    listeners: new Map(),
  }
  hubs.set(root, hub)
  return hub
}

/** Handlers on `item` for `name`: a direct template's first, in binding order. */
function handlersAt(
  item: Element,
  name: string,
  hub: EventHub,
): EventHandlerGetter[] | null {
  const instance = (item as DirectCarrier)[directKey(name)]
  const group = hub.byType.get(name)?.get(item)
  if (!instance && !group) return null
  const handlers: EventHandlerGetter[] = []
  if (instance)
    instance.bindings.forEach((binding, index) => {
      if (
        binding.kind === 'event' &&
        binding.name === name &&
        !binding.capture &&
        instance.targets[index] === item
      )
        handlers.push(() =>
          readDirect(instance.values, instance.bindings, index),
        )
    })
  if (group) handlers.push(...(Array.isArray(group) ? group : [group]))
  return handlers
}

function listen(hub: EventHub, name: string): void {
  if (hub.listeners.has(name)) return
  const root = hub.root
  const listener: EventListener = (event) => {
    for (const item of event.composedPath()) {
      if (item === root) break
      if (!(item instanceof Element)) continue
      const handlers = handlersAt(item, name, hub)
      if (!handlers) continue
      for (const handler of handlers) {
        if (event.cancelBubble && item !== event.target) return
        const previousCurrentTarget = Object.getOwnPropertyDescriptor(
          event,
          'currentTarget',
        )
        try {
          Object.defineProperty(event, 'currentTarget', {
            configurable: true,
            value: item,
          })
        } catch {
          continue
        }
        invokeHandler(item, handler, event)
        if (previousCurrentTarget)
          Object.defineProperty(event, 'currentTarget', previousCurrentTarget)
        else
          delete (event as unknown as { currentTarget?: unknown })
            .currentTarget
        if (event.cancelBubble) return
      }
    }
  }
  hub.listeners.set(name, listener)
  root.addEventListener(name, listener)
}

/** Removes the root listener once no handler of that type is left. */
function unlisten(hub: EventHub, name: string): void {
  if (hub.byType.has(name) || hub.direct.get(name)) return
  const listener = hub.listeners.get(name)
  if (listener) hub.root.removeEventListener(name, listener)
  hub.listeners.delete(name)
}

function installDelegated(
  element: Element,
  name: string,
  getHandler: EventHandlerGetter,
): () => void {
  const root = rootFor(element)
  const hub = getHub(root)
  let byElement = hub.byType.get(name)
  if (!byElement) {
    byElement = new Map()
    hub.byType.set(name, byElement)
  }
  const previous = byElement.get(element)
  if (previous === undefined) byElement.set(element, getHandler)
  else if (Array.isArray(previous)) previous.push(getHandler)
  else byElement.set(element, [previous, getHandler])
  listen(hub, name)
  return () => {
    const handlers = byElement?.get(element)
    if (handlers === getHandler) byElement?.delete(element)
    else if (Array.isArray(handlers)) {
      const index = handlers.lastIndexOf(getHandler)
      if (index !== -1) handlers.splice(index, 1)
      if (handlers.length === 0) byElement?.delete(element)
      else if (handlers.length === 1)
        byElement?.set(element, handlers[0] as EventHandlerGetter)
    }
    if (byElement?.size === 0) hub.byType.delete(name)
    unlisten(hub, name)
  }
}

function installEventSlot(
  element: Element,
  name: string,
  getHandler: EventHandlerGetter,
  capture: boolean,
): void {
  if (delegatedEvents.has(name) && !capture) {
    const remove = installDelegated(element, name, getHandler)
    onCleanup(remove)
    return
  }
  const listener: EventListener = (event) =>
    invokeHandler(element, getHandler, event)
  element.addEventListener(name, listener, capture)
  onCleanup(() => element.removeEventListener(name, listener, capture))
}

function installEvent(element: Element, key: PropertyKey, props: Props): void {
  const parsed = eventName(key)
  if (!parsed) return
  if (devtoolsBuild && devtools?.recording)
    devtools.binding(element, 'event', parsed.name, props, undefined, () =>
      untrack(() => props[key]),
    )
  installEventSlot(element, parsed.name, () => props[key], parsed.capture)
}

function isDangerousUrl(value: string): boolean {
  let normalized = value.trim().toLowerCase()
  try {
    normalized = decodeURIComponent(normalized).trim()
  } catch {
    // Keep the original when the value is not valid URI encoding.
  }
  return (
    normalized.startsWith('javascript:') || normalized.startsWith('vbscript:')
  )
}

function setAttributeValue(
  element: Element,
  name: string,
  value: unknown,
  namespace: 'html' | 'svg' | 'mathml',
): void {
  const lower = name.toLowerCase()
  if (booleanAttributes.has(lower)) {
    if (value) element.setAttribute(name, '')
    else element.removeAttribute(name)
    return
  }
  if (value === null || value === undefined) {
    element.removeAttribute(name)
    return
  }
  if (name === 'style' && typeof value === 'object') {
    const style =
      'style' in element ? (element as HTMLElement | SVGElement).style : null
    if (style) {
      for (const key of Reflect.ownKeys(value)) {
        if (typeof key !== 'string') continue
        const next = (value as Record<string, unknown>)[key]
        if (next === null || next === undefined) style.removeProperty(key)
        else style.setProperty(key, String(next))
      }
    }
    return
  }
  const url = urlAttributes.has(lower) && typeof value === 'string'
  if (url && isDangerousUrl(value as string)) {
    element.removeAttribute(name)
    return
  }
  if (url && (value as string).trim().toLowerCase().startsWith('data:')) {
    const imageData =
      lower === 'src' &&
      element.localName === 'img' &&
      /^data:image\//i.test(value.trim())
    if (!imageData) {
      element.removeAttribute(name)
      return
    }
  }
  if (namespace === 'svg' && name === 'xlink:href') {
    element.setAttributeNS('http://www.w3.org/1999/xlink', name, String(value))
    return
  }
  element.setAttribute(name, String(value))
}

function applyOneProp(
  element: Element,
  key: PropertyKey,
  value: unknown,
  namespace: 'html' | 'svg' | 'mathml',
): void {
  // The server wrote a claimed element's values; skipping their first write
  // keeps input the user typed before hydration.
  if (typeof key !== 'string' || claim?.('write', element, null)) return
  if (propertyNames.has(key) && key in element)
    (element as unknown as Record<string, unknown>)[key] = value ?? ''
  else setAttributeValue(element, key, value, namespace)
}

function applyProps(
  element: Element,
  props: Props,
  owner: InternalOwner,
  namespace: 'html' | 'svg' | 'mathml',
): void {
  const keys =
    Object.getPrototypeOf(props) === Object.prototype
      ? Object.keys(props)
      : Reflect.ownKeys(props)
  for (const key of keys) {
    if (key === 'children' || key === 'key') continue
    if (key === 'ref') {
      const ref = readProp(props, key)
      if (typeof ref === 'function') runWithOwner(owner, () => ref(element))
      continue
    }
    if (eventName(key)) {
      installEvent(element, key, props)
      continue
    }
    const update = () => applyOneProp(element, key, props[key], namespace)
    if (devtoolsBuild && devtools?.recording && isGetter(props, key))
      devtools.binding(element, 'attribute', String(key), props)
    if (isGetter(props, key))
      runWithOwner(owner, () => createRenderEffect(update))
    else update()
  }
  if (Object.prototype.hasOwnProperty.call(props, 'children')) {
    if (!isGetter(props, 'children')) {
      const range = mountValue(
        readProp(props, 'children') as Child,
        element,
        null,
        owner,
      )
      runWithOwner(owner, () => onCleanup(() => removeRange(range)))
      return
    }
    const slot = createSlot(element, null, owner)
    if (devtoolsBuild && devtools?.recording)
      devtools.binding(slot.marker, 'child', undefined, props)
    runWithOwner(owner, () =>
      createRenderEffect(() => {
        const value = props.children as Child
        updateSlot(slot, value, owner, (branch, at) => ({
          range: mountValue(value, element, at, branch),
          owner: branch,
        }))
      }),
    )
  }
}

interface ObserverRecord {
  observer: MutationObserver
  pending: Map<InternalOwner, DomRange>
}
const observers = new WeakMap<Document, ObserverRecord>()

function trackMount(owner: InternalOwner, range: DomRange): void {
  if (!hasPendingMounts(owner)) return
  if (rangeConnected(range)) {
    notifyMount(owner)
    return
  }
  const document = range.nodes[0] ? ownerDocumentOf(range.nodes[0]) : null
  if (!document) return
  let record = observers.get(document)
  if (!record) {
    const pending = new Map<InternalOwner, DomRange>()
    const observer = new MutationObserver(() => {
      for (const [waiting, waitingRange] of [...pending]) {
        if (!hasPendingMounts(waiting) || waitingRange.nodes.length === 0) {
          pending.delete(waiting)
          continue
        }
        if (rangeConnected(waitingRange)) {
          notifyMount(waiting)
          if (!hasPendingMounts(waiting)) pending.delete(waiting)
        }
      }
      if (pending.size === 0) {
        observer.disconnect()
        observers.delete(document)
      }
    })
    record = { observer, pending }
    observers.set(document, record)
    observer.observe(document, { childList: true, subtree: true })
  }
  if (record.pending.has(owner)) return
  record.pending.set(owner, range)
  runWithOwner(owner, () =>
    onCleanup(() => {
      record?.pending.delete(owner)
      if (record?.pending.size === 0) {
        record.observer.disconnect()
        observers.delete(document)
      }
    }),
  )
}

function mountComponent(
  descriptor: ComponentDescriptor,
  parent: Node,
  before: Node | null,
  parentOwner: InternalOwner,
  share?: boolean,
): DomRange {
  const kind = controlKinds.get(descriptor.component)
  const internalControl = internalControls.get(descriptor.component)
  let componentRange: DomRange = { nodes: [], owner: parentOwner }
  let output: Child
  // A list item's owner that is still empty becomes the component's owner.
  const owner: InternalOwner = runWithOwner(parentOwner, () =>
    createInternalOwner(
      'component',
      // A job queued while the range was connected can find it detached when
      // it runs (a portal moved into a detached target); the observer then
      // waits for it, as it does for a detached host.
      (): boolean =>
        rangeConnected(componentRange) ||
        (trackMount(owner, componentRange), false),
      undefined,
      undefined,
      share && !kind && !internalControl,
    ),
  )
  try {
    if (internalControl)
      componentRange = {
        nodes: runWithOwner(owner, () =>
          internalControl(descriptor.props, parent, before, owner, domHost),
        ),
        owner,
      }
    else if (kind)
      componentRange = mountControl(
        kind,
        descriptor.props,
        parent,
        before,
        owner,
      )
    else {
      runWithOwner(owner, () => {
        output = untrack(() => descriptor.component(descriptor.props) as Child)
      })
      componentRange = runWithOwner(owner, () =>
        mountValue(output, parent, before, owner),
      )
    }
    // A direct template's own cleanup on this owner already removes its range.
    if (
      (output as Descriptor | null | undefined)?.kind !== 'direct-template' ||
      componentRange.owner !== owner
    )
      runWithOwner(owner, () => onCleanup(() => removeRange(componentRange)))
    if (devtoolsBuild && devtools)
      devtools.component(
        owner,
        descriptor,
        componentRange,
        kind ?? (internalControl ? 'internal' : undefined),
      )
    if (rangeConnected(componentRange)) notifyMount(owner)
    else trackMount(owner, componentRange)
    return componentRange
  } catch (error) {
    try {
      disposeInternalOwner(owner)
    } catch (disposeError) {
      reportInternalError(disposeError)
    }
    throw error
  }
}

function createChildMount(
  value: Child,
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
): Mounted {
  return { range: mountValue(value, parent, before, owner), owner }
}

function mountShow(
  props: Props,
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
): DomRange {
  const slot = createSlot(parent, before, owner)
  runWithOwner(owner, () => {
    // The branch depends on presence only, so a change from one present
    // value to another keeps the branch; its accessor reads the latest value.
    const when = computed(() => props.when)
    const present = computed(() => {
      const value = when()
      return value !== null && value !== undefined && value !== false
    })
    createRenderEffect(() => {
      const child = present() ? props.children : props.fallback
      const value =
        typeof child === 'function'
          ? (child as (value: () => unknown) => Child)(when)
          : (child as Child)
      updateSlot(slot, value, owner, (branch, at) =>
        createChildMount(value, parent, at, branch),
      )
    })
  })
  return slot
}

interface ForEntry {
  key: unknown
  item: unknown
  position: number
  index: ((value?: number, write?: boolean) => number) | undefined
  value: ((value?: unknown, write?: boolean) => unknown) | undefined
  getItem: () => unknown
  getIndex: () => number
  owner: InternalOwner
  range: DomRange
}
const negZeroKey = Object.freeze({ key: '-0' })
const nanKey = Object.freeze({ key: 'NaN' })
function mapKey(value: unknown): unknown {
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return nanKey
    if (Object.is(value, -0)) return negZeroKey
  }
  return value
}
function sameKey(a: unknown, b: unknown): boolean {
  return Object.is(a, b)
}

const removalRanges = new WeakMap<Document, Range>()

// Removes a list's rows with one Range when they sit together right before
// `end`. Anything it skips is still removed row by row after disposal.
function removeRows(entries: ForEntry[], end: Node): void {
  const first = entries[0]?.range.nodes[0]
  const nodes = entries[entries.length - 1]?.range.nodes ?? []
  const last = nodes[nodes.length - 1]
  if (
    !first ||
    first.parentNode !== end.parentNode ||
    last?.nextSibling !== end
  )
    return
  // A list that starts its parent and is followed only by markers (its own,
  // and those of the slots around it) empties the parent at once and puts the
  // markers back; no element of anyone else's leaves the document.
  const parent = end.parentNode as Node
  if (parent.firstChild === first) {
    let markers = 0
    let node: Node | null = end
    for (; node && node.nodeType === 8 && markers < 4; node = node.nextSibling)
      markers++
    if (!node) {
      const after: Node[] = []
      for (let marker: Node | null = end; marker; marker = marker.nextSibling)
        after.push(marker)
      parent.textContent = ''
      for (const marker of after) parent.appendChild(marker)
      return
    }
  }
  // One Range per document, reused: the browser updates every live Range on
  // each later DOM change, so a Range per removal slows every insertion after
  // it until it is collected.
  const document = ownerDocumentOf(first)
  let range = removalRanges.get(document)
  if (!range) removalRanges.set(document, (range = document.createRange()))
  range.setStartBefore(first)
  range.setEndAfter(last)
  range.deleteContents()
}

function lisIndices(values: number[]): Set<number> {
  const tails: number[] = []
  const previous = new Array<number>(values.length).fill(-1)
  for (let index = 0; index < values.length; index++) {
    const value = values[index] as number
    let low = 0
    let high = tails.length
    while (low < high) {
      const middle = (low + high) >> 1
      if ((values[tails[middle] as number] as number) < value) low = middle + 1
      else high = middle
    }
    previous[index] = low > 0 ? (tails[low - 1] as number) : -1
    tails[low] = index
  }
  const result = new Set<number>()
  let cursor = tails[tails.length - 1] ?? -1
  while (cursor >= 0) {
    result.add(cursor)
    cursor = previous[cursor] ?? -1
  }
  return result
}

const noNodes: Node[] = []
const getNothing = (): unknown => undefined

/**
 * A list entry. Its accessors close over the entry alone: a closure made in
 * the reconcile would keep that pass's key arrays and maps alive as long as
 * the row.
 */
function forEntry(
  key: unknown,
  item: unknown,
  position: number,
  keyed: boolean,
  owner: InternalOwner,
): ForEntry {
  const entry: ForEntry = {
    key,
    item,
    position,
    index: undefined,
    value: undefined,
    getItem: getNothing,
    getIndex: getNothing as () => number,
    owner,
    range: { nodes: noNodes, owner },
  }
  entry.getItem = () =>
    keyed ? (entry.value ??= internalState(entry.item))() : entry.item
  entry.getIndex = () => (entry.index ??= internalState(entry.position))()
  return entry
}

function mountFor(
  props: Props,
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
): DomRange {
  const slot = createSlot(parent, before, owner)
  let entries: ForEntry[] = []
  const renderFallback = () => {
    const value = props.fallback as Child
    updateSlot(slot, value, owner, (branch, at) =>
      createChildMount(value, parent, at, branch),
    )
  }
  const reconcile = () => {
    ensureSlotMarker(slot)
    const source = props.each
    const items = Array.isArray(source) ? source : []
    const by =
      typeof props.by === 'function'
        ? (props.by as (value: unknown) => unknown)
        : null
    const keys = items.map((item) => (by ? by(item) : item))
    const seenKeys = new Set<unknown>()
    const effectiveKeys = keys.map((key) => {
      const mapped = mapKey(key)
      if (seenKeys.has(mapped)) {
        if (development)
          console.warn(
            'Duplicate <For> key; treating the extra item as unkeyed.',
          )
        return Object.freeze({ duplicate: key })
      }
      seenKeys.add(mapped)
      return key
    })
    const createEntry = (
      key: unknown,
      item: unknown,
      index: number,
    ): ForEntry => {
      // A keyed item's id segment is its key, so ids survive reordering.
      const itemOwner = runWithOwner(owner, () =>
        createInternalOwner(
          'branch',
          undefined,
          typeof key === 'string' || typeof key === 'number'
            ? `k${encodeURIComponent(key)}`
            : undefined,
        ),
      )
      const entry = forEntry(key, item, index, by !== null, itemOwner)
      let child!: Child
      runWithOwner(itemOwner, () => {
        child =
          typeof props.children === 'function'
            ? (
                props.children as (
                  item: () => unknown,
                  index: () => number,
                ) => Child
              )(entry.getItem, entry.getIndex)
            : (props.children as Child)
      })
      entry.range = mountValue(
        child,
        parent,
        slot.marker,
        itemOwner,
        false,
        true,
      )
      return entry
    }
    const commitEntries = (next: ForEntry[]): void => {
      entries = slot.rows = next
      disposeMounted(slot.current)
      slot.current = null
      if (entries.length === 0) renderFallback()
      else if (
        entries.length === 1 &&
        entries[0]?.range.nodes.length === 1 &&
        entries[0].range.nodes[0]?.nodeType === Node.ELEMENT_NODE
      )
        domHost.remove(slot.marker)
    }
    if (items.length + 1 === entries.length) {
      let index = 0
      while (
        index < items.length &&
        sameKey(entries[index + 1]?.key, effectiveKeys[index])
      )
        index++
      if (index === items.length) {
        const removed = entries[0] as ForEntry
        const next = entries.slice()
        next.shift()
        disposeInternalOwner(removed.owner)
        removeRange(removed.range)
        for (let nextIndex = 0; nextIndex < next.length; nextIndex++) {
          const entry = next[nextIndex] as ForEntry
          entry.item = items[nextIndex]
          entry.position = nextIndex
          entry.value?.(items[nextIndex], true)
          entry.index?.(nextIndex, true)
        }
        commitEntries(next)
        return
      }
    }
    const oldByKey = new Map<unknown, ForEntry>()
    for (const entry of entries) {
      const mapped = mapKey(entry.key)
      if (!oldByKey.has(mapped)) oldByKey.set(mapped, entry)
    }
    const next: ForEntry[] = []
    const used = new Set<ForEntry>()
    for (let index = 0; index < items.length; index++) {
      const key = effectiveKeys[index]
      const previous = oldByKey.get(mapKey(key))
      if (previous && !used.has(previous) && sameKey(previous.key, key)) {
        used.add(previous)
        previous.item = items[index]
        previous.position = index
        previous.value?.(items[index], true)
        previous.index?.(index, true)
        next.push(previous)
        continue
      }
      next.push(createEntry(key, items[index], index))
    }
    // When no old row is kept, they leave the DOM in one operation before
    // they are disposed, so their own removal cleanups find them detached.
    if (used.size === 0)
      removeRows(entries, next[0]?.range.nodes[0] ?? slot.marker)
    for (const entry of entries)
      if (!used.has(entry)) {
        disposeInternalOwner(entry.owner)
        removeRange(entry.range)
      }
    const oldIndexByEntry = new Map<ForEntry, number>()
    entries.forEach((entry, index) => oldIndexByEntry.set(entry, index))
    let prefix = 0
    while (
      prefix < entries.length &&
      prefix < next.length &&
      entries[prefix] === next[prefix]
    )
      prefix++
    let suffix = 0
    while (
      suffix < entries.length - prefix &&
      suffix < next.length - prefix &&
      entries[entries.length - 1 - suffix] === next[next.length - 1 - suffix]
    )
      suffix++
    const middleIndices: number[] = []
    const middleIndexByOld = new Map<number, number>()
    for (let index = prefix; index < next.length - suffix; index++) {
      const oldIndex = oldIndexByEntry.get(next[index] as ForEntry)
      if (oldIndex !== undefined) {
        middleIndexByOld.set(oldIndex, middleIndices.length)
        middleIndices.push(oldIndex)
      }
    }
    const stable = lisIndices(middleIndices)
    for (let index = next.length - suffix - 1; index >= prefix; index--) {
      const entry = next[index] as ForEntry
      const at = next[index + 1]?.range.nodes[0] ?? slot.marker
      const oldIndex = oldIndexByEntry.get(entry)
      if (oldIndex === undefined) moveRange(entry.range, parent, at)
      else if (!stable.has(middleIndexByOld.get(oldIndex) ?? -1))
        moveRange(entry.range, parent, at)
    }
    commitEntries(next)
  }
  runWithOwner(owner, () => createRenderEffect(reconcile))
  return slot
}

function isMatchDescriptor(value: Child): value is ComponentDescriptor {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    (value as Descriptor).kind === 'component' &&
    controlKinds.get((value as ComponentDescriptor).component) === 'match'
  )
}
function flattenChildren(value: Child): Child[] {
  return Array.isArray(value) ? (value.flat(Infinity) as Child[]) : [value]
}

function mountSwitch(
  props: Props,
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
): DomRange {
  const slot = createSlot(parent, before, owner)
  const matches = flattenChildren(props.children as Child).filter(
    isMatchDescriptor,
  )
  runWithOwner(owner, () =>
    createRenderEffect(() => {
      let selected: ComponentDescriptor | undefined
      for (const match of matches) {
        if (
          match.props.when !== null &&
          match.props.when !== undefined &&
          match.props.when !== false
        ) {
          selected = match
          break
        }
      }
      const child = selected ? selected.props.children : props.fallback
      const value =
        typeof child === 'function'
          ? (child as () => Child)()
          : (child as Child)
      updateSlot(slot, value, owner, (branch, at) =>
        createChildMount(value, parent, at, branch),
      )
    }),
  )
  return slot
}

function mountDynamic(
  props: Props,
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
): DomRange {
  const slot = createSlot(parent, before, owner)
  let current: unknown
  runWithOwner(owner, () =>
    createRenderEffect(() => {
      const component = props.component
      if (Object.is(component, current)) return
      current = component
      const nextProps = copyProps(props)
      delete nextProps.component
      const value =
        typeof component === 'string'
          ? jsx(component, nextProps)
          : component
            ? ({
                kind: 'component',
                component: component as Component,
                props: nextProps,
              } as ComponentDescriptor)
            : null
      updateSlot(slot, value, owner, (branch, at) =>
        createChildMount(value, parent, at, branch),
      )
    }),
  )
  return slot
}

function mountPortal(
  props: Props,
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
): DomRange {
  const placeholder = createSlot(parent, before, owner)
  let target: Node | null = null
  let currentChild: Child = undefined
  runWithOwner(owner, () =>
    createRenderEffect(() => {
      const nextTarget = props.mount as Node | null
      if (!nextTarget) return
      const nextChild = props.children as Child
      if (!placeholder.current) {
        domHost.remove(placeholder.marker)
        placeholder.parent = nextTarget
        placeholder.marker = ownerDocumentOf(nextTarget).createComment('')
        insert(nextTarget, placeholder.marker, null)
        updateSlot(placeholder, nextChild, owner, (branch, at) =>
          createChildMount(nextChild, nextTarget, at, branch),
        )
        currentChild = nextChild
        target = nextTarget
      } else if (target !== nextTarget) {
        moveRange(placeholder.current.range, nextTarget, null)
        if (placeholder.marker.parentNode)
          nextTarget.appendChild(placeholder.marker)
        target = nextTarget
        placeholder.parent = nextTarget
        if (rangeConnected(placeholder.current.range))
          notifyMount(placeholder.current.owner)
      }
      if (placeholder.current && !Object.is(currentChild, nextChild)) {
        updateSlot(placeholder, nextChild, owner, (branch, at) =>
          createChildMount(nextChild, nextTarget, at, branch),
        )
        currentChild = nextChild
      }
    }),
  )
  return placeholder
}

function mountBoundary(
  props: Props,
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
): DomRange {
  const slot = createSlot(parent, before, owner)
  let reset = (): void => undefined
  let inFallback = false
  const renderContent = (value: Child): void =>
    updateSlot(slot, value, owner, (branch, at) =>
      createChildMount(value, parent, at, branch),
    )
  const showFallback = (error: unknown): void => {
    if (inFallback) throw error
    inFallback = true
    reset = () => {
      inFallback = false
      renderContent(props.children as Child)
    }
    const fallback = props.fallback
    renderContent(
      typeof fallback === 'function'
        ? (fallback as (error: unknown, retry: () => void) => Child)(
            error,
            reset,
          )
        : (fallback as Child),
    )
  }
  setInternalErrorHandler(owner, (error) => {
    if (inFallback) throw error
    showFallback(error)
  })
  let previousResetKeys: readonly unknown[] | null = null
  runWithOwner(owner, () =>
    createRenderEffect(() => {
      const nextKeys = props.resetKeys
      if (!Array.isArray(nextKeys)) return
      const changed =
        previousResetKeys === null ||
        previousResetKeys.length !== nextKeys.length ||
        nextKeys.some(
          (key, index) => !Object.is(key, previousResetKeys?.[index]),
        )
      previousResetKeys = nextKeys
      if (changed && inFallback) reset()
    }),
  )
  try {
    renderContent(props.children as Child)
  } catch (error) {
    showFallback(error)
  }
  return slot
}

function mountControl(
  kind: ControlKind,
  props: Props,
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
): DomRange {
  if (kind === 'show') return mountShow(props, parent, before, owner)
  if (kind === 'for') return mountFor(props, parent, before, owner)
  if (kind === 'switch') return mountSwitch(props, parent, before, owner)
  if (kind === 'dynamic') return mountDynamic(props, parent, before, owner)
  if (kind === 'portal') return mountPortal(props, parent, before, owner)
  if (kind === 'boundary') return mountBoundary(props, parent, before, owner)
  throw new Error('<Match> must be nested inside <Switch>')
}

interface TemplatePrototype {
  fragment: DocumentFragment
  slots: Map<number, number[]>
}

const templatePrototypes = new WeakMap<
  Document,
  Map<string, TemplatePrototype>
>()

function nodeAtPath(root: Node, path: readonly number[]): Node {
  let node = root
  for (const index of path) {
    const child = node.childNodes.item(index)
    if (!child) throw new Error('Invalid Benos template slot path')
    node = child
  }
  return node
}

function templatePrototype(
  document: Document,
  plan: TemplatePlan,
): TemplatePrototype {
  let byId = templatePrototypes.get(document)
  if (!byId) {
    byId = new Map()
    templatePrototypes.set(document, byId)
  }
  const cached = byId.get(plan.id)
  if (cached) return cached
  const fragment = document.createDocumentFragment()
  // Slot paths are computed once while this document's prototype is built.
  const slots = new Map<number, number[]>()
  const create = (
    instruction: StaticInstruction,
    parent: Node,
    parentPath: readonly number[],
  ): void => {
    const index = parent.childNodes.length
    const path = [...parentPath, index]
    let node: Node
    if (instruction.op === 'text')
      node = document.createTextNode(instruction.value ?? '')
    else if (instruction.op === 'anchor') node = document.createComment('')
    else {
      const namespace = instruction.ns ?? 'html'
      node =
        namespace === 'html'
          ? document.createElement(instruction.tag ?? 'div')
          : document.createElementNS(
              namespace === 'svg'
                ? 'http://www.w3.org/2000/svg'
                : 'http://www.w3.org/1998/Math/MathML',
              instruction.tag ?? 'div',
            )
      for (const [name, value] of instruction.attrs ?? [])
        setAttributeValue(node as Element, name, value, namespace)
    }
    parent.appendChild(node)
    if (instruction.slot !== undefined) slots.set(instruction.slot, path)
    for (const child of instruction.children ?? []) create(child, node, path)
  }
  for (const instruction of plan.nodes) create(instruction, fragment, [])
  const prototype = { fragment, slots }
  byId.set(plan.id, prototype)
  return prototype
}

function mountTemplate(
  descriptor: TemplateDescriptor,
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
): DomRange {
  const claimed = claim?.('template', parent, before, descriptor.plan) as
    { nodes: Node[]; slots: Node[] } | undefined
  let nodes: Node[]
  let slots: Node[]
  if (claimed) ({ nodes, slots } = claimed)
  else {
    const prototype = templatePrototype(
      ownerDocumentOf(parent),
      descriptor.plan,
    )
    const fragment = prototype.fragment.cloneNode(true) as DocumentFragment
    nodes = Array.from(fragment.childNodes)
    // Compiler slot ids are numeric; a sparse array keeps per-instance lookup
    // direct without allocating a Map for every template mount.
    slots = []
    for (const [slot, path] of prototype.slots)
      slots[slot] = nodeAtPath(fragment, path)
    insert(parent, fragment, before)
  }
  let range: DomRange = { nodes, owner }
  let parts: DomRange[] | undefined
  runWithOwner(owner, () => {
    onCleanup(() => removeRange(range))
    descriptor.setup({
      attr(slot, name, get) {
        const element = slots[slot]
        if (devtoolsBuild && devtools?.recording && element instanceof Element)
          devtools.binding(element, 'attribute', name, descriptor.plan, slot)
        if (element instanceof Element)
          createRenderEffect(() => applyOneProp(element, name, get(), 'html'))
      },
      text(slot, get) {
        const node = slots[slot]
        if (devtoolsBuild && devtools?.recording && node instanceof Text)
          devtools.binding(node, 'text', undefined, descriptor.plan, slot)
        if (node instanceof Text)
          createRenderEffect(() => {
            node.data = String(get())
          })
      },
      child(slot, get) {
        const marker = slots[slot]
        if (!(marker instanceof Comment) || !marker.parentNode) return
        const target = new Slot(
          marker.parentNode,
          marker,
          owner,
          claimInternalOrdinal(),
        )
        // A top-level slot stands in for its marker in the template's range.
        if (nodes.length === 1 && nodes[0] === marker) range = target
        else if (nodes.includes(marker)) {
          parts ??= nodes.map((node) => ({ nodes: [node], owner }))
          parts[nodes.indexOf(marker)] = target
          range = new RangeList(parts, owner)
        }
        if (devtoolsBuild && devtools?.recording)
          devtools.binding(marker, 'child', undefined, descriptor.plan, slot)
        runWithOwner(owner, () =>
          createRenderEffect(() => {
            const value = get()
            updateSlot(target, value, owner, (branch, at) =>
              createChildMount(value, target.parent, at, branch),
            )
          }),
        )
      },
      event(slot, name, get) {
        const element = slots[slot]
        if (devtoolsBuild && devtools?.recording && element instanceof Element)
          devtools.binding(element, 'event', name, descriptor.plan, slot, () =>
            untrack(get),
          )
        if (element instanceof Element)
          installEventSlot(element, name, get, false)
      },
    })
  })
  return range
}

/**
 * How a client mount finds one binding's node: keep the first `keep` nodes of
 * the previous binding's route, then at that depth step `side` siblings on
 * from the previous route's node (or, when `side` is -1, go to the `first`-th
 * child of the node at depth `keep`), then descend through `down`, each the
 * index of a child. `end` is the route's length.
 */
interface WalkStep {
  readonly keep: number
  readonly side: number
  readonly first: number
  readonly down: readonly number[]
  readonly end: number
}

/** A direct template's parsed skeleton, per document. */
interface DirectPlan {
  /** As the server sends it: hydration claims against it. */
  readonly template: HTMLTemplateElement
  /**
   * What a client mount clones: the skeleton with its static attributes set
   * (all but properties, which each mount writes), and an empty Text before
   * each child placeholder, which a text value fills in place.
   */
  readonly content: DocumentFragment
  /** Per binding, its route in `content`; a child binding's ends at its Text. */
  readonly walk: readonly WalkStep[]
  /**
   * Static attributes a mount still writes, properties such as `value`, with
   * their paths in `content`.
   */
  readonly properties: DirectTemplateDefinition['attributes']
}

const directPlans = new WeakMap<Document, Map<string, DirectPlan>>()

function routeOf(root: Node, node: Node): number[] {
  const route: number[] = []
  for (let current = node; current !== root; ) {
    let index = 0
    for (let sibling = current.previousSibling; sibling; ) {
      index++
      sibling = sibling.previousSibling
    }
    route.unshift(index)
    current = current.parentNode as Node
  }
  return route
}

function directPlan(
  document: Document,
  definition: DirectTemplateDefinition,
): DirectPlan {
  let byId = directPlans.get(document)
  if (!byId) {
    byId = new Map()
    directPlans.set(document, byId)
  }
  const cached = byId.get(definition.id)
  if (cached) return cached
  const template = document.createElement('template')
  template.innerHTML = definition.html
  const content = template.content.cloneNode(true) as DocumentFragment
  const root = content.firstChild
  if (!(root instanceof Element) || content.lastChild !== root)
    throw new Error(`Invalid direct template ${definition.id}`)
  const properties: [DirectTemplateDefinition['attributes'][number], Node][] =
    []
  for (const attribute of definition.attributes) {
    const target = walkPath(root, attribute.path)
    if (propertyNames.has(attribute.name)) properties.push([attribute, target])
    else if (target instanceof Element)
      setAttributeValue(
        target,
        attribute.name,
        attribute.value,
        attribute.namespace,
      )
  }
  // Every path is resolved before any Text is added, since one shifts the
  // indices of its siblings.
  const targets = definition.bindings
    .map((binding) => walkPath(root, binding.path))
    .map((target, index) => {
      if (
        definition.bindings[index]?.kind !== 'child' ||
        !(target instanceof Comment)
      )
        return target
      const text = document.createTextNode('')
      target.before(text)
      return text
    })
  let previous: number[] = []
  const walk = targets.map((target): WalkStep => {
    const route = routeOf(root, target)
    let keep = 0
    while (
      keep < route.length &&
      keep < previous.length &&
      route[keep] === previous[keep]
    )
      keep++
    const sideways =
      keep < route.length &&
      keep < previous.length &&
      (route[keep] as number) > (previous[keep] as number)
    const step = {
      keep,
      side: sideways
        ? (route[keep] as number) - (previous[keep] as number)
        : -1,
      first: route[keep] ?? 0,
      down: route.slice(keep + 1),
      end: route.length,
    }
    previous = route
    return step
  })
  const plan: DirectPlan = {
    template,
    content,
    walk,
    properties: properties.map(([attribute, target]) => ({
      ...attribute,
      path: routeOf(root, target),
    })),
  }
  byId.set(definition.id, plan)
  return plan
}

// The node at each depth of the route just walked; see `WalkStep`.
const route: Node[] = []

/** Finds every binding's node in a fresh clone, reusing shared routes. */
function walkTargets(root: Node, walk: readonly WalkStep[]): Node[] {
  const targets: Node[] = []
  route[0] = root
  for (const step of walk) {
    let node = route[step.keep] as Node
    if (step.end > step.keep) {
      let count: number
      if (step.side >= 0) {
        node = route[step.keep + 1] as Node
        count = step.side
      } else {
        node = node.firstChild as Node
        count = step.first
      }
      while (count-- > 0) node = node.nextSibling as Node
      let depth = step.keep + 1
      route[depth] = node
      for (const index of step.down) {
        node = node.firstChild as Node
        for (let i = 0; i < index; i++) node = node.nextSibling as Node
        route[++depth] = node
      }
    }
    targets.push(node)
  }
  return targets
}

/**
 * One mounted direct template: its range (the root element), and what its
 * bindings share, so a binding is a render effect over this record and its
 * index instead of a closure of its own.
 */
interface DirectInstance extends DomRange {
  readonly nodes: Node[]
  readonly owner: InternalOwner
  readonly values: DirectValues | undefined
  readonly bindings: DirectTemplateDefinition['bindings']
  /**
   * Per binding: its element; for a child binding, its placeholder, then the
   * Text node it shows (always right before the placeholder), or the Slot it
   * became for any other value.
   */
  readonly targets: (Node | Slot)[]
  /** Set when a delegated handler was installed: the hub that counts it. */
  hub: EventHub | null
}

/** `this` of a binding's render effect; see `createRenderEffect`. */
interface BindingEffect {
  readonly data: DirectInstance
  readonly slot: number
  readonly ordinal: number
}

/**
 * Binding `index`'s value: compiled output passes one reader for all of a
 * template's bindings; hand-written definitions pass values for `get`.
 */
function readDirect(
  values: DirectValues | undefined,
  bindings: DirectTemplateDefinition['bindings'],
  index: number,
): unknown {
  return typeof values === 'function'
    ? values(index)
    : bindings[index]?.get?.(values ?? [])
}

function runAttributeBinding(this: BindingEffect): void {
  const { data, slot } = this
  const binding = data.bindings[slot] as DirectBindingDefinition
  applyOneProp(
    data.targets[slot] as Element,
    binding.name ?? '',
    readDirect(data.values, data.bindings, slot),
    binding.namespace,
  )
}

// A string or number fills the Text node before the placeholder, with no
// slot, branch, or cleanup; any other value removes the text and builds an
// ordinary slot on the placeholder. Hydration claims server markers, so it
// starts with the slot.
function runChildBinding(this: BindingEffect): void {
  const { data, slot: index } = this
  const value = readDirect(data.values, data.bindings, index) as Child
  let target = data.targets[index] as Text | Slot
  if (!(target instanceof Slot)) {
    if (typeof value === 'string' || typeof value === 'number') {
      target.data = String(value)
      return
    }
    const marker = target.nextSibling as Comment
    target.remove()
    // The slot's ordinal was claimed right before this effect was created.
    target = data.targets[index] = new Slot(
      marker.parentNode as Node,
      marker,
      data.owner,
      this.ordinal - 1,
    )
  }
  const slot = target
  updateSlot(slot, value, data.owner, (branch, at) =>
    createChildMount(value, slot.parent, at, branch),
  )
}

/** The node at `path` under `root`, walked by sibling links (no NodeList). */
function walkPath(root: Node, path: readonly number[]): Node {
  let node: Node | null = root
  for (const index of path) {
    node = (node as Node).firstChild
    for (let step = 0; step < index && node; step++) node = node.nextSibling
    if (!node) throw new Error('Invalid Benos template slot path')
  }
  return node as Node
}

function mountDirectTemplate(
  descriptor: DirectTemplateDescriptor,
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
): DomRange {
  const definition = descriptor.definition
  const plan = directPlan(ownerDocumentOf(parent), definition)
  const claimed = claim?.('direct', parent, before, plan.template.content) as
    { root: Element; at: (path: readonly number[]) => Node } | undefined
  const bindings = definition.bindings
  let root: Element
  let targets: (Node | Slot)[]
  if (claimed) {
    root = claimed.root
    for (const attribute of definition.attributes) {
      const target = claimed.at(attribute.path)
      if (target instanceof Element)
        applyOneProp(target, attribute.name, attribute.value, attribute.namespace)
    }
    targets = bindings.map((binding) => claimed.at(binding.path))
  } else {
    // The root element alone, not a fragment around it: cloning and inserting
    // one element is cheaper than moving it out of a fragment.
    root = (plan.content.firstChild as Element).cloneNode(true) as Element
    for (const attribute of plan.properties)
      applyOneProp(
        walkPath(root, attribute.path) as Element,
        attribute.name,
        attribute.value,
        attribute.namespace,
      )
    targets = walkTargets(root, plan.walk)
    insert(parent, root, before)
  }
  const instance: DirectInstance = {
    nodes: [root],
    owner,
    values: descriptor.values,
    bindings,
    targets,
    hub: null,
  }
  runWithOwner(owner, () => {
    onCleanup(removal(instance))
    for (let index = 0; index < bindings.length; index++) {
      const binding = bindings[index] as DirectBindingDefinition
      const target = targets[index] as Node
      if (binding.kind === 'attribute') {
        if (!(target instanceof Element)) continue
        if (devtoolsBuild && devtools?.recording)
          devtools.binding(target, 'attribute', binding.name, binding.loc)
        createRenderEffect(runAttributeBinding, instance, index)
      } else if (binding.kind === 'child') {
        // A client mount's target is the Text before the placeholder.
        const marker = claimed ? target : target.nextSibling
        if (!(marker instanceof Comment) || !marker.parentNode) continue
        if (devtoolsBuild && devtools?.recording)
          devtools.binding(marker, 'child', undefined, binding.loc)
        const ordinal = claimInternalOrdinal()
        if (claimed)
          targets[index] = new Slot(marker.parentNode, marker, owner, ordinal)
        createRenderEffect(runChildBinding, instance, index)
      } else if (binding.kind === 'event' && target instanceof Element) {
        // A delegated handler needs no closure: dispatch reads it from the
        // instance the element carries.
        if (
          !(devtoolsBuild && devtools?.recording) &&
          !binding.capture &&
          delegatedEvents.has(binding.name ?? '')
        )
          delegateDirect(target, binding.name ?? '', instance)
        else bindDirectEvent(target, binding, instance, index)
      }
    }
  })
  return instance
}

/**
 * An instance's teardown, closing over the instance alone: its delegated
 * handlers leave their elements and their hub's count, then its nodes leave
 * the DOM.
 */
function removal(instance: DirectInstance): () => void {
  return () => {
    const hub = instance.hub
    if (hub)
      instance.bindings.forEach((binding, index) => {
        const name = binding.name ?? ''
        if (
          binding.kind !== 'event' ||
          binding.capture ||
          !delegatedEvents.has(name)
        )
          return
        ;(instance.targets[index] as DirectCarrier)[directKey(name)] =
          undefined
        hub.direct.set(name, (hub.direct.get(name) as number) - 1)
        unlisten(hub, name)
      })
    removeRange(instance)
  }
}

function bindDirectEvent(
  target: Element,
  binding: DirectBindingDefinition,
  instance: DirectInstance,
  index: number,
): void {
  const name = binding.name ?? ''
  const read = (): unknown =>
    readDirect(instance.values, instance.bindings, index)
  if (devtoolsBuild && devtools?.recording)
    devtools.binding(target, 'event', binding.name, binding.loc, undefined, () =>
      untrack(read),
    )
  if (binding.capture || !delegatedEvents.has(name)) {
    installEventSlot(target, name, read, binding.capture ?? false)
    return
  }
  delegateDirect(target, name, instance)
}

function delegateDirect(
  target: Element,
  name: string,
  instance: DirectInstance,
): void {
  // Delegated: the element carries the instance, and the hub counts it.
  const hub = (instance.hub ??= getHub(rootFor(target)))
  ;(target as DirectCarrier)[directKey(name)] = instance
  hub.direct.set(name, (hub.direct.get(name) ?? 0) + 1)
  listen(hub, name)
}

export interface TemplatePlan {
  readonly id: string
  readonly nodes: readonly StaticInstruction[]
  readonly slots?: readonly number[]
}
interface StaticInstruction {
  readonly op: 'element' | 'text' | 'anchor'
  readonly tag?: string
  readonly ns?: 'html' | 'svg' | 'mathml'
  readonly slot?: number
  readonly value?: string
  readonly attrs?: readonly (readonly [string, unknown])[]
  readonly children?: readonly StaticInstruction[]
  /** Development output only: where a slot is written, for the devtools. */
  readonly loc?: string
}
export interface TemplateScope {
  attr(slot: number, name: string, get: () => unknown): void
  text(slot: number, get: () => unknown): void
  child(slot: number, get: () => Child): void
  event(slot: number, name: string, get: () => unknown): void
}

function normalizePlan(plan: TemplatePlan | readonly unknown[]): TemplatePlan {
  if (Array.isArray(plan)) {
    const slots = plan[2] as readonly number[] | undefined
    return slots
      ? {
          id: String(plan[0] ?? ''),
          nodes: (plan[1] as readonly StaticInstruction[]) ?? [],
          slots,
        }
      : {
          id: String(plan[0] ?? ''),
          nodes: (plan[1] as readonly StaticInstruction[]) ?? [],
        }
  }
  return plan as TemplatePlan
}
export function template(
  plan: TemplatePlan | readonly unknown[],
): TemplatePlan {
  return normalizePlan(plan)
}
export function instantiate(
  plan: TemplatePlan | readonly unknown[],
  setup: (scope: TemplateScope) => void,
): JSX.Element {
  return { kind: 'template', plan: normalizePlan(plan), setup }
}
export function component<P extends object>(
  fn: Component<P>,
  props: P,
): JSX.Element {
  return {
    kind: 'component',
    component: fn as Component,
    props: copyProps(props),
  }
}
export function dynamicChild(get: () => Child): JSX.Element {
  return instantiate(
    { id: 'dynamic-child', nodes: [{ op: 'anchor', slot: 0 }] },
    (scope) => scope.child(0, get),
  )
}

function snapshotKeys(value: object): Key[] {
  return Reflect.ownKeys(value)
}
function viewFor(props: object, keys: readonly Key[]): Props {
  const keySet = new Set(keys)
  return new Proxy(Object.create(null) as Props, {
    ownKeys: () => [...keys],
    has: (_target, key) => keySet.has(key),
    get: (_target, key) =>
      keySet.has(key) ? (props as Props)[key] : undefined,
    getOwnPropertyDescriptor: (_target, key) =>
      keySet.has(key)
        ? {
            configurable: true,
            enumerable: true,
            get: () => (props as Props)[key],
          }
        : undefined,
  })
}
export function splitProps<
  T extends object,
  const K extends readonly (keyof T)[],
>(props: T, keys: K): [Pick<T, K[number]>, Omit<T, K[number]>]
export function splitProps<
  T extends object,
  const G extends readonly (readonly (keyof T)[])[],
>(
  props: T,
  ...groups: G
): [
  ...viewsForGroups: {
    [I in keyof G]: G[I] extends readonly (keyof T)[]
      ? Pick<T, G[I][number]>
      : never
  },
  rest: Omit<T, G[number][number]>,
]
export function splitProps<T extends object>(
  props: T,
  ...groups: readonly (readonly (keyof T)[])[]
): object[] {
  const all = snapshotKeys(props)
  const claimed = new Set<PropertyKey>()
  const views = groups.map((group) => {
    const keys = group.filter((key) => all.includes(key as Key)) as Key[]
    keys.forEach((key) => claimed.add(key))
    return viewFor(props, keys)
  })
  return [
    ...views,
    viewFor(
      props,
      all.filter((key) => !claimed.has(key)),
    ),
  ]
}
type MergeRightToLeft<T extends readonly object[]> = T extends readonly [
  infer Head extends object,
  ...infer Tail extends readonly object[],
]
  ? MergeRightToLeft<Tail> & Head
  : object
export function mergeProps<T extends readonly object[]>(
  ...sources: T
): MergeRightToLeft<T> {
  const keys = [...new Set(sources.flatMap(snapshotKeys))] as Key[]
  const read = (key: PropertyKey): unknown => {
    for (let index = sources.length - 1; index >= 0; index--)
      if (
        (typeof key === 'string' || typeof key === 'symbol') &&
        Reflect.ownKeys(sources[index] as object).includes(key)
      )
        return (sources[index] as Props)[key]
    return undefined
  }
  return new Proxy(Object.create(null) as Props, {
    ownKeys: () => keys,
    get: (_target, key) => read(key),
    getOwnPropertyDescriptor: (_target, key) =>
      (typeof key === 'string' || typeof key === 'symbol') &&
      keys.includes(key as Key)
        ? { configurable: true, enumerable: true, get: () => read(key) }
        : undefined,
  }) as MergeRightToLeft<T>
}
export function children(source: () => Child): () => Child {
  const value = computed(source)
  let cached: Child
  let initialized = false
  return () => {
    const next = value()
    if (!initialized || !Object.is(next, cached)) {
      cached = next
      initialized = true
      if (childrenDiagnostics) markChildrenValue(cached)
    }
    return cached
  }
}

export function render(
  app: () => JSX.Element,
  host: Element | DocumentFragment | ShadowRoot,
): () => void {
  let disposeRoot = (): void => undefined
  let rootRange: DomRange = { nodes: [], owner: undefined as never }
  createRoot((dispose: () => void) => {
    disposeRoot = dispose
    // Watched again when not ready, as a component's owner is.
    const rootOwner: InternalOwner = createInternalOwner(
      'component',
      (): boolean =>
        rangeConnected(rootRange) || (trackMount(rootOwner, rootRange), false),
    )
    let output!: Child
    runWithOwner(rootOwner, () => {
      output = app()
    })
    rootRange = runWithOwner(rootOwner, () =>
      mountValue(output, host, null, rootOwner),
    )
    runWithOwner(rootOwner, () => onCleanup(() => removeRange(rootRange)))
    if (devtoolsBuild && devtools) devtools.host(rootOwner, host, rootRange)
    if (rangeConnected(rootRange)) notifyMount(rootOwner)
    else trackMount(rootOwner, rootRange)
  })
  return () => disposeRoot()
}

function prepareInternalStage(
  renderChild: () => Child,
  target: Node,
): {
  owner: InternalOwner
  nodes: Node[]
  commit: (before?: Node | null) => void
  dispose: () => void
  hold: () => void
} {
  const owner = createInternalOwner('branch')
  // Under hydration the stage claims the server's committed nodes in place.
  const place = claim?.('stage', target, null) as { before: Node } | undefined
  let fragment = place ? null : ownerDocumentOf(target).createDocumentFragment()
  setInternalOwnerGate(owner, 1)
  let range: DomRange
  try {
    range = runWithOwner(owner, () =>
      mountValue(
        renderChild(),
        fragment ?? target,
        place?.before ?? null,
        owner,
      ),
    )
    if (place) domHost.remove(place.before)
    runWithOwner(owner, () => onCleanup(() => removeRange(range)))
  } catch (error) {
    disposeInternalOwner(owner)
    throw error
  }
  let committed = false
  let disposed = false
  return {
    owner,
    nodes: range.nodes,
    commit(before = null) {
      if (disposed) throw new Error('Staged branch is disposed')
      if (committed) return
      if (fragment) insert(before?.parentNode ?? target, fragment, before)
      committed = true
      setInternalOwnerGate(owner, 0)
      notifyMount(owner)
    },
    dispose: () => {
      disposed = true
      disposeInternalOwner(owner)
    },
    hold() {
      if (fragment || committed) return
      fragment = ownerDocumentOf(target).createDocumentFragment()
      for (const node of range.nodes) fragment.appendChild(node)
    },
  }
}

;(
  globalThis as typeof globalThis & {
    __benosDomStage?: typeof prepareInternalStage
    __benosDomControl?: typeof registerInternalControl
  }
).__benosDomStage = prepareInternalStage

;(
  globalThis as typeof globalThis & {
    __benosDomHydrate?: {
      mountValue: typeof mountValue
      setClaim: (next: typeof claim) => void
    }
  }
).__benosDomHydrate = {
  mountValue,
  setClaim: (next) => {
    claim = next
  },
}

function registerInternalControl(
  component: object,
  mount: (
    props: Props,
    parent: Node,
    before: Node | null,
    owner: InternalOwner,
    host: InternalHost,
  ) => Node[],
): void {
  internalControls.set(component, mount)
}

const domHost: InternalHost = {
  comment: (parent, before = null) =>
    (claim?.('comment', parent, before) as Comment | undefined) ??
    ownerDocumentOf(parent).createComment(''),
  insert,
  remove: (node) => node.parentNode?.removeChild(node),
  stage: prepareInternalStage,
}

;(
  globalThis as typeof globalThis & {
    __benosDomControl?: typeof registerInternalControl
  }
).__benosDomControl = registerInternalControl

export interface ShowProps<T = unknown> {
  when: T | false | null | undefined
  fallback?: Child
  children:
    | Child
    | ((value: ReadonlySignal<Exclude<T, false | null | undefined>>) => Child)
}
export type ShowComponent = <T>(props: ShowProps<T>) => JSX.Element

export interface ForProps<T> {
  each: readonly T[]
  by?: (item: T) => PropertyKey
  fallback?: Child
  children: (item: () => T, index: () => number) => Child
}
export type ForComponent = <T>(props: ForProps<T>) => JSX.Element

export interface SwitchProps {
  fallback?: Child
  children?: Child
}
export type SwitchComponent = (props: SwitchProps) => JSX.Element

export interface MatchProps<T = unknown> {
  when: T | false | null | undefined
  children: Child
}
export type MatchComponent = <T>(props: MatchProps<T>) => JSX.Element

export interface DynamicProps<P extends object = Props> {
  component: string | Component<P> | null | undefined
  children?: Child
  [key: PropertyKey]: unknown
}
export type DynamicComponent = <P extends object = Props>(
  props: DynamicProps<P>,
) => JSX.Element

export interface PortalProps {
  mount: Node | null | undefined
  children?: Child
}
export type PortalComponent = (props: PortalProps) => JSX.Element

export interface ErrorBoundaryProps {
  children?: Child
  fallback: Child | ((error: unknown, reset: () => void) => Child)
  resetKeys?: readonly unknown[]
}
export type ErrorBoundaryComponent = (props: ErrorBoundaryProps) => JSX.Element

function controlMarker(_props: object): never {
  void _props
  throw new Error('Benos control components are compiler markers')
}
export const Show: ShowComponent = markControl(function Show<T>(
  props: ShowProps<T>,
): JSX.Element {
  return controlMarker(props)
}, 'show')
export const For: ForComponent = markControl(function For<T>(
  props: ForProps<T>,
): JSX.Element {
  return controlMarker(props)
}, 'for')
export const Switch: SwitchComponent = markControl(function Switch(
  props: SwitchProps,
): JSX.Element {
  return controlMarker(props)
}, 'switch')
export const Match: MatchComponent = markControl(function Match<T>(
  props: MatchProps<T>,
): JSX.Element {
  return controlMarker(props)
}, 'match')
export const Dynamic: DynamicComponent = markControl(function Dynamic<
  P extends object,
>(props: DynamicProps<P>): JSX.Element {
  return controlMarker(props)
}, 'dynamic')
export const Portal: PortalComponent = markControl(function Portal(
  props: PortalProps,
): JSX.Element {
  return controlMarker(props)
}, 'portal')
export const ErrorBoundary: ErrorBoundaryComponent = markControl(
  function ErrorBoundary(props: ErrorBoundaryProps): JSX.Element {
    return controlMarker(props)
  },
  'boundary',
)

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace JSX {
  export type Element = Descriptor
  export interface ElementChildrenAttribute {
    children: object
  }
  export type EventHandler<
    E extends Event,
    T extends globalThis.Element,
  > = GeneratedEventHandler<E, T>
  export type Style = GeneratedStyle
  export type Common<T extends globalThis.Element> = GeneratedAttributes<T>
  export type Html<T extends globalThis.Element> = GeneratedAttributes<T>
  export type IntrinsicElements = GeneratedIntrinsicElements
}

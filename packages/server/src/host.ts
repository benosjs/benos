/**
 * The server host: a second renderer over the descriptors and template plans
 * the DOM renderer consumes, building the request-local tree in nodes.ts.
 * It mirrors the DOM renderer's owner kinds, creation order, and slot
 * ordinals so owner paths (and therefore `createUniqueId`) match the client.
 */
import { onCleanup, signal, untrack } from '@benosjs/core'
import {
  claimInternalOrdinal,
  createInternalOwner,
  createRenderEffect,
  disposeInternalOwner,
  getInternalProviderOwner,
  internalRequest,
  reportInternalError,
  runWithOwner,
  setInternalErrorHandler,
  setInternalOwnerGate,
  type InternalOwner,
  type InternalRequest,
} from '@benosjs/core/internal'
import {
  Dynamic,
  ErrorBoundary,
  For,
  Match,
  Portal,
  Show,
  Switch,
  jsx,
  type Child,
  type Component,
  type InternalHost,
  type TemplatePlan,
  type TemplateScope,
} from '@benosjs/dom'
import type { DirectTemplateDescriptor } from '@benosjs/dom/internal'

/**
 * Binding `index`'s value: compiled output passes one reader for all of a
 * template's bindings; hand-written definitions pass values for `get`.
 */
function readDirect(
  descriptor: DirectTemplateDescriptor,
  index: number,
): unknown {
  const values = descriptor.values
  return typeof values === 'function'
    ? values(index)
    : descriptor.definition.bindings[index]?.get?.(values ?? [])
}
import {
  comment,
  element,
  fragment,
  insert,
  moveChildren,
  raw,
  remove,
  text,
  type Namespace,
  type SComment,
  type SContainer,
  type SElement,
  type SNode,
} from './nodes.js'
import {
  elementPath,
  escapeAttribute,
  escapeText,
  noscriptElements,
  openTag,
  rawTextElements,
  rcdataElements,
  voidElements,
} from './serialize.js'

type Props = Record<PropertyKey, unknown>
interface ElementDescriptor {
  kind: 'element'
  tag: string
  props: Props
}
interface ComponentDescriptor {
  kind: 'component'
  component: Component
  props: Props
}
interface TemplateDescriptor {
  kind: 'template'
  plan: TemplatePlan
  setup: (scope: TemplateScope) => void
}
type Instruction = TemplatePlan['nodes'][number]
type InternalControl = (
  props: Props,
  parent: Node,
  before: Node | null,
  owner: InternalOwner,
  host: InternalHost,
) => Node[]

const internalControls = (
  globalThis as typeof globalThis & {
    __benosDomControls?: WeakMap<object, InternalControl>
  }
).__benosDomControls
const development = process.env.NODE_ENV !== 'production'

/**
 * The server fast path. A binding is evaluated once, with no computation or
 * subscription, unless a tracked resource is still pending in this request:
 * only a settle can change what a binding shows later, so only bindings
 * created while something is pending get a render effect. `@benosjs/async`
 * keeps the request's pending count; a request with no pending resource
 * never pays for reactivity, and one that settles goes back to evaluating
 * once. Development keeps every effect so a late write (a signal a
 * once-evaluated binding read, written afterwards by a component mounted
 * later) is detected: the second value is refused and reported, so
 * development HTML equals production HTML.
 */
function needsEffect(): boolean {
  const request = internalRequest()
  return request !== undefined && (request.pendingCount ?? 0) > 0
}

function bind<T>(
  get: () => T,
  apply: (value: T) => void,
  where: () => string,
  read?: { value: T },
): void {
  const initial = read ? read.value : untrack(get)
  // Decide from what the getter read, before applying its value: applying it
  // may mount a boundary that starts a resource, and that resource cannot be
  // something this getter read.
  const settled = !needsEffect()
  apply(initial)
  if (settled && !development) return
  // Render effects run at the next flush, not at creation, so the effect's
  // first run is the first chance to see a write made after the binding read.
  let first = true
  createRenderEffect(() => {
    const value = get()
    if (first) {
      first = false
      if (same(value, initial)) return
    }
    if (settled) {
      console.warn(
        `Benos server fast path: the binding at ${where()} was re-evaluated after a signal it read was written during setup; production evaluates it once and keeps the first value, so this value is ignored. Move the write before the read, or make it an effect.`,
      )
      return
    }
    apply(value)
  })
}

/**
 * Inline JSX returns a new descriptor on every call. At a binding's first
 * effect run, a descriptor of the same shape is the value already mounted:
 * its dynamic parts are getters with bindings of their own.
 */
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a))
    return (
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => same(item, b[index]))
    )
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const x = a as Props,
    y = b as Props
  return (
    typeof x.kind === 'string' &&
    x.kind === y.kind &&
    x.tag === y.tag &&
    x.component === y.component &&
    x.plan === y.plan &&
    x.definition === y.definition
  )
}

/** Set while the request root is disposed: the tree is already serialized. */
let tearingDown = false
export function setTearingDown(value: boolean): void {
  tearingDown = value
}

function pathOf(container: SContainer): string {
  return container.kind === 1 ? elementPath(container) : 'root'
}

export interface Range {
  nodes: SNode[]
  owner: InternalOwner
}
interface Mounted {
  range: Range
  /** Null for a primitive value, which has no owner of its own. */
  owner: InternalOwner | null
}
interface Slot {
  parent: SContainer
  /** The opening `<!--b-->`; null inside RCDATA, where markers cannot parse. */
  open: SComment | null
  /** The closing `<!--/b-->`, which hydration turns into the DOM slot marker. */
  marker: SComment
  current: Mounted | null
  range: Range
  initialized: boolean
  value: Child
  ordinal: number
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
const urlAttributes = new Set([
  'href',
  'src',
  'action',
  'formaction',
  'poster',
  'xlink:href',
])

function readProp(props: Props, key: PropertyKey): unknown {
  return untrack(() => props[key])
}

function isGetter(props: Props, key: PropertyKey): boolean {
  return Boolean(Object.getOwnPropertyDescriptor(props, key)?.get)
}

function isEvent(key: PropertyKey): boolean {
  return (
    typeof key === 'string' &&
    (key.startsWith('on:') || (key.startsWith('on') && key.length > 2))
  )
}

function namespaceFor(tag: string, parent: Namespace): Namespace {
  if (tag === 'svg') return 'svg'
  if (tag === 'math') return 'mathml'
  return parent
}

function parentNamespace(parent: SContainer): Namespace {
  if (parent.kind !== 1) return 'html'
  return parent.tag === 'foreignObject' ? 'html' : parent.ns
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

/**
 * The DOM renderer's attribute rules as a serialized value: the string to
 * write, `undefined` to leave the attribute out, or `null` to ignore the
 * write entirely (a property with no attribute form).
 */
function attributeValue(
  key: string,
  value: unknown,
  tag: string,
): string | undefined | null {
  const lower = key.toLowerCase()
  if (key === 'selectedIndex') {
    if (development)
      console.warn(
        'selectedIndex cannot be serialized; it is ignored on the server',
      )
    return null
  }
  if (booleanAttributes.has(lower)) return value ? '' : undefined
  if (value === null || value === undefined) return undefined
  if (key === 'style' && typeof value === 'object') {
    let css = ''
    for (const name of Reflect.ownKeys(value)) {
      if (typeof name !== 'string') continue
      const next = (value as Record<string, unknown>)[name]
      if (next === null || next === undefined) continue
      css += `${css ? ' ' : ''}${name}: ${String(next)};`
    }
    return css || undefined
  }
  if (urlAttributes.has(lower) && typeof value === 'string') {
    if (isDangerousUrl(value)) return undefined
    if (value.trim().toLowerCase().startsWith('data:')) {
      const imageData =
        lower === 'src' && tag === 'img' && /^data:image\//i.test(value.trim())
      if (!imageData) return undefined
    }
  }
  return String(value)
}

/** Mirrors the DOM renderer's attribute rules, producing attribute strings. */
function applyOneProp(
  target: SElement,
  key: PropertyKey,
  value: unknown,
): void {
  if (typeof key !== 'string') return
  const next = attributeValue(key, value, target.tag)
  if (next !== null) target.attrs[key] = next
}

function emptyComment(parent: SContainer, before: SNode | null): SNode {
  const node = comment('')
  insert(parent, node, before)
  return node
}

function disposeMounted(mounted: Mounted | null): void {
  if (!mounted) return
  if (mounted.owner) disposeInternalOwner(mounted.owner)
  if (!tearingDown) for (const node of mounted.range.nodes) remove(node)
}

function setSlotRange(slot: Slot): void {
  const nodes = slot.current?.range.nodes ?? []
  slot.range.nodes = slot.open
    ? [slot.open, ...nodes, slot.marker]
    : [...nodes, slot.marker]
}

function createSlot(
  parent: SContainer,
  before: SNode | null,
  owner: InternalOwner,
): Slot {
  const rcdata = parent.kind === 1 && rcdataElements.has(parent.tag)
  const open = rcdata ? null : comment('b')
  const marker = comment(rcdata ? '' : '/b')
  if (open) insert(parent, open, before)
  insert(parent, marker, before)
  if (rcdata) remove(marker)
  const slot: Slot = {
    parent,
    open,
    marker,
    current: null,
    range: { nodes: open ? [open, marker] : [], owner },
    initialized: false,
    value: undefined,
    ordinal: 0,
  }
  runWithOwner(owner, () => {
    slot.ordinal = claimInternalOrdinal()
    onCleanup(() => {
      disposeMounted(slot.current)
      slot.current = null
      if (slot.open) remove(slot.open)
      remove(slot.marker)
      slot.range.nodes = []
    })
  })
  return slot
}

function updateSlot(
  slot: Slot,
  value: Child,
  owner: InternalOwner,
  createBranch: (owner: InternalOwner, before: SNode | null) => Mounted,
): void {
  const currentNode = slot.current?.range.nodes[0]
  if (
    currentNode?.kind === 3 &&
    slot.current?.range.nodes.length === 1 &&
    (typeof value === 'string' || typeof value === 'number')
  ) {
    currentNode.data = String(value)
    slot.value = value
    slot.initialized = true
    return
  }
  if (slot.current && slot.initialized && Object.is(slot.value, value)) return
  disposeMounted(slot.current)
  slot.current = null
  if (typeof value === 'string' || typeof value === 'number') {
    // A primitive runs no component and claims no id: no branch owner.
    const node = text(String(value))
    insert(slot.parent, node, slot.marker.parent ? slot.marker : null)
    slot.current = { range: { nodes: [node], owner }, owner: null }
    slot.value = value
    slot.initialized = true
    setSlotRange(slot)
    return
  }
  const branch = runWithOwner(owner, () =>
    createInternalOwner('branch', () => false, undefined, slot.ordinal),
  )
  try {
    const before = slot.marker.parent ? slot.marker : null
    slot.current = createBranch(branch, before)
    slot.value = value
    slot.initialized = true
    setSlotRange(slot)
  } catch (error) {
    disposeInternalOwner(branch)
    throw error
  }
}

function createChildMount(
  value: Child,
  parent: SContainer,
  before: SNode | null,
  owner: InternalOwner,
): Mounted {
  return { range: mountValue(value, parent, before, owner), owner }
}

export function mountValue(
  value: Child,
  parent: SContainer,
  before: SNode | null,
  owner: InternalOwner,
  providerHandled = false,
): Range {
  const providerOwner = providerHandled ? null : getInternalProviderOwner(value)
  if (providerOwner)
    return mountValue(value, parent, before, providerOwner, true)
  if (Array.isArray(value)) {
    const values = value.flat(Infinity) as Child[]
    if (values.length === 1) return mountValue(values[0], parent, before, owner)
    const nodes: SNode[] = []
    for (const item of values)
      nodes.push(...mountValue(item, parent, before, owner).nodes)
    if (nodes.length > 0) return { nodes, owner }
    return { nodes: [emptyComment(parent, before)], owner }
  }
  if (value === null || value === undefined || typeof value === 'boolean')
    return { nodes: [emptyComment(parent, before)], owner }
  if (typeof value === 'string' || typeof value === 'number') {
    const node = text(String(value))
    insert(parent, node, before)
    return { nodes: [node], owner }
  }
  if (typeof value !== 'object')
    throw new Error('Unsupported Benos child value')
  const descriptor = value as
    | ElementDescriptor
    | ComponentDescriptor
    | TemplateDescriptor
    | { kind: string }
  if (descriptor.kind === 'element')
    return mountElement(descriptor as ElementDescriptor, parent, before, owner)
  if (descriptor.kind === 'component')
    return mountComponent(
      descriptor as ComponentDescriptor,
      parent,
      before,
      owner,
    )
  if (descriptor.kind === 'template')
    return mountTemplate(
      descriptor as TemplateDescriptor,
      parent,
      before,
      owner,
    )
  if (descriptor.kind === 'direct-template')
    return mountDirectTemplate(
      descriptor as DirectTemplateDescriptor,
      parent,
      before,
      owner,
    )
  throw new Error(`Unsupported Benos descriptor ${String(descriptor.kind)}`)
}

/** The n-th child, as the DOM renderer's `nodeAtPath` counts. */
function nodeAtPath(root: SNode, path: readonly number[]): SNode {
  let node = root
  for (const index of path) {
    if (node.kind !== 1) throw new Error('Invalid Benos template slot path')
    let child = node.first
    for (let i = 0; i < index && child; i++) child = child.next
    if (!child) throw new Error('Invalid Benos template slot path')
    node = child
  }
  return node
}

const decodeEntities = (text: string): string =>
  text.replace(/&(amp|lt|gt);/g, (_, name: string) =>
    name === 'amp' ? '&' : name === 'lt' ? '<' : '>',
  )

/**
 * Builds a direct template's skeleton. The compiler emits only `<tag>`,
 * `</tag>`, escaped text, and `<!---->` child anchors; attributes arrive
 * typed, by path, so no attribute parsing is needed.
 */
/**
 * A skeleton is parsed once per template definition into a flat program
 * (open, close, text, anchor) and replayed per instance: the parse is the
 * costliest part of mounting a row, and the namespaces it decides depend only
 * on the skeleton itself, since every instance starts in a fresh fragment.
 */
type SkeletonOp =
  | { kind: 0 }
  | { kind: 1; tag: string; ns: Namespace }
  | { kind: 2 }
  | { kind: 3; data: string }
const skeletons = new WeakMap<object, SkeletonOp[]>()

function compileSkeleton(html: string): SkeletonOp[] {
  const ops: SkeletonOp[] = []
  const namespaces: Namespace[] = ['html']
  let depth = 0
  let opened = false
  const tokens = /<!---->|<\/([\w-]+)>|<([\w-]+)>|([^<]+)/g
  for (const match of html.matchAll(tokens)) {
    if (match[0] === '<!---->') ops.push({ kind: 0 })
    else if (match[1] !== undefined) {
      ops.push({ kind: 2 })
      namespaces.pop()
      depth--
    } else if (match[2] !== undefined) {
      const ns = namespaceFor(
        match[2],
        namespaces[namespaces.length - 1] as Namespace,
      )
      ops.push({ kind: 1, tag: match[2], ns })
      namespaces.push(ns === 'html' ? 'html' : ns)
      depth++
      opened = true
    } else ops.push({ kind: 3, data: decodeEntities(match[3] ?? '') })
  }
  if (!opened || depth !== 0)
    throw new Error('Invalid Benos direct template skeleton')
  return ops
}

function buildSkeleton(
  definition: { html: string },
  parent: SContainer,
  before: SNode | null,
): { root: SElement; nodes: SNode[] } {
  let ops = skeletons.get(definition)
  if (!ops) skeletons.set(definition, (ops = compileSkeleton(definition.html)))
  const target = before?.parent ?? parent
  let current: SContainer = target
  let root: SElement | null = null
  const nodes: SNode[] = []
  for (const op of ops) {
    let node: SNode
    if (op.kind === 2) {
      current = current.parent as SContainer
      continue
    } else if (op.kind === 0) node = comment('')
    else if (op.kind === 1) node = element(op.tag, op.ns)
    else node = text(op.data)
    if (current === target) {
      insert(target, node, before)
      nodes.push(node)
    } else insert(current, node, null)
    if (op.kind === 1) {
      root ??= node as SElement
      current = node as SElement
    }
  }
  return { root: root as SElement, nodes }
}

/**
 * A settled template written as a string. `statics` surround the holes in
 * document order; a hole is an element whose attributes are bound (its static
 * attributes first, as the tree applies them) or a child anchor.
 */
interface StringProgram {
  statics: string[]
  holes: ({
    tag: string
    ns: Namespace
    attributes: [string, unknown][]
  } | null)[]
  /** Hole index per binding; -1 for an event. */
  slots: number[]
  /** Child holes that are their element's only child: no slot pair. */
  bare: boolean[]
  /**
   * Per element hole whose bound attributes have names of their own (no
   * static attribute and no other binding shares one): its open tag up to the
   * dynamic attributes, which are then written in binding order after it.
   * Other element holes build their tag through a scratch element.
   */
  open: (string | undefined)[]
}
const programs = new WeakMap<object, StringProgram | null>()
let stringPath = true
/** Tests only: compare the string path with the tree it replaces. */
export function setStringPath(enabled: boolean): void {
  stringPath = enabled
}

/**
 * Compiles a template into a string program, or null when it needs the tree:
 * more than one root, or an element whose content the serializer treats
 * specially (raw text, RCDATA, noscript, textarea).
 */
function compileProgram(
  definition: DirectTemplateDescriptor['definition'],
): StringProgram | null {
  let ops = skeletons.get(definition)
  if (!ops) skeletons.set(definition, (ops = compileSkeleton(definition.html)))
  const program: StringProgram = {
    statics: [''],
    holes: [],
    slots: [],
    bare: [],
    open: [],
  }
  const keys = new Map<string, number>()
  // Each open element's path and how many children it has so far.
  const stack: { path: number[]; count: number }[] = []
  let roots = 0
  ops.forEach((op, index) => {
    if (op.kind === 2) {
      stack.pop()
      return
    }
    const top = stack[stack.length - 1]
    const path = top ? [...top.path, top.count++] : []
    if (!top) roots++
    keys.set(path.join(), index)
    if (op.kind === 1) stack.push({ path, count: 0 })
  })
  if (roots !== 1 || ops[0]?.kind !== 1) return null
  const bound = new Set<number>()
  const statics = new Map<number, [string, unknown][]>()
  for (const attribute of definition.attributes) {
    const at = keys.get(attribute.path.join())
    if (at === undefined || ops[at]?.kind !== 1) return null
    let list = statics.get(at)
    if (!list) statics.set(at, (list = []))
    list.push([attribute.name, attribute.value])
  }
  const targets = definition.bindings.map((binding) => {
    if (binding.kind === 'event') return -1
    const at = keys.get(binding.path.join())
    const op = at === undefined ? undefined : ops[at]
    if (!op || op.kind !== (binding.kind === 'child' ? 0 : 1)) return -2
    if (op.kind === 1) bound.add(at as number)
    return at as number
  })
  if (targets.includes(-2)) return null
  const holeOf = new Map<number, number>()
  const tags: string[] = []
  ops.forEach((op, index) => {
    let piece: string
    if (op.kind === 1) {
      if (
        rawTextElements.has(op.tag) ||
        rcdataElements.has(op.tag) ||
        noscriptElements.has(op.tag)
      )
        program.slots.push(-2)
      tags.push(op.tag)
      const attributes = statics.get(index) ?? []
      if (bound.has(index)) {
        holeOf.set(index, program.holes.length)
        program.holes.push({ tag: op.tag, ns: op.ns, attributes })
        program.statics.push('')
        return
      }
      const scratch = element(op.tag, op.ns)
      for (const [name, value] of attributes) applyOneProp(scratch, name, value)
      piece = openTag(scratch)
    } else if (op.kind === 2) {
      const tag = tags.pop() as string
      piece = voidElements.has(tag) ? '' : `</${tag}>`
    } else if (op.kind === 3) piece = escapeText(op.data)
    else if (targets.includes(index)) {
      holeOf.set(index, program.holes.length)
      program.bare[program.holes.length] =
        ops[index - 1]?.kind === 1 && ops[index + 1]?.kind === 2
      program.holes.push(null)
      program.statics.push('')
      return
    } else piece = '<!---->'
    program.statics[program.statics.length - 1] += piece
  })
  if (program.slots.includes(-2)) return null
  program.slots = targets.map((at) =>
    at < 0 ? -1 : (holeOf.get(at) as number),
  )
  const names = new Map<number, Set<string>>()
  definition.bindings.forEach((binding, index) => {
    const hole = program.slots[index] as number
    const spec = program.holes[hole]
    if (binding.kind !== 'attribute' || !spec) return
    let seen = names.get(hole)
    if (!seen) names.set(hole, (seen = new Set()))
    const name = binding.name ?? ''
    if (seen.has(name) || spec.attributes.some(([other]) => other === name))
      seen.add('\u0000')
    seen.add(name)
  })
  for (const [hole, seen] of names)
    if (!seen.has('\u0000'))
      program.open[hole] = openTag(scratchFor(program, hole)).slice(0, -1)
  return program
}

/** An element hole with its static attributes applied. */
function scratchFor(program: StringProgram, hole: number): SElement {
  const spec = program.holes[hole] as NonNullable<
    StringProgram['holes'][number]
  >
  const target = element(spec.tag, spec.ns)
  for (const [name, value] of spec.attributes) applyOneProp(target, name, value)
  return target
}

/** A child value the string path writes itself: text, or nothing. */
function isPlain(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    typeof value === 'boolean' ||
    typeof value === 'string' ||
    typeof value === 'number'
  )
}

/** What the string path read before handing a template to the tree. */
interface ReadSoFar {
  index: number
  values: unknown[]
  ordinals: number[]
}

// Scratch arrays for `renderString`, reused by every template it writes; a
// nested render (a binding that renders another root) takes fresh ones.
let rendering = false
const scratchValues: unknown[] = []
const scratchOrdinals: number[] = []
const scratchOut: (string | SElement | undefined)[] = []

/**
 * Production, with nothing pending: reads every binding once, in order, and
 * writes the template as one string. Returns what was read when a binding
 * needs the tree (a child that is not plain text, or a read that left data
 * pending), so the tree continues from that binding without reading again.
 */
function renderString(
  descriptor: DirectTemplateDescriptor,
  program: StringProgram,
  request: InternalRequest | undefined,
): string | ReadSoFar {
  const nested = rendering
  rendering = true
  const values = nested ? [] : scratchValues
  const ordinals = nested ? [] : scratchOrdinals
  const out = nested ? [] : scratchOut
  try {
    const { bindings } = descriptor.definition
    const holes = program.holes.length
    for (let hole = 0; hole < holes; hole++) out[hole] = undefined
    for (let index = 0; index < bindings.length; index++) {
      const binding = bindings[index] as (typeof bindings)[number]
      const hole = program.slots[index] as number
      if (hole < 0) continue
      const child = binding.kind === 'child'
      if (child) ordinals[index] = claimInternalOrdinal()
      const value = (values[index] = readDirect(descriptor, index))
      if (request?.pendingCount || (child && !isPlain(value)))
        return {
          index,
          values: values.slice(0, index + 1),
          ordinals: ordinals.slice(0, index + 1),
        }
      if (child) {
        const content =
          typeof value === 'string' || typeof value === 'number'
            ? escapeText(String(value))
            : '<!---->'
        out[hole] = program.bare[hole] ? content : `<!--b-->${content}<!--/b-->`
        continue
      }
      const name = binding.name ?? ''
      const open = program.open[hole]
      if (open !== undefined) {
        const next = attributeValue(
          name,
          value,
          (program.holes[hole] as { tag: string }).tag,
        )
        const piece =
          next === null || next === undefined
            ? ''
            : ` ${name}="${escapeAttribute(next)}"`
        out[hole] = ((out[hole] as string | undefined) ?? open) + piece
        continue
      }
      applyOneProp(
        (out[hole] ??= scratchFor(program, hole)) as SElement,
        name,
        value,
      )
    }
    let html = program.statics[0] as string
    for (let hole = 0; hole < holes; hole++) {
      const part = out[hole] ?? scratchFor(program, hole)
      html +=
        (typeof part === 'string'
          ? program.open[hole] !== undefined && program.holes[hole]
            ? `${part}>`
            : part
          : openTag(part)) + (program.statics[hole + 1] as string)
    }
    return html
  } finally {
    rendering = nested
  }
}

/** The template `writeUntracked` renders; see `mountDirectTemplate`. */
let writingDescriptor: DirectTemplateDescriptor | null = null
let writingProgram: StringProgram | null = null
let writingRequest: InternalRequest | undefined
const writeCurrent = (): string | ReadSoFar =>
  renderString(
    writingDescriptor as DirectTemplateDescriptor,
    writingProgram as StringProgram,
    writingRequest,
  )
const writeUntracked = (): string | ReadSoFar => untrack(writeCurrent)

function mountDirectTemplate(
  descriptor: DirectTemplateDescriptor,
  parent: SContainer,
  before: SNode | null,
  owner: InternalOwner,
): Range {
  let read: ReadSoFar | null = null
  const request = development ? undefined : internalRequest()
  if (!development && stringPath && !request?.pendingCount) {
    const definition = descriptor.definition
    let program = programs.get(definition)
    if (program === undefined)
      programs.set(definition, (program = compileProgram(definition)))
    if (program) {
      // Read untracked, as `bind` does, under the template's owner. The
      // arguments travel through module state so a row allocates no closures;
      // a nested render saves and restores them.
      const savedDescriptor = writingDescriptor
      const savedProgram = writingProgram
      const savedRequest = writingRequest
      writingDescriptor = descriptor
      writingProgram = program
      writingRequest = request
      let result: string | ReadSoFar
      try {
        result = runWithOwner(owner, writeUntracked)
      } finally {
        writingDescriptor = savedDescriptor
        writingProgram = savedProgram
        writingRequest = savedRequest
      }
      if (typeof result === 'string') {
        const node = raw(result)
        insert(parent, node, before)
        return { nodes: [node], owner }
      }
      read = result
    }
  }
  const { root, nodes } = buildSkeleton(descriptor.definition, parent, before)
  for (const attribute of descriptor.definition.attributes) {
    const target = nodeAtPath(root, attribute.path)
    if (target.kind === 1) applyOneProp(target, attribute.name, attribute.value)
  }
  const range: Range = { nodes, owner }
  // No per-range cleanup: the slot or stage that disposes a branch removes
  // its range's nodes, and a nested element leaves with its parent.
  runWithOwner(owner, () => {
    // Targets resolve before any anchor becomes a pair, which shifts siblings.
    const targets = descriptor.definition.bindings.map((binding) =>
      nodeAtPath(root, binding.path),
    )
    descriptor.definition.bindings.forEach((binding, index) => {
      const target = targets[index] as SNode
      // Bindings the string path already read and wrote need no binding:
      // they were settled, so production evaluates them once.
      const known =
        read && index <= read.index ? { value: read.values[index] } : undefined
      const done = read !== null && index < read.index
      if (binding.kind === 'attribute') {
        if (target.kind !== 1) return
        if (done) applyOneProp(target, binding.name ?? '', known?.value)
        else
          bind(
            () => readDirect(descriptor, index),
            (value) => applyOneProp(target, binding.name ?? '', value),
            () => elementPath(target),
            known,
          )
      } else if (binding.kind === 'child') {
        const container = target.kind === 8 ? target.parent : null
        if (!container) return
        // The anchor becomes a slot pair, as a plan anchor does, unless it is
        // its element's only child: then the element bounds the slot, and the
        // marker stays out of the tree, as in RCDATA (protocol v2).
        rejectDynamicContent(container, 'children')
        const bare =
          container.kind === 1 &&
          container.first === target &&
          target.next === null
        const open = bare ? null : comment('b')
        const close = comment(bare ? '' : '/b')
        if (open) insert(container, open, target)
        if (done) {
          const value = known?.value
          insert(
            container,
            typeof value === 'string' || typeof value === 'number'
              ? text(String(value))
              : comment(''),
            target,
          )
        }
        if (!bare) insert(container, close, target)
        remove(target)
        if (done) return
        const slot: Slot = {
          parent: container,
          open,
          marker: close,
          current: null,
          range: { nodes: open ? [open, close] : [], owner },
          initialized: false,
          value: undefined,
          ordinal: known
            ? (read?.ordinals[index] as number)
            : claimInternalOrdinal(),
        }
        onCleanup(() => {
          disposeMounted(slot.current)
          slot.current = null
          if (!tearingDown) {
            if (open) remove(open)
            remove(close)
          }
          slot.range.nodes = []
        })
        bind(
          () => readDirect(descriptor, index) as Child,
          (value) =>
            updateSlot(slot, value, owner, (branch, at) =>
              createChildMount(value, container, at, branch),
            ),
          () => pathOf(container),
          known as { value: Child } | undefined,
        )
      }
      // Events attach on the client only.
    })
  })
  return range
}

function mountElement(
  descriptor: ElementDescriptor,
  parent: SContainer,
  before: SNode | null,
  owner: InternalOwner,
): Range {
  const node = element(
    descriptor.tag,
    namespaceFor(descriptor.tag, parentNamespace(parent)),
  )
  insert(parent, node, before)
  const range: Range = { nodes: [node], owner }
  runWithOwner(owner, () => applyProps(node, descriptor.props, owner))
  return range
}

function applyProps(
  target: SElement,
  props: Props,
  owner: InternalOwner,
): void {
  const keys =
    Object.getPrototypeOf(props) === Object.prototype
      ? Object.keys(props)
      : Reflect.ownKeys(props)
  for (const key of keys) {
    if (key === 'children' || key === 'key' || key === 'ref' || isEvent(key))
      continue
    if (isGetter(props, key))
      runWithOwner(owner, () =>
        bind(
          () => props[key],
          (value) => applyOneProp(target, key, value),
          () => elementPath(target),
        ),
      )
    else applyOneProp(target, key, props[key])
  }
  if (Object.prototype.hasOwnProperty.call(props, 'children')) {
    if (!isGetter(props, 'children')) {
      mountValue(readProp(props, 'children') as Child, target, null, owner)
      return
    }
    rejectDynamicContent(target, 'children')
    const slot = createSlot(target, null, owner)
    runWithOwner(owner, () =>
      bind(
        () => props.children as Child,
        (value) =>
          updateSlot(slot, value, owner, (branch, at) => ({
            range: mountValue(value, target, at, branch),
            owner: branch,
          })),
        () => elementPath(target),
      ),
    )
  }
}

/** Raw-text and noscript elements cannot carry markers or late content. */
function rejectDynamicContent(parent: SContainer, what: string): void {
  if (parent.kind !== 1) return
  if (rawTextElements.has(parent.tag) || noscriptElements.has(parent.tag))
    throw new Error(
      `<${parent.tag}> cannot contain dynamic ${what} on the server`,
    )
}

/**
 * Stage pairs carry the stage's ordinal under its parent, counted from the
 * control's marker, so the client claims a Suspense fallback or content only
 * with the stage that produced it.
 */
const stageCounts = new WeakMap<object, number>()

/**
 * Every stage a request prepares, in creation order, so the streaming
 * renderer can find a boundary whose fallback (ordinal 0) is committed while
 * its content (ordinal 1) is still held: a streamed boundary.
 */
export interface StageRecord {
  target: object
  index: number
  committed: boolean
  disposed: boolean
  /** The opening `<!--b:N-->` once committed. */
  open: SComment | null
  nodes: () => SNode[]
  /** Set by the streaming renderer once the fallback carries its ID. */
  streamed?: string
}
const stageRecords = new WeakMap<InternalRequest, StageRecord[]>()
export function stagesOf(request: InternalRequest): StageRecord[] {
  let list = stageRecords.get(request)
  if (!list) stageRecords.set(request, (list = []))
  return list
}

const serverHost: InternalHost = {
  comment: (parent) => {
    stageCounts.set(parent, 0)
    return comment('') as unknown as Node
  },
  insert: (parent, node, before) =>
    insert(
      parent as unknown as SContainer,
      node as unknown as SNode,
      before as unknown as SNode | null,
    ),
  remove: (node) => remove(node as unknown as SNode),
  stage: (renderChild, target) =>
    prepareStage(
      renderChild,
      target as unknown as SContainer,
    ) as unknown as ReturnType<InternalHost['stage']>,
}

/** The server's staging: mount detached, commit by moving nodes into place. */
function prepareStage(
  renderChild: () => Child,
  target: SContainer,
): {
  owner: InternalOwner
  nodes: SNode[]
  commit: (before?: SNode | null) => void
  dispose: () => void
} {
  const owner = createInternalOwner('branch')
  const holder = fragment()
  const index = stageCounts.get(target) ?? 0
  stageCounts.set(target, index + 1)
  setInternalOwnerGate(owner, 1)
  const request = internalRequest()
  const record: StageRecord = {
    target,
    index,
    committed: false,
    disposed: false,
    open: null,
    nodes: () => range.nodes,
  }
  if (request) stagesOf(request).push(record)
  let range: Range
  try {
    range = runWithOwner(owner, () =>
      mountValue(renderChild(), holder, null, owner),
    )
    runWithOwner(owner, () =>
      onCleanup(() => {
        if (!tearingDown) for (const node of range.nodes) remove(node)
      }),
    )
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
      const open = comment(`b:${index}`)
      const close = comment('/b')
      const parent = before?.parent ?? target
      insert(parent, open, before)
      range.nodes = [open, ...moveChildren(holder, parent, before), close]
      insert(parent, close, before)
      committed = true
      record.committed = true
      record.open = open
      setInternalOwnerGate(owner, 0)
    },
    dispose: () => {
      disposed = true
      record.disposed = true
      disposeInternalOwner(owner)
    },
  }
}

function mountComponent(
  descriptor: ComponentDescriptor,
  parent: SContainer,
  before: SNode | null,
  parentOwner: InternalOwner,
): Range {
  const internalControl = internalControls?.get(descriptor.component)
  const fn = descriptor.component as unknown
  let componentRange: Range
  const owner = runWithOwner(parentOwner, () =>
    createInternalOwner('component', () => false),
  )
  try {
    if (internalControl)
      componentRange = {
        nodes: runWithOwner(owner, () =>
          internalControl(
            descriptor.props,
            parent as unknown as Node,
            before as unknown as Node | null,
            owner,
            serverHost,
          ),
        ) as unknown as SNode[],
        owner,
      }
    else if (fn === Show)
      componentRange = mountShow(descriptor.props, parent, before, owner)
    else if (fn === For)
      componentRange = mountFor(descriptor.props, parent, before, owner)
    else if (fn === Switch)
      componentRange = mountSwitch(descriptor.props, parent, before, owner)
    else if (fn === Dynamic)
      componentRange = mountDynamic(descriptor.props, parent, before, owner)
    else if (fn === Portal)
      componentRange = mountPortal(descriptor.props, parent, before, owner)
    else if (fn === ErrorBoundary)
      componentRange = mountBoundary(descriptor.props, parent, before, owner)
    else if (fn === Match)
      throw new Error('<Match> must be nested inside <Switch>')
    else {
      let output!: Child
      runWithOwner(owner, () => {
        output = untrack(() => descriptor.component(descriptor.props))
      })
      componentRange = runWithOwner(owner, () =>
        mountValue(output, parent, before, owner),
      )
    }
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

function mountShow(
  props: Props,
  parent: SContainer,
  before: SNode | null,
  owner: InternalOwner,
): Range {
  rejectDynamicContent(parent, 'children')
  const slot = createSlot(parent, before, owner)
  runWithOwner(owner, () =>
    bind(
      () => {
        const when = props.when
        const present = when !== null && when !== undefined && when !== false
        const child = present ? props.children : props.fallback
        return typeof child === 'function'
          ? (child as (value: () => unknown) => Child)(() => props.when)
          : (child as Child)
      },
      (value) =>
        updateSlot(slot, value, owner, (branch, at) =>
          createChildMount(value, parent, at, branch),
        ),
      () => pathOf(parent),
    ),
  )
  return slot.range
}

interface ForEntry {
  owner: InternalOwner
  /** The item pair, or the item's one element when it has no pair. */
  open: SNode
  close: SNode
  /** The nodes between the pair; empty for a one-element item. */
  nodes: SNode[]
  item: unknown
  value?: ReturnType<typeof signal<unknown>>
  index?: ReturnType<typeof signal<number>>
}

const notReady = (): boolean => false
const noNodes: SNode[] = []

/** An item function's accessors, closing over their entry alone. */
function itemValue(entry: ForEntry, keyed: boolean): () => unknown {
  return () => (keyed ? (entry.value ??= signal(entry.item))() : entry.item)
}
function itemIndex(entry: ForEntry, position: number): () => number {
  return () => (entry.index ??= signal(position))()
}

/**
 * The server rebuilds every item when `each` changes; there is no DOM
 * identity to preserve. Each item gets its own marker pair for hydration.
 */
function mountFor(
  props: Props,
  parent: SContainer,
  before: SNode | null,
  owner: InternalOwner,
): Range {
  rejectDynamicContent(parent, 'children')
  const slot = createSlot(parent, before, owner)
  let entries: ForEntry[] = []
  const clear = (): void => {
    for (const entry of entries) {
      disposeInternalOwner(entry.owner)
      if (tearingDown) continue
      remove(entry.open)
      remove(entry.close)
      for (const node of entry.nodes) remove(node)
    }
    entries = []
  }
  runWithOwner(owner, () => {
    onCleanup(clear)
    bind(
      () => props.each,
      (source) => {
        const items = Array.isArray(source) ? source : []
        const by =
          typeof props.by === 'function'
            ? (props.by as (value: unknown) => unknown)
            : null
        clear()
        if (items.length === 0) {
          const value = props.fallback as Child
          updateSlot(slot, value, owner, (branch, at) =>
            createChildMount(value, parent, at, branch),
          )
          return
        }
        disposeMounted(slot.current)
        slot.current = null
        slot.initialized = false
        const seen = new Set<unknown>()
        const nodes: SNode[] = slot.open ? [slot.open] : []
        for (let position = 0; position < items.length; position++) {
          const item = items[position]
          const key = by ? by(item) : item
          // Only a string or number key names its row, so only those are
          // checked for duplicates.
          const keyed =
            (typeof key === 'string' || typeof key === 'number') &&
            !seen.has(key)
          if (keyed) seen.add(key)
          // A row takes the ordinal hydration gives it: the client claims its
          // slot, then its reconcile effect, then its rows. Rows without a
          // string or number key use it as their id segment, and a server
          // effect, created before or after the rows, then takes slot + 1 too.
          const itemOwner = runWithOwner(owner, () =>
            createInternalOwner(
              'branch',
              notReady,
              keyed
                ? `k${encodeURIComponent(key as string | number)}`
                : undefined,
              slot.ordinal + 2 + position,
            ),
          )
          const entry: ForEntry = {
            owner: itemOwner,
            open: slot.marker,
            close: slot.marker,
            nodes: noNodes,
            item,
          }
          let child!: Child
          runWithOwner(itemOwner, () => {
            child =
              typeof props.children === 'function'
                ? (
                    props.children as (
                      item: () => unknown,
                      index: () => number,
                    ) => Child
                  )(itemValue(entry, by !== null), itemIndex(entry, position))
                : (props.children as Child)
          })
          const mounted = mountValue(
            child,
            parent,
            slot.marker,
            itemOwner,
          ).nodes
          const only = mounted[0]
          // An item that is one element needs no item pair: nothing can merge
          // with a neighbour, and the client passes the pair by anyway.
          if (mounted.length === 1 && (only?.kind === 1 || only?.kind === 4)) {
            entry.open = entry.close = only
            nodes.push(only)
          } else {
            entry.nodes = mounted
            insert(parent, (entry.open = comment('i')), only ?? slot.marker)
            insert(parent, (entry.close = comment('/i')), slot.marker)
            nodes.push(entry.open, ...mounted, entry.close)
          }
          entries.push(entry)
        }
        nodes.push(slot.marker)
        slot.range.nodes = nodes
      },
      () => pathOf(parent),
    )
  })
  return slot.range
}

function isMatchDescriptor(value: Child): value is ComponentDescriptor {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    (value as ComponentDescriptor).kind === 'component' &&
    ((value as ComponentDescriptor).component as unknown) === Match
  )
}

function mountSwitch(
  props: Props,
  parent: SContainer,
  before: SNode | null,
  owner: InternalOwner,
): Range {
  rejectDynamicContent(parent, 'children')
  const slot = createSlot(parent, before, owner)
  const children = props.children as Child
  const matches = (
    Array.isArray(children) ? (children.flat(Infinity) as Child[]) : [children]
  ).filter(isMatchDescriptor)
  runWithOwner(owner, () =>
    bind(
      () => {
        let selected: ComponentDescriptor | undefined
        for (const match of matches) {
          const when = match.props.when
          if (when !== null && when !== undefined && when !== false) {
            selected = match
            break
          }
        }
        const child = selected ? selected.props.children : props.fallback
        return typeof child === 'function'
          ? (child as () => Child)()
          : (child as Child)
      },
      (value) =>
        updateSlot(slot, value, owner, (branch, at) =>
          createChildMount(value, parent, at, branch),
        ),
      () => pathOf(parent),
    ),
  )
  return slot.range
}

function mountDynamic(
  props: Props,
  parent: SContainer,
  before: SNode | null,
  owner: InternalOwner,
): Range {
  rejectDynamicContent(parent, 'children')
  const slot = createSlot(parent, before, owner)
  let current: unknown
  runWithOwner(owner, () =>
    bind(
      () => props.component,
      (component) => {
        if (Object.is(component, current)) return
        current = component
        const nextProps: Props = Object.create(
          Object.getPrototypeOf(props) as object | null,
        ) as Props
        Object.defineProperties(
          nextProps,
          Object.getOwnPropertyDescriptors(props),
        )
        delete nextProps.component
        const value =
          typeof component === 'string'
            ? jsx(component, nextProps)
            : component
              ? ({
                  kind: 'component',
                  component: component as Component,
                  props: nextProps,
                } as unknown as Child)
              : null
        updateSlot(slot, value, owner, (branch, at) =>
          createChildMount(value, parent, at, branch),
        )
      },
      () => pathOf(parent),
    ),
  )
  return slot.range
}

/** A portal's target is outside the root: the server emits only the pair. */
function mountPortal(
  props: Props,
  parent: SContainer,
  before: SNode | null,
  owner: InternalOwner,
): Range {
  void props
  const slot = createSlot(parent, before, owner)
  return slot.range
}

function mountBoundary(
  props: Props,
  parent: SContainer,
  before: SNode | null,
  owner: InternalOwner,
): Range {
  rejectDynamicContent(parent, 'children')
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
  try {
    renderContent(props.children as Child)
  } catch (error) {
    showFallback(error)
  }
  return slot.range
}

function mountTemplate(
  descriptor: TemplateDescriptor,
  parent: SContainer,
  before: SNode | null,
  owner: InternalOwner,
): Range {
  const slots: SNode[] = []
  const holder = fragment()
  const create = (instruction: Instruction, target: SContainer): void => {
    let node: SNode
    if (instruction.op === 'text') {
      node = text(instruction.value ?? '')
      if (instruction.slot !== undefined) {
        // A dynamic text slot: markers keep it a separate text node after
        // parsing, except inside RCDATA, where the element has one text node.
        const rcdata = target.kind === 1 && rcdataElements.has(target.tag)
        rejectDynamicContent(target, 'text')
        if (!rcdata) insert(target, comment('b'), null)
        insert(target, node, null)
        if (!rcdata) insert(target, comment('/b'), null)
        slots[instruction.slot] = node
        return
      }
    } else if (instruction.op === 'anchor') {
      rejectDynamicContent(target, 'children')
      const rcdata = target.kind === 1 && rcdataElements.has(target.tag)
      if (rcdata)
        throw new Error(
          `<${target.tag}> cannot contain child slots on the server`,
        )
      insert(target, comment('b'), null)
      node = comment('/b')
    } else {
      const namespace = instruction.ns ?? parentNamespace(target)
      const created = element(instruction.tag ?? 'div', namespace)
      for (const [name, value] of instruction.attrs ?? [])
        applyOneProp(created, name, value)
      node = created
    }
    insert(target, node, null)
    if (instruction.slot !== undefined) slots[instruction.slot] = node
    if (node.kind === 1)
      for (const child of instruction.children ?? []) create(child, node)
  }
  for (const instruction of descriptor.plan.nodes) create(instruction, holder)
  const nodes = moveChildren(holder, before?.parent ?? parent, before)
  const range: Range = { nodes, owner }
  runWithOwner(owner, () => {
    descriptor.setup({
      attr(slot, name, get) {
        const target = slots[slot]
        if (target?.kind === 1)
          bind(
            get,
            (value) => applyOneProp(target, name, value),
            () => elementPath(target),
          )
      },
      text(slot, get) {
        const node = slots[slot]
        if (node?.kind === 3)
          bind(
            get,
            (value) => {
              node.data = String(value)
            },
            () => (node.parent ? pathOf(node.parent) : 'root'),
          )
      },
      child(slot, get) {
        const marker = slots[slot]
        if (marker?.kind !== 8 || !marker.parent) return
        const target: Slot = {
          parent: marker.parent,
          open: marker.prev?.kind === 8 ? marker.prev : null,
          marker,
          current: null,
          range: { nodes: [marker], owner },
          initialized: false,
          value: undefined,
          ordinal: claimInternalOrdinal(),
        }
        onCleanup(() => {
          disposeMounted(target.current)
          target.current = null
          if (!tearingDown) {
            if (target.open) remove(target.open)
            remove(target.marker)
          }
          target.range.nodes = []
        })
        bind(
          () => get() as Child,
          (value) =>
            updateSlot(target, value, owner, (branch, at) =>
              createChildMount(value, target.parent, at, branch),
            ),
          () => pathOf(target.parent),
        )
      },
      event() {
        // Events attach on the client only.
      },
    })
  })
  return range
}

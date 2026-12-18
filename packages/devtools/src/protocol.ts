/**
 * Messages between the in-page agent and the panel
 * (docs/architecture/devtools.md, section 4). Every message is JSON.
 */

export const PROTOCOL = 1

export interface Request {
  benos: 'devtools'
  protocol: number
  kind: 'request'
  id: number
  method: string
  params?: unknown
}

export interface Response {
  benos: 'devtools'
  protocol: number
  kind: 'response'
  id: number
  result?: unknown
  error?: { message: string }
}

export interface Event {
  benos: 'devtools'
  protocol: number
  kind: 'event'
  name: string
  data: unknown
}

export type Envelope = Request | Response | Event

export function isEnvelope(value: unknown): value is Envelope {
  if (typeof value !== 'object' || value === null) return false
  const message = value as Partial<Envelope>
  return (
    message.benos === 'devtools' &&
    typeof message.protocol === 'number' &&
    (message.kind === 'request' ||
      message.kind === 'response' ||
      message.kind === 'event')
  )
}

/** A value as it crosses the boundary; never a clone of an app object. */
export type Preview =
  | { t: 'undefined' }
  | { t: 'null' }
  | { t: 'boolean'; v: boolean }
  /** As a string, so `NaN`, `-0`, and `Infinity` survive JSON. */
  | { t: 'number'; v: string }
  | { t: 'bigint'; v: string }
  | { t: 'string'; v: string; length?: number }
  | { t: 'symbol'; v: string }
  | { t: 'function'; name: string; handle: string; node?: string }
  | {
      t: 'object'
      class: string
      handle: string
      summary?: string
      size?: number
      entries?: Array<[string, Preview]>
      more?: number
    }
  /** An accessor property: never invoked without an explicit action. */
  | { t: 'getter'; name: string }
  | { t: 'cycle' }
  | { t: 'unreadable'; reason: string }

export interface RuntimeInfo {
  id: number
  benos: string
  protocol: number
  dom: boolean
}

export interface OwnerSummary {
  id: string
  /** The kernel owner kind. */
  kind: string
  /** A component's name, a control (`For`), `render`, or the owner kind. */
  name: string
  control?: string
  key?: string
  disposed: boolean
  children: number
  loc?: string
}

export interface RootSummary extends OwnerSummary {
  runtime: number
  rootKind: 'render' | 'root' | 'synthetic'
  host?: string
}

export interface NodeSummary {
  id: string
  kernelId: number
  kind: 'state' | 'computed' | 'effect'
  tier?: 'render' | 'user'
  name: string
  loc?: string
  value?: Preview
  version?: number
  status?: string
  live?: boolean
  fresh?: boolean
  /** A signal made by `signal()`: the panel may offer the explicit Edit. */
  editable?: boolean
}

export interface BindingSummary {
  node?: string
  kind: 'attribute' | 'text' | 'child' | 'event'
  name?: string
  /** A one-line summary of the element, such as `<button.primary>`. */
  target: string
  /** The element's id, for `highlight`. */
  element?: string
  loc?: string
  reads: string[]
}

export interface OwnerDetails extends OwnerSummary {
  parent?: string
  boundary: boolean
  pendingMounts: number
  /** A handle to the component function: `value.invoke`-free, for revealing it. */
  definition?: string
  host?: string
  props?: Array<[string, Preview]>
  /** A handle to the props object, so a getter prop can be invoked by path. */
  propsHandle?: string
  signals: NodeSummary[]
  computations: NodeSummary[]
  bindings: BindingSummary[]
  contexts: Array<[string, Preview]>
}

export interface NodeDetails extends NodeSummary {
  owner?: string
  createdIn?: string
  sources: string[]
  subscribers: string[]
  binding?: BindingSummary
  error?: Preview
}

export interface Graph {
  root: string
  nodes: NodeSummary[]
  edges: Array<[source: string, consumer: string]>
}

/** A module adapter's description with its values as previews (8e). */
export interface ModuleNodeView {
  title: string
  badge?: string
  key?: string
  /**
   * A field holding a Benos accessor shows the node's cached value (never
   * evaluated) and links to the node.
   */
  fields: Array<{ label: string; value: Preview; node?: string }>
  children: ModuleNodeView[]
  /** Children not sent (over the per-node limit). */
  more?: number
  actions?: Array<{ id: string; label: string }>
}

export interface ModuleSnapshot {
  name: string
  instances: Array<{ id: string; node: ModuleNodeView }>
}

/** The answer to `hello`. */
export interface Hello {
  protocol: number
  runtimes: RuntimeInfo[]
  /**
   * When binding records start: `since` is 0 when they are recorded from page
   * load, a `performance.now()` time when from the first panel connection.
   * Elements created before it have no binding records.
   */
  bindings: { mode: 'load' | 'connect'; since: number | null }
}

/** `element.inspect` and the `picked` event. */
export interface ElementInspection {
  element: string
  /** The element's id, for `highlight`. */
  elementId: string
  /** The component (or render root) the element belongs to. */
  owner?: string
  bindings: BindingSummary[]
}

/**
 * `highlight` takes one target, or none to clear: an owner (its DOM range),
 * an element, or a node (the elements of the bindings it feeds).
 */
export interface HighlightTarget {
  owner?: string
  element?: string
  node?: string
}

/**
 * Requests: `hello`, `tree.roots`, `tree.children {owner, offset, limit,
 * fold}`, `owner.details {owner}`, `node.details {node}`, `node.graph {node,
 * depth}`, `element.inspect`, `value.expand {handle, path}`, `watch {nodes}`,
 * `pick.start`, `pick.stop`, `highlight HighlightTarget`, and the explicit
 * actions `state.write {node, value}`, `node.evaluate {node}`, `value.invoke
 * {handle, path}`.
 *
 * The recorder (8d): `record.start RecordOptions`, `record.stop`,
 * `record.clear`, `record.status`, `record.flushes {offset, limit}`,
 * `record.flush {flush}`, `record.chain {flush, seq}`, `record.report`,
 * `record.export`, and `source.resolve StackFrame` (answered asynchronously).
 *
 * The profiler (DX-15b): `record.flame {flush}` and `record.profile {node}`;
 * the report also groups time by component. Time travel: `travel.points`,
 * `travel.state {seq}`, `travel.status`, and the explicit actions
 * `travel.apply {seq}` and `travel.present`; event `travel.state`. Leaks:
 * `leaks.scan` and `leaks.track {on}`.
 *
 * Module panels (8e): `module.list`, `module.snapshot {name}`, `module.watch
 * {names}`, and the explicit `module.action {name, instance, key, action}`.
 *
 * Events: `runtimes`, `tree.stale`, `values {[node]: NodeSummary}`, `picked
 * ElementInspection`, `pick.stopped`, `overflow`, `record.state`, and
 * `record.flush {flushes: FlushSummary[], dropped}`, and `module.changed
 * {names}`.
 */
export type Method =
  | 'hello'
  | 'tree.roots'
  | 'tree.children'
  | 'owner.details'
  | 'node.details'
  | 'node.graph'
  | 'element.inspect'
  | 'value.expand'
  | 'watch'
  | 'pick.start'
  | 'pick.stop'
  | 'highlight'
  | 'state.write'
  | 'node.evaluate'
  | 'value.invoke'
  | 'record.start'
  | 'record.stop'
  | 'record.clear'
  | 'record.status'
  | 'record.flushes'
  | 'record.flush'
  | 'record.chain'
  | 'record.report'
  | 'record.export'
  | 'record.flame'
  | 'record.profile'
  | 'travel.points'
  | 'travel.state'
  | 'travel.status'
  | 'travel.apply'
  | 'travel.present'
  | 'leaks.scan'
  | 'leaks.track'
  | 'source.resolve'
  | 'module.list'
  | 'module.snapshot'
  | 'module.watch'
  | 'module.action'

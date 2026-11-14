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
}

export interface BindingSummary {
  node?: string
  kind: 'attribute' | 'text' | 'child' | 'event'
  name?: string
  target: string
  loc?: string
  reads: string[]
}

export interface OwnerDetails extends OwnerSummary {
  parent?: string
  boundary: boolean
  pendingMounts: number
  definition?: string
  host?: string
  props?: Array<[string, Preview]>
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

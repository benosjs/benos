export interface ReadonlySignal<T> {
  (): T
}

export interface Signal<T> extends ReadonlySignal<T> {
  set(value: T): void
  update(fn: (previous: T) => T): void
  readonly(): ReadonlySignal<T>
}

export interface SignalOptions<T> {
  equals?: false | ((previous: T, next: T) => boolean)
  name?: string
}

export interface Context<T> {
  readonly Provider: (props: { value: T; children?: unknown }) => unknown
}

type OwnerKind = 'root' | 'component' | 'branch' | 'effect-run' | 'boundary'
/** Per-root record set by a server or hydrating renderer; see ssr.md. */
export interface InternalRequest {
  id: string
  mode: 'server' | 'hydrate'
  resources: Map<string, unknown>
  queries: Map<string, unknown>
  signal?: AbortSignal
  /** `shell` marks work the streamed shell waits for (the router's navigation). */
  track?: (promise: Promise<unknown>, shell?: boolean) => void
  onError?: (error: unknown, info: { phase: 'setup' | 'data' }) => void
  response?: { status: number; headers: Headers }
  /** Registers work to run when the request root is disposed. */
  cleanup?: (fn: () => void) => void
  /** Server: launched, tracked resources still pending (async maintains it). */
  pendingCount?: number
  /** Hydrate: the streamed-boundary ID of a Suspense marker, if its patch is still to come. */
  pendingOf?: (marker: object) => string | undefined
  /** Hydrate: runs `next` when that boundary's patch lands, or at the end of the stream. */
  whenPatched?: (id: string, next: () => void) => void
  /** Hydrate: runs `next` when a snapshot with that key lands, or at the end of the stream. */
  whenSnapshot?: (key: string, next: () => void) => void
}
type Producer = StateNode<unknown> | ComputedNode<unknown>
type Consumer = ComputedNode<unknown> | EffectNode
type Computation = ComputedNode<unknown> | EffectNode
interface Dependency {
  source: Producer
  consumer: Consumer
  seenVersion: number
  seenEpoch: number
  prevSource: Dependency | null
  nextSource: Dependency | null
  prevSink: Dependency | null
  nextSink: Dependency | null
  active: boolean
}

interface Sources {
  firstSource: Dependency | null
  lastSource: Dependency | null
  sourceCount: number
  sourceMap: Map<Producer, Dependency> | null
  recycledSource: Dependency | null
  trackEpoch: number
}

interface Sinks {
  firstSink: Dependency | null
  lastSink: Dependency | null
  sinkCount: number
  debugEdges?: Set<Consumer>
}

interface Owner {
  parent: Owner | null
  firstChild: Owner | null
  lastChild: Owner | null
  prevSibling: Owner | null
  nextSibling: Owner | null
  cleanups: Array<() => void> | null
  contexts: Map<symbol, unknown> | null
  /** The computations it owns, in creation order (linked through them). */
  firstOwned: Computation | null
  lastOwned: Computation | null
  mountJobs: Set<MountJob> | null
  mountReady: (() => boolean) | null
  errorHandler: ((error: unknown) => void) | null
  hasResources: boolean
  gate: 0 | 1 | 2
  disposed: boolean
  disposing: boolean
  kind: OwnerKind
  /** Creation order under the parent; a slot branch reuses its slot's. */
  ordinal: number
  /** Next ordinal for a child owner, a computation, a slot, or a unique id. */
  childOrdinal: number
  /** Set by a keyed list; the id segment used instead of the ordinal. */
  key?: string
  /** Set on a server or hydrating root only. */
  request?: InternalRequest
}

interface StateNode<T> extends Sinks {
  inRequest?: boolean
  warnedRequest?: boolean
  kind: 'state'
  id: number
  value: T
  version: number
  equals: false | ((previous: T, next: T) => boolean)
  name: string | undefined
}

/** A computation's links in its owner's list. */
interface Owned {
  prevOwned: Computation | null
  nextOwned: Computation | null
}

interface ComputedNode<T> extends Sources, Sinks, Owned {
  kind: 'computed'
  id: number
  evaluate: () => T
  cacheKind: 0 | 1 | 2 // uninitialized, value, error
  cachedValue: T | undefined
  cachedError: unknown
  version: number
  lastCheckedWriteVersion: number
  status: 'clean' | 'check' | 'running' | 'disposed'
  live: boolean
  owner: Owner
  markVersion: number
}

interface EffectNode extends Sources, Owned {
  ordinal: number
  kind: 'effect'
  id: number
  run: () => void
  tier: 'render' | 'user'
  queued: boolean
  prevQueue: EffectNode | null
  nextQueue: EffectNode | null
  hasRun: boolean
  disposed: boolean
  owner: Owner
  runOwner: Owner | null
  markVersion: number
  flushVersion: number
  executions: number
  /**
   * A renderer binding's record and index (see `createRenderEffect`): `run`
   * is then a shared function that reads them through `this`, so a binding
   * needs no closure of its own.
   */
  data: unknown
  slot: number
}

interface MountJob {
  run: () => void
  owner: Owner
  queued: boolean
  prevQueue: MountJob | null
  nextQueue: MountJob | null
  cancelled: boolean
}

const renderQueue: { head: EffectNode | null; tail: EffectNode | null } = {
  head: null,
  tail: null,
}
const userQueue: { head: EffectNode | null; tail: EffectNode | null } = {
  head: null,
  tail: null,
}
const mountQueue: { head: MountJob | null; tail: MountJob | null } = {
  head: null,
  tail: null,
}
const pendingErrors: unknown[] = []
const gatedEffects = new Set<EffectNode>()
const gatedMounts = new Set<MountJob>()
const contextIds = new WeakMap<object, symbol>()
const contextDefaults = new WeakMap<object, unknown>()
const providerOwners = new WeakMap<object, Owner>()
const inspectedSignals = new WeakMap<() => unknown, StateNode<unknown>>()
const inspectedComputeds = new WeakMap<() => unknown, ComputedNode<unknown>>()
let currentOwner: Owner | null = null
let currentEffectRun: EffectNode | null = null
let currentConsumer: Consumer | null = null
let ownerCreationCount = 0
let trackingSuppression = 0
let computedDepth = 0
let batchDepth = 0
let setupDepth = 0
let flushing = false
let writeVersion = 0
let nextNodeId = 1
let nextUniqueId = 0
let flushVersion = 0
let activeRequests = 0
const development = process.env.NODE_ENV !== 'production'
const debugState = development
  ? {
      currentRunningEffect: null as EffectNode | null,
      recentWrites: [] as string[],
    }
  : null

// Development-only devtools reporting (docs/architecture/devtools.md). Every
// use is a standalone `if (development && devtools…)` statement, so production
// builds drop all of it and stay byte-for-byte unchanged.
interface DevtoolsSink {
  /** Just before a write changes the value (time travel reads the old one). */
  writing?(node: StateNode<unknown>): void
  write(node: StateNode<unknown>): void
  run(node: Computation): void
  ran(node: Computation): void
  mount(owner: Owner): void
  flush(start: boolean): void
  dispose(owner: Owner): void
  error(error: unknown, owner: Owner | null): void
}
interface DevtoolsReporter {
  sink: DevtoolsSink | null
  root(owner: Owner, kind: 'root' | 'synthetic'): void
  state(node: StateNode<unknown>, owner: Owner | null): void
  effect(node: EffectNode): void
}
const devtools: DevtoolsReporter | undefined = development
  ? (
      globalThis as typeof globalThis & {
        __BENOS_DEVTOOLS_HOOK__?: {
          core?: (adapter: object) => DevtoolsReporter | undefined
        }
      }
    ).__BENOS_DEVTOOLS_HOOK__?.core?.(devtoolsAdapter())
  : undefined

function rejectComputedSideEffect(name: string): void {
  if (computedDepth !== 0)
    throw new Error(`${name} cannot run during computed evaluation`)
}

function createOwner(
  parent: Owner | null,
  kind: OwnerKind,
  ordinal?: number,
): Owner {
  if (development) ownerCreationCount++
  const owner: Owner = {
    parent,
    firstChild: null,
    lastChild: null,
    prevSibling: parent?.lastChild ?? null,
    nextSibling: null,
    cleanups: null,
    contexts: null,
    firstOwned: null,
    lastOwned: null,
    mountJobs: null,
    mountReady: null,
    errorHandler: null,
    hasResources: false,
    gate: 0,
    disposed: false,
    disposing: false,
    kind,
    ordinal: ordinal ?? (parent ? parent.childOrdinal++ : 0),
    childOrdinal: 0,
  }
  if (parent) {
    parent.hasResources = true
    if (parent.lastChild) parent.lastChild.nextSibling = owner
    else parent.firstChild = owner
    parent.lastChild = owner
  }
  return owner
}

function ensureCurrentEffectRunOwner(): Owner | null {
  const run = currentEffectRun
  if (
    run &&
    !run.runOwner &&
    currentOwner === run.owner &&
    !run.owner.disposed &&
    !run.owner.disposing
  ) {
    run.runOwner = createOwner(run.owner, 'effect-run', run.ordinal)
    currentOwner = run.runOwner
  }
  return currentOwner
}

function unlinkOwner(owner: Owner): void {
  const parent = owner.parent
  if (!parent) return
  if (owner.prevSibling) owner.prevSibling.nextSibling = owner.nextSibling
  else parent.firstChild = owner.nextSibling
  if (owner.nextSibling) owner.nextSibling.prevSibling = owner.prevSibling
  else parent.lastChild = owner.prevSibling
  owner.parent = null
  owner.prevSibling = null
  owner.nextSibling = null
}

function own(owner: Owner, node: Computation): void {
  owner.hasResources = true
  node.prevOwned = owner.lastOwned
  if (owner.lastOwned) owner.lastOwned.nextOwned = node
  else owner.firstOwned = node
  owner.lastOwned = node
}

function disown(node: Computation): void {
  const owner = node.owner
  if (!node.prevOwned && owner.firstOwned !== node) return
  if (node.prevOwned) node.prevOwned.nextOwned = node.nextOwned
  else owner.firstOwned = node.nextOwned
  if (node.nextOwned) node.nextOwned.prevOwned = node.prevOwned
  else owner.lastOwned = node.prevOwned
  node.prevOwned = node.nextOwned = null
}

function syntheticOwner(kind: 'computed' | 'effect'): Owner {
  if (development)
    console.warn(
      `Ownerless ${kind} has a detached lifetime; dispose ownerless effects explicitly.`,
    )
  if (development && devtools) {
    const owner = createOwner(null, 'root')
    devtools.root(owner, 'synthetic')
    return owner
  }
  return createOwner(null, 'root')
}

function routeError(error: unknown, from: Owner | null): void {
  if (development && devtools?.sink) devtools.sink.error(error, from)
  let owner = from
  while (owner) {
    if (!owner.disposed && !owner.disposing && owner.errorHandler) {
      try {
        owner.errorHandler(error)
        return
      } catch (nextError) {
        error = nextError
      }
    }
    owner = owner.parent
  }
  pendingErrors.push(error)
}

function reportError(error: unknown): void {
  try {
    const host = globalThis as typeof globalThis & {
      reportError?: (error: unknown) => void
    }
    if (typeof host.reportError === 'function') host.reportError(error)
    else console.error(error)
  } catch {
    // Reporting must not make a signal write throw.
  }
}

export function reportInternalError(error: unknown): void {
  reportError(error)
}

function reportPendingErrors(): void {
  if (pendingErrors.length === 0) return
  for (const error of pendingErrors.splice(0)) reportError(error)
}

function unlinkSource(edge: Dependency): void {
  const node = edge.consumer
  if (edge.active) unlinkSink(edge)
  if (edge.prevSource) edge.prevSource.nextSource = edge.nextSource
  else node.firstSource = edge.nextSource
  if (edge.nextSource) edge.nextSource.prevSource = edge.prevSource
  else node.lastSource = edge.prevSource
  node.sourceCount--
  node.sourceMap?.delete(edge.source)
  edge.prevSource = null
  edge.nextSource = null
  if (
    !node.recycledSource &&
    !(node.kind === 'effect' ? node.disposed : node.status === 'disposed')
  ) {
    // An inactive pooled edge must not retain its former producer.
    edge.source = null as unknown as Producer
    node.recycledSource = edge
  }
}

function disposeComputed(node: ComputedNode<unknown>): void {
  if (node.status === 'disposed') return
  node.status = 'disposed'
  while (node.firstSource) unlinkSource(node.firstSource)
  while (node.firstSink) unlinkSink(node.firstSink)
  node.recycledSource = null
  disown(node)
}

function disposeEffect(
  node: EffectNode,
  errors: Array<[unknown, Owner]>,
): void {
  if (node.disposed) return
  node.disposed = true
  gatedEffects.delete(node)
  removeQueuedEffect(node)
  while (node.firstSource) unlinkSource(node.firstSource)
  node.recycledSource = null
  disown(node)
  if (node.runOwner) {
    collectDisposal(node.runOwner, errors)
    node.runOwner = null
  }
}

function detachDependencyFreeEffect(node: EffectNode): void {
  if (node.sourceCount) return
  disown(node)
  if (node.runOwner && !node.runOwner.hasResources) {
    unlinkOwner(node.runOwner)
    node.runOwner = null
  }
}

function requestOf(owner: Owner): InternalRequest | undefined {
  let root = owner
  while (root.parent) root = root.parent
  return root.request
}

function collectDisposal(owner: Owner, errors: Array<[unknown, Owner]>): void {
  if (owner.disposed) return
  owner.disposed = true
  if (development && owner.request) activeRequests--
  owner.disposing = true
  for (const job of owner.mountJobs ?? []) gatedMounts.delete(job)
  while (owner.lastChild) collectDisposal(owner.lastChild, errors)
  for (let node; (node = owner.firstOwned);) {
    disown(node)
    if (node.kind === 'effect') disposeEffect(node, errors)
    else disposeComputed(node)
  }
  if (owner.mountJobs) {
    for (const job of owner.mountJobs) {
      job.cancelled = true
      removeQueuedMount(job)
    }
    owner.mountJobs.clear()
  }
  if (owner.cleanups) {
    const previousOwner = currentOwner
    currentOwner = owner
    try {
      for (let index = owner.cleanups.length - 1; index >= 0; index--) {
        try {
          owner.cleanups[index]?.()
        } catch (error) {
          errors.push([error, owner.parent ?? owner])
        }
      }
    } finally {
      currentOwner = previousOwner
    }
    owner.cleanups = null
  }
  owner.contexts = null
  owner.errorHandler = null
  owner.disposing = false
  if (development && devtools?.sink) devtools.sink.dispose(owner)
  unlinkOwner(owner)
}

function finishDisposal(errors: Array<[unknown, Owner]>): void {
  if (errors.length === 0) return
  const before = pendingErrors.length
  for (const [error, owner] of errors) routeError(error, owner)
  if (!flushing && pendingErrors.length > before) {
    const unhandled = pendingErrors.splice(before)
    if (unhandled.length === 1) throw unhandled[0]
    throw new AggregateError(unhandled, 'Multiple cleanup errors')
  }
}

function disposeOwner(owner: Owner): void {
  const errors: Array<[unknown, Owner]> = []
  collectDisposal(owner, errors)
  finishDisposal(errors)
}

export function createRoot<T>(fn: (dispose: () => void) => T): T {
  rejectComputedSideEffect('createRoot')
  const root = createOwner(null, 'root')
  if (development && devtools) devtools.root(root, 'root')
  // A root made during a request (a route loader's, for example) shares the
  // request's caches and ids; its creator still owns its disposal.
  const inherited = currentOwner && requestOf(currentOwner)
  if (inherited) root.request = inherited
  const previousOwner = currentOwner
  const previousEffectRun = currentEffectRun
  let result!: T
  let failed = false
  let thrown: unknown
  setupDepth++
  currentOwner = root
  currentEffectRun = null
  try {
    result = fn(() => disposeOwner(root))
  } catch (error) {
    failed = true
    thrown = error
  } finally {
    currentOwner = previousOwner
    currentEffectRun = previousEffectRun
    if (failed) {
      try {
        disposeOwner(root)
      } catch (error) {
        reportError(error)
      }
    }
    setupDepth--
    maybeFlush()
  }
  if (failed) throw thrown
  return result
}

export function createUniqueId(): string {
  const owner = currentOwner
  if (!owner || owner.disposed || owner.disposing)
    throw new Error('createUniqueId requires an active owner')
  const request = requestOf(owner)
  if (!request) return `b${nextUniqueId++}`
  let path = ''
  for (let current = owner; current.parent; current = current.parent)
    path = `-${current.key ?? current.ordinal}${path}`
  return `b${request.id}${path}-${owner.childOrdinal++}`
}

export function onCleanup(fn: () => void): void {
  rejectComputedSideEffect('onCleanup')
  const owner = ensureCurrentEffectRunOwner()
  if (!owner || owner.disposed || owner.disposing)
    throw new Error('onCleanup requires an active owner')
  owner.hasResources = true
  ;(owner.cleanups ??= []).push(fn)
}

function enqueueMount(job: MountJob): void {
  if (job.queued || job.cancelled || job.owner.disposed) return
  job.queued = true
  job.prevQueue = mountQueue.tail
  job.nextQueue = null
  if (mountQueue.tail) mountQueue.tail.nextQueue = job
  else mountQueue.head = job
  mountQueue.tail = job
}

function dequeueMount(): MountJob | null {
  const job = mountQueue.head
  if (!job) return null
  removeQueuedMount(job)
  return job
}

function removeQueuedMount(job: MountJob): void {
  if (!job.queued) return
  if (job.prevQueue) job.prevQueue.nextQueue = job.nextQueue
  else mountQueue.head = job.nextQueue
  if (job.nextQueue) job.nextQueue.prevQueue = job.prevQueue
  else mountQueue.tail = job.prevQueue
  job.prevQueue = null
  job.nextQueue = null
  job.queued = false
}

export function onMount(fn: () => void): void {
  rejectComputedSideEffect('onMount')
  let owner = currentOwner
  while (owner && (owner.kind !== 'component' || !owner.mountReady))
    owner = owner.parent
  if (!owner || owner.disposed)
    throw new Error('onMount requires a renderer-associated component owner')
  const job: MountJob = {
    run: fn,
    owner,
    queued: false,
    prevQueue: null,
    nextQueue: null,
    cancelled: false,
  }
  ;(owner.mountJobs ??= new Set()).add(job)
  owner.hasResources = true
  if (owner.mountReady?.()) enqueueMount(job)
  maybeFlush()
}

export function createContext<T>(defaultValue: T): Context<T> {
  const id = Symbol('context')
  const context: Context<T> = {
    Provider(props): unknown {
      rejectComputedSideEffect('Provider')
      const parent = ensureCurrentEffectRunOwner()
      if (!parent || parent.disposed)
        throw new Error('Provider requires an active owner')
      const captured = untrack(() => props.value)
      const child = createOwner(parent, 'branch')
      child.hasResources = true
      ;(child.contexts ??= new Map()).set(id, captured)
      const result = runWithOwner(child, () => {
        if (development) {
          let warned = false
          effect(() => {
            const next = props.value
            if (!warned && !Object.is(next, captured)) {
              warned = true
              console.warn(
                'Provider value changed after creation; remount to replace it.',
              )
            }
          })
        }
        const children = props.children
        return typeof children === 'function'
          ? (children as () => unknown)()
          : children
      })
      if (
        (typeof result === 'object' && result !== null) ||
        typeof result === 'function'
      )
        providerOwners.set(result, child)
      return result
    },
  }
  contextIds.set(context, id)
  contextDefaults.set(context, defaultValue)
  return context
}

export function getContext<T>(context: Context<T>): T {
  let owner = currentOwner
  if (!owner) throw new Error('getContext requires an active owner')
  const id = contextIds.get(context)
  if (!id) return contextDefaults.get(context) as T
  while (owner) {
    if (owner.contexts?.has(id)) return owner.contexts.get(id) as T
    owner = owner.parent
  }
  return contextDefaults.get(context) as T
}

function linkSink(edge: Dependency): void {
  if (edge.active) return
  const source = edge.source
  edge.active = true
  edge.prevSink = source.lastSink
  edge.nextSink = null
  if (source.lastSink) source.lastSink.nextSink = edge
  else source.firstSink = edge
  source.lastSink = edge
  source.sinkCount++
  source.debugEdges?.add(edge.consumer)
  if (source.kind === 'computed' && source.sinkCount === 1) {
    source.live = true
    for (
      let dependency = source.firstSource;
      dependency;
      dependency = dependency.nextSource
    )
      linkSink(dependency)
  }
}

function unlinkSink(edge: Dependency): void {
  if (!edge.active) return
  const source = edge.source
  if (edge.prevSink) edge.prevSink.nextSink = edge.nextSink
  else source.firstSink = edge.nextSink
  if (edge.nextSink) edge.nextSink.prevSink = edge.prevSink
  else source.lastSink = edge.prevSink
  edge.prevSink = null
  edge.nextSink = null
  edge.active = false
  source.sinkCount--
  source.debugEdges?.delete(edge.consumer)
  if (source.kind === 'computed' && source.sinkCount === 0) {
    source.live = false
    for (
      let dependency = source.firstSource;
      dependency;
      dependency = dependency.nextSource
    )
      unlinkSink(dependency)
  }
}

function moveSourceToTail(node: Sources, edge: Dependency): void {
  if (node.lastSource === edge) return
  if (edge.prevSource) edge.prevSource.nextSource = edge.nextSource
  else node.firstSource = edge.nextSource
  if (edge.nextSource) edge.nextSource.prevSource = edge.prevSource
  edge.prevSource = node.lastSource
  edge.nextSource = null
  if (node.lastSource) node.lastSource.nextSource = edge
  node.lastSource = edge
}

function track(source: Producer): void {
  const consumer = trackingSuppression === 0 ? currentConsumer : null
  if (!consumer || (consumer.kind === 'effect' && consumer.disposed)) return
  let edge = consumer.firstSource
  if (edge?.source !== source) {
    if (consumer.sourceMap) edge = consumer.sourceMap.get(source) ?? null
    else {
      edge = edge?.nextSource ?? null
      while (edge && edge.source !== source) edge = edge.nextSource
    }
  }
  if (edge?.seenEpoch === consumer.trackEpoch) return
  if (edge) {
    edge.seenEpoch = consumer.trackEpoch
    edge.seenVersion = source.version
    moveSourceToTail(consumer, edge)
    return
  }
  edge = consumer.recycledSource
  if (edge) {
    consumer.recycledSource = null
    edge.source = source
    edge.seenVersion = source.version
    edge.seenEpoch = consumer.trackEpoch
    edge.prevSource = consumer.lastSource
  } else {
    edge = {
      source,
      consumer,
      seenVersion: source.version,
      seenEpoch: consumer.trackEpoch,
      prevSource: consumer.lastSource,
      nextSource: null,
      prevSink: null,
      nextSink: null,
      active: false,
    }
  }
  if (consumer.lastSource) consumer.lastSource.nextSource = edge
  else consumer.firstSource = edge
  consumer.lastSource = edge
  consumer.sourceCount++
  if (consumer.sourceCount === 5) {
    consumer.sourceMap = new Map()
    for (
      let existing = consumer.firstSource;
      existing;
      existing = existing.nextSource
    )
      consumer.sourceMap.set(existing.source, existing)
  } else consumer.sourceMap?.set(source, edge)
  if (consumer.kind === 'effect' || consumer.live) linkSink(edge)
}

function finishTracking(node: Consumer, failed: boolean): void {
  let edge = node.firstSource
  while (edge) {
    const next = edge.nextSource
    if (edge.seenEpoch !== node.trackEpoch) {
      if (failed) edge.seenVersion = edge.source.version
      else unlinkSource(edge)
    }
    edge = next
  }
}

function readComputed<T>(source: ComputedNode<T>): T {
  try {
    ensureFresh(source)
  } catch (error) {
    track(source as Producer)
    throw error
  }
  track(source as Producer)
  if (source.cacheKind === 2) throw source.cachedError
  if (source.cacheKind === 1) return source.cachedValue as T
  throw new Error('Computed value is uninitialized')
}

function ensureFresh<T>(node: ComputedNode<T>): void {
  if (node.status === 'disposed') throw new Error('Computed owner is disposed')
  if (node.status === 'running')
    throw new Error(
      development
        ? `Recursive computed read at computed#${node.id}`
        : 'Recursive computed read',
    )
  if (node.cacheKind !== 0) {
    if (node.live && node.status === 'clean') return
    if (!node.live && node.lastCheckedWriteVersion === writeVersion) return
    let changed = false
    for (
      let dependency = node.firstSource;
      dependency;
      dependency = dependency.nextSource
    ) {
      if (dependency.source.kind === 'computed') {
        try {
          ensureFresh(dependency.source)
        } catch {
          // The cached error is observed by the evaluation below.
        }
      }
      if (dependency.seenVersion !== dependency.source.version) changed = true
    }
    if (!changed) {
      node.status = 'clean'
      node.lastCheckedWriteVersion = writeVersion
      return
    }
  }
  const previousConsumer = currentConsumer
  const previousSuppression = trackingSuppression
  if (development && devtools?.sink)
    devtools.sink.run(node as ComputedNode<unknown>)
  currentConsumer = node as ComputedNode<unknown>
  trackingSuppression = 0
  computedDepth++
  node.status = 'running'
  node.trackEpoch++
  let next!: T
  let failure: unknown
  let failed = false
  try {
    next = node.evaluate()
  } catch (error) {
    failed = true
    failure = error
  } finally {
    computedDepth--
    currentConsumer = previousConsumer
    trackingSuppression = previousSuppression
  }
  finishTracking(node as ComputedNode<unknown>, failed)
  const previousKind = node.cacheKind
  const previousValue = node.cachedValue
  if (failed) {
    node.cacheKind = 2
    node.cachedError = failure
    node.version++
  } else {
    node.cacheKind = 1
    node.cachedValue = next
    if (previousKind !== 1 || !Object.is(previousValue, next)) node.version++
  }
  node.lastCheckedWriteVersion = writeVersion
  node.status = 'clean'
  if (development && devtools?.sink)
    devtools.sink.ran(node as ComputedNode<unknown>)
  if (failed) throw failure
}

function notifySinks(source: Producer): void {
  for (let edge = source.firstSink; edge; edge = edge.nextSink) {
    const consumer = edge.consumer
    if (consumer.markVersion === writeVersion) continue
    consumer.markVersion = writeVersion
    if (consumer.kind === 'computed') {
      if (consumer.status === 'disposed') continue
      consumer.status = 'check'
      notifySinks(consumer)
    } else enqueueEffect(consumer)
  }
}

function createState<T>(initial: T, options?: SignalOptions<T>): StateNode<T> {
  const node: StateNode<T> = {
    kind: 'state',
    id: nextNodeId++,
    value: initial,
    version: 0,
    equals: options?.equals ?? Object.is,
    firstSink: null,
    lastSink: null,
    sinkCount: 0,
    name: options?.name,
  }
  if (development)
    node.inRequest = Boolean(currentOwner && requestOf(currentOwner))
  return node
}

function writeState<T>(node: StateNode<T>, value: T): void {
  rejectComputedSideEffect('signal.set')
  if (node.equals !== false && node.equals(node.value, value)) return
  if (
    node.version === Number.MAX_SAFE_INTEGER ||
    writeVersion === Number.MAX_SAFE_INTEGER
  )
    throw new Error('Signal version limit reached')
  if (development && devtools?.sink)
    devtools.sink.writing?.(node as StateNode<unknown>)
  node.value = value
  node.version++
  writeVersion++
  if (development && activeRequests && !node.inRequest && !node.warnedRequest) {
    node.warnedRequest = true
    console.warn(
      `Signal ${node.name ?? `signal#${node.id}`} was created outside the request and written during server rendering; module-level state is shared across requests.`,
    )
  }
  if (development && debugState?.currentRunningEffect) {
    debugState.recentWrites.push(
      `effect#${debugState.currentRunningEffect.id} -> ${node.name ?? `signal#${node.id}`}`,
    )
    if (debugState.recentWrites.length > 8) debugState.recentWrites.shift()
  }
  if (development && devtools?.sink)
    devtools.sink.write(node as StateNode<unknown>)
  notifySinks(node as StateNode<unknown>)
  maybeFlush()
}

export function signal<T>(initial: T, options?: SignalOptions<T>): Signal<T> {
  rejectComputedSideEffect('signal')
  const node = createState(initial, options)
  if (development && devtools)
    devtools.state(node as StateNode<unknown>, currentOwner)
  const read = (() => {
    track(node as StateNode<unknown>)
    return node.value
  }) as Signal<T>
  const readonly = (() => {
    track(node as StateNode<unknown>)
    return node.value
  }) as ReadonlySignal<T>
  read.set = (value) => writeState(node, value)
  read.update = (fn) => {
    rejectComputedSideEffect('signal.update')
    writeState(node, fn(node.value))
  }
  read.readonly = () => readonly
  inspectedSignals.set(read, node as StateNode<unknown>)
  return read
}

/**
 * State for a renderer that needs no signal API: the returned function reads
 * the value, tracked, and with `write` set writes `value` first, as `set`
 * does. Unlike `signal`, it may be created during a computed, since a renderer
 * creates it lazily on the first read.
 */
export function internalState<T>(
  initial: T,
): (value?: T, write?: boolean) => T {
  const node = createState(initial)
  return (value, write) => {
    if (write) writeState(node, value as T)
    else track(node as StateNode<unknown>)
    return node.value
  }
}

export function computed<T>(fn: () => T): ReadonlySignal<T> {
  rejectComputedSideEffect('computed')
  const owner = ensureCurrentEffectRunOwner() ?? syntheticOwner('computed')
  const node: ComputedNode<T> = {
    kind: 'computed',
    id: nextNodeId++,
    evaluate: fn,
    cacheKind: 0,
    cachedValue: undefined,
    cachedError: undefined,
    version: 0,
    lastCheckedWriteVersion: -1,
    status: 'clean',
    firstSource: null,
    lastSource: null,
    sourceCount: 0,
    sourceMap: null,
    recycledSource: null,
    trackEpoch: 0,
    firstSink: null,
    lastSink: null,
    sinkCount: 0,
    live: false,
    owner,
    markVersion: -1,
    prevOwned: null,
    nextOwned: null,
  }
  own(owner, node as ComputedNode<unknown>)
  const read = () => readComputed(node)
  inspectedComputeds.set(read, node as ComputedNode<unknown>)
  return read
}

function enqueueEffect(node: EffectNode): void {
  if (node.disposed || node.queued) return
  const queue = node.tier === 'render' ? renderQueue : userQueue
  node.queued = true
  node.prevQueue = queue.tail
  node.nextQueue = null
  if (queue.tail) queue.tail.nextQueue = node
  else queue.head = node
  queue.tail = node
}

function dequeueEffect(queue: {
  head: EffectNode | null
  tail: EffectNode | null
}): EffectNode | null {
  const node = queue.head
  if (!node) return null
  removeQueuedEffect(node)
  return node
}

function removeQueuedEffect(node: EffectNode): void {
  if (!node.queued) return
  const queue = node.tier === 'render' ? renderQueue : userQueue
  if (node.prevQueue) node.prevQueue.nextQueue = node.nextQueue
  else queue.head = node.nextQueue
  if (node.nextQueue) node.nextQueue.prevQueue = node.prevQueue
  else queue.tail = node.prevQueue
  node.prevQueue = null
  node.nextQueue = null
  node.queued = false
}

function runEffect(node: EffectNode): void {
  if (node.disposed || node.owner.disposed) return
  if (ownerIsGated(node.owner, node.tier === 'render' ? 2 : 1)) {
    gatedEffects.add(node)
    return
  }
  if (node.hasRun) {
    const first = node.firstSource
    if (first && !first.nextSource && first.source.kind === 'state') {
      if (first.seenVersion === first.source.version) return
    } else {
      let changed = false
      for (
        let dependency = first;
        dependency;
        dependency = dependency.nextSource
      ) {
        if (dependency.source.kind === 'computed') {
          try {
            ensureFresh(dependency.source)
          } catch {
            // A changed computed error is delivered by the effect's own read.
          }
        }
        if (dependency.seenVersion !== dependency.source.version) changed = true
      }
      if (!changed) return
    }
  }
  if (node.flushVersion !== flushVersion) {
    node.flushVersion = flushVersion
    node.executions = 0
  }
  if (++node.executions > 100) {
    const errors: Array<[unknown, Owner]> = []
    disposeEffect(node, errors)
    finishDisposal(errors)
    routeError(
      new Error(
        development
          ? `Effect cycle exceeded 100 runs at effect#${node.id}; write path: ${debugState?.recentWrites.join(' -> ')}`
          : 'Effect cycle exceeded 100 runs in one flush',
      ),
      node.owner,
    )
    return
  }
  const previousRunOwner = node.runOwner
  const canReuseRunOwner = previousRunOwner && !previousRunOwner.hasResources
  if (previousRunOwner && !canReuseRunOwner) {
    const errors: Array<[unknown, Owner]> = []
    node.runOwner = null
    collectDisposal(previousRunOwner, errors)
    finishDisposal(errors)
  }
  if (canReuseRunOwner) node.runOwner = previousRunOwner
  const previousOwner = currentOwner
  const previousEffectRun = currentEffectRun
  const previousConsumer = currentConsumer
  const previousSuppression = trackingSuppression
  const previousRunningEffect = development
    ? (debugState?.currentRunningEffect ?? null)
    : null
  currentOwner = node.runOwner ?? node.owner
  currentEffectRun = node
  currentConsumer = node
  if (development && debugState) debugState.currentRunningEffect = node
  if (development && devtools?.sink) devtools.sink.run(node)
  trackingSuppression = 0
  node.trackEpoch++
  let failed = false
  let failure: unknown
  try {
    node.run()
  } catch (error) {
    failed = true
    failure = error
  } finally {
    currentOwner = previousOwner
    currentEffectRun = previousEffectRun
    currentConsumer = previousConsumer
    if (development && debugState)
      debugState.currentRunningEffect = previousRunningEffect
    trackingSuppression = previousSuppression
  }
  if (development && devtools?.sink) devtools.sink.ran(node)
  if (node.disposed) return
  if (node.sourceCount !== 1 || node.firstSource?.seenEpoch !== node.trackEpoch)
    finishTracking(node, failed)
  node.hasRun = true
  if (failed) routeError(failure, node.runOwner ?? node.owner)
  detachDependencyFreeEffect(node)
}

function runMount(job: MountJob): void {
  if (job.cancelled || job.owner.disposed) return
  if (ownerIsGated(job.owner, 1)) {
    gatedMounts.add(job)
    return
  }
  if (!job.owner.mountReady?.()) return
  job.cancelled = true
  job.owner.mountJobs?.delete(job)
  const previousOwner = currentOwner
  const previousConsumer = currentConsumer
  if (development && devtools?.sink) devtools.sink.mount(job.owner)
  currentOwner = job.owner
  currentConsumer = null
  try {
    job.run()
  } catch (error) {
    routeError(error, job.owner)
  } finally {
    currentOwner = previousOwner
    currentConsumer = previousConsumer
  }
}

function flush(): void {
  if (flushing) return
  flushing = true
  flushVersion++
  if (development && debugState) debugState.recentWrites.length = 0
  if (development && devtools?.sink) devtools.sink.flush(true)
  try {
    while (renderQueue.head || userQueue.head || mountQueue.head) {
      let render: EffectNode | null
      while ((render = dequeueEffect(renderQueue))) runEffect(render)
      const user = dequeueEffect(userQueue)
      if (user) runEffect(user)
      else {
        const mount = dequeueMount()
        if (mount) runMount(mount)
      }
    }
  } finally {
    flushing = false
    if (development && devtools?.sink) devtools.sink.flush(false)
    reportPendingErrors()
  }
}

function maybeFlush(): void {
  if (batchDepth === 0 && setupDepth === 0 && !flushing) flush()
}

const keepEffect = (): void => undefined

function createEffect(
  fn: () => void,
  tier: 'render' | 'user',
  data?: unknown,
  slot = 0,
): () => void {
  rejectComputedSideEffect('effect')
  const owner = ensureCurrentEffectRunOwner() ?? syntheticOwner('effect')
  const node: EffectNode = {
    kind: 'effect',
    id: nextNodeId++,
    run: fn,
    firstSource: null,
    lastSource: null,
    sourceCount: 0,
    sourceMap: null,
    recycledSource: null,
    trackEpoch: 0,
    ordinal: owner.childOrdinal++,
    tier,
    queued: false,
    prevQueue: null,
    nextQueue: null,
    hasRun: false,
    disposed: false,
    owner,
    runOwner: null,
    markVersion: -1,
    flushVersion: -1,
    executions: 0,
    data,
    slot,
    prevOwned: null,
    nextOwned: null,
  }
  own(owner, node)
  if (development && devtools) devtools.effect(node)
  enqueueEffect(node)
  maybeFlush()
  // A binding lives as long as its owner, so the renderer never disposes it
  // alone: no disposer is built for it.
  if (data !== undefined) return keepEffect
  return () => {
    if (node.hasRun && node.sourceCount === 0) return
    const errors: Array<[unknown, Owner]> = []
    disposeEffect(node, errors)
    finishDisposal(errors)
  }
}

export function effect(fn: () => void): () => void {
  return createEffect(fn, 'user')
}

export function batch<T>(fn: () => T): T {
  batchDepth++
  try {
    return fn()
  } finally {
    batchDepth--
    maybeFlush()
  }
}

export function untrack<T>(fn: () => T): T {
  trackingSuppression++
  try {
    return fn()
  } finally {
    trackingSuppression--
  }
}

// Private renderer hooks; the public package entry point does not export them.
export function createInternalOwner(
  kind: OwnerKind,
  mountReady?: () => boolean,
  key?: string,
  ordinal?: number,
  reuse?: boolean,
): Owner {
  const parent = ensureCurrentEffectRunOwner()
  if (!parent || parent.disposed)
    throw new Error('Child owner requires a parent')
  // A list item's owner that is still empty becomes its component's owner,
  // with the id segment that owner would have had (`k5` → `k5-0`).
  if (reuse && !parent.hasResources && !parent.childOrdinal) {
    parent.kind = kind
    parent.mountReady = mountReady ?? null
    parent.key = `${parent.key ?? parent.ordinal}-0`
    return parent
  }
  const owner = createOwner(parent, kind, ordinal)
  owner.mountReady = mountReady ?? null
  if (key !== undefined) owner.key = key
  return owner
}

/** Reserves the next child ordinal of the current owner, for a slot. */
export function claimInternalOrdinal(): number {
  return (currentOwner as Owner).childOrdinal++
}

/**
 * Reads the current root's request record, or with an argument attaches one
 * to the current root (call that directly inside `createRoot`).
 */
export function internalRequest(
  request?: InternalRequest,
): InternalRequest | undefined {
  if (!request) return currentOwner ? requestOf(currentOwner) : undefined
  ;(currentOwner as Owner).request = request
  if (development) activeRequests++
  return request
}

function ownerIsGated(owner: Owner, level: 1 | 2): boolean {
  for (let current: Owner | null = owner; current; current = current.parent)
    if (current.gate >= level) return true
  return false
}

export function setInternalOwnerGate(owner: Owner, gate: 0 | 1 | 2): void {
  if (owner.disposed) return
  owner.gate = gate
  for (const node of gatedEffects) {
    if (node.disposed) gatedEffects.delete(node)
    else if (!ownerIsGated(node.owner, node.tier === 'render' ? 2 : 1)) {
      gatedEffects.delete(node)
      enqueueEffect(node)
    }
  }
  for (const job of gatedMounts) {
    if (job.cancelled) gatedMounts.delete(job)
    else if (!ownerIsGated(job.owner, 1)) {
      gatedMounts.delete(job)
      if (job.owner.mountReady?.()) enqueueMount(job)
    }
  }
  maybeFlush()
}

export function hasInternalGatedRender(owner: Owner): boolean {
  for (const node of gatedEffects) {
    if (node.tier !== 'render') continue
    for (
      let current: Owner | null = node.owner;
      current;
      current = current.parent
    )
      if (current === owner) return true
  }
  return false
}

export function runWithOwner<T>(owner: Owner, fn: () => T): T {
  if (owner.disposed) throw new Error('Owner is disposed')
  const previous = currentOwner
  const previousEffectRun = currentEffectRun
  currentOwner = owner
  currentEffectRun = null
  try {
    return fn()
  } finally {
    currentOwner = previous
    currentEffectRun = previousEffectRun
  }
}

export function inspectInternalOwnerCreations(): number {
  return ownerCreationCount
}

export function disposeInternalOwner(owner: Owner): void {
  disposeOwner(owner)
}

export function setInternalErrorHandler(
  owner: Owner,
  handler: (error: unknown) => void,
): void {
  owner.errorHandler = handler
  owner.hasResources = true
}

/**
 * With `data`, `fn` is shared by many bindings and is called as a method of
 * the effect node (`this.data`, `this.slot`, and `this.ordinal`, the node's
 * creation ordinal under its owner); the returned disposer then does nothing.
 */
export function createRenderEffect(
  fn: () => void,
  data?: unknown,
  slot?: number,
): () => void {
  return createEffect(fn, 'render', data, slot)
}

export function notifyMount(owner: Owner): void {
  if (owner.disposed || !owner.mountReady?.()) return
  for (const job of owner.mountJobs ?? []) enqueueMount(job)
  maybeFlush()
}

export function hasPendingMounts(owner: Owner): boolean {
  return Boolean(owner.mountJobs?.size)
}

export function getInternalProviderOwner(value: unknown): Owner | null {
  if (
    (typeof value !== 'object' || value === null) &&
    typeof value !== 'function'
  )
    return null
  return providerOwners.get(value) ?? null
}

// Private, read-only diagnostic hooks for deterministic graph-lifetime tests.
export function inspectInternalSignal(read: () => unknown): {
  id: number
  version: number
  subscribers: number
  edges: ReadonlySet<unknown>
} {
  const node = inspectedSignals.get(read)
  if (!node) throw new Error('Unknown signal')
  if (!node.debugEdges) {
    node.debugEdges = new Set()
    for (let edge = node.firstSink; edge; edge = edge.nextSink)
      node.debugEdges.add(edge.consumer)
  }
  return {
    id: node.id,
    version: node.version,
    subscribers: node.sinkCount,
    edges: node.debugEdges,
  }
}

export function inspectInternalComputed(read: () => unknown): {
  sources: number
  sourceIds: number[]
  subscribers: number
  live: boolean
  disposed: boolean
} {
  const node = inspectedComputeds.get(read)
  if (!node) throw new Error('Unknown computed')
  const sourceIds: number[] = []
  for (let edge = node.firstSource; edge; edge = edge.nextSource)
    sourceIds.push(edge.source.id)
  return {
    sources: node.sourceCount,
    sourceIds,
    subscribers: node.sinkCount,
    live: node.live,
    disposed: node.status === 'disposed',
  }
}

export function inspectInternalQueues(): {
  render: number
  user: number
  mount: number
} {
  const count = (head: { nextQueue: unknown } | null): number => {
    let size = 0
    let node = head
    while (node) {
      size++
      node = node.nextQueue as { nextQueue: unknown } | null
    }
    return size
  }
  return {
    render: count(renderQueue.head),
    user: count(userQueue.head),
    mount: count(mountQueue.head),
  }
}

/**
 * The development-only read API a devtools agent registers through
 * `__BENOS_DEVTOOLS_HOOK__.core()` (docs/architecture/devtools.md, 1.3). Reads
 * never track, evaluate, or change the graph; `write` and `evaluate` are the
 * panel's explicit actions. Only development builds reference it.
 */
function devtoolsAdapter(): object {
  type KernelNode = Producer | EffectNode
  const sourcesOf = (node: Sources): Producer[] => {
    const list: Producer[] = []
    for (let edge = node.firstSource; edge; edge = edge.nextSource)
      list.push(edge.source)
    return list
  }
  return {
    protocol: 1,
    benos: process.env.BENOS_VERSION ?? 'source',
    nodeOf(value: unknown): KernelNode | undefined {
      if (typeof value !== 'function') return undefined
      const read = value as () => unknown
      return inspectedSignals.get(read) ?? inspectedComputeds.get(read)
    },
    describe(node: KernelNode) {
      if (node.kind === 'state')
        return {
          id: node.id,
          kind: node.kind,
          name: node.name,
          version: node.version,
          subscribers: node.sinkCount,
        }
      if (node.kind === 'computed')
        return {
          id: node.id,
          kind: node.kind,
          version: node.version,
          status: node.status,
          live: node.live,
          // An unobserved computed is current only if nothing was written
          // since its last check; otherwise it shows as possibly stale.
          fresh:
            node.cacheKind !== 0 &&
            node.status !== 'disposed' &&
            (node.live
              ? node.status === 'clean'
              : node.lastCheckedWriteVersion === writeVersion),
          owner: node.owner,
          sources: node.sourceCount,
          subscribers: node.sinkCount,
        }
      return {
        id: node.id,
        kind: node.kind,
        tier: node.tier,
        status: node.disposed
          ? 'disposed'
          : node.queued
            ? 'queued'
            : node.hasRun
              ? 'ran'
              : 'pending',
        owner: node.owner,
        runOwner: node.runOwner,
        sources: node.sourceCount,
        run: node.run,
      }
    },
    value(node: KernelNode) {
      if (node.kind === 'state') return { kind: 'value', value: node.value }
      if (node.kind === 'effect') return { kind: 'none' }
      if (node.cacheKind === 1)
        return { kind: 'value', value: node.cachedValue }
      if (node.cacheKind === 2)
        return { kind: 'error', error: node.cachedError }
      return { kind: 'uninitialized' }
    },
    sources: (node: KernelNode): Producer[] =>
      node.kind === 'state' ? [] : sourcesOf(node),
    sinks(node: KernelNode): Consumer[] {
      const list: Consumer[] = []
      if (node.kind === 'effect') return list
      for (let edge = node.firstSink; edge; edge = edge.nextSink)
        list.push(edge.consumer)
      return list
    },
    changedSources(node: KernelNode): Producer[] {
      const list: Producer[] = []
      if (node.kind === 'state') return list
      for (let edge = node.firstSource; edge; edge = edge.nextSource)
        if (edge.seenVersion !== edge.source.version) list.push(edge.source)
      return list
    },
    owner(owner: Owner) {
      return {
        kind: owner.kind,
        parent: owner.parent,
        disposed: owner.disposed,
        key: owner.key,
        ordinal: owner.ordinal,
        boundary: owner.errorHandler !== null,
        pendingMounts: owner.mountJobs?.size ?? 0,
        request: owner.request?.id,
      }
    },
    children(owner: Owner): Owner[] {
      const list: Owner[] = []
      for (let child = owner.firstChild; child; child = child.nextSibling)
        list.push(child)
      return list
    },
    computations(owner: Owner): Computation[] {
      const list: Computation[] = []
      for (let node = owner.firstOwned; node; node = node.nextOwned)
        list.push(node)
      return list
    },
    contexts: (owner: Owner): Array<[symbol, unknown]> => [
      ...(owner.contexts ?? []),
    ],
    currentOwner: (): Owner | null => currentOwner,
    // The recorder's hot path (DX-15b): no objects or arrays per call.
    key: (node: KernelNode): number => node.id,
    version: (node: KernelNode): number | undefined =>
      node.kind === 'effect' ? undefined : node.version,
    /** 0 state, 1 computed, 2 render effect, 3 user effect; +4 a cached error. */
    flags(node: KernelNode): number {
      if (node.kind === 'state') return 0
      if (node.kind === 'computed') return node.cacheKind === 2 ? 5 : 1
      return node.tier === 'render' ? 2 : 3
    },
    /** Pushes each source, its version, and whether it changed since the last run. */
    sourceVersions(node: KernelNode, out: unknown[]): void {
      if (node.kind === 'state') return
      for (let edge = node.firstSource; edge; edge = edge.nextSource)
        out.push(
          edge.source,
          edge.source.version,
          edge.seenVersion !== edge.source.version,
        )
    },
    /** A computation's owner, without describing it. */
    ownerOf: (node: KernelNode): Owner | undefined =>
      node.kind === 'state' ? undefined : node.owner,
    /** How many times an effect has run in the current flush. */
    executions: (node: KernelNode): number =>
      node.kind === 'effect' && node.flushVersion === flushVersion
        ? node.executions
        : 0,
    /** Time travel writes several signals and renders once. */
    batch: (fn: () => void): void => batch(fn),
    write(node: KernelNode, value: unknown): void {
      if (node.kind !== 'state') throw new Error('Only signals can be written')
      batch(() => writeState(node, value))
    },
    evaluate(node: KernelNode): unknown {
      if (node.kind !== 'computed')
        throw new Error('Only computeds can be evaluated')
      return untrack(() => readComputed(node))
    },
  }
}

import type {
  BenosDevtoolsHook,
  BindingRecord,
  CoreAdapter,
  CoreSink,
  DomSink,
  KernelNode,
  KernelOwner,
  ModuleNode,
  NodeDescription,
  Runtime,
} from './hook.js'
import { Overlay, rectsOf } from './overlay.js'
import { follow, preview, type PreviewContext } from './preview.js'
import { Recorder } from './recorder.js'
import {
  chain,
  flame,
  profile,
  stateAt,
  travelPoints,
  flushById,
  flushDetails,
  parseStack,
  report,
  summarize,
  userFrame,
  type ChainStep,
  type FlushDetails,
  type Leak,
  type LeakScan,
  type FlushSummary,
  type RecordOptions,
  type RecordedNode,
  type Recording,
  type RecordingReport,
  type StackFrame,
} from './recording.js'
import { resolveFrame } from './source-map.js'
import {
  PROTOCOL,
  type BindingSummary,
  type ElementInspection,
  type Envelope,
  type HighlightTarget,
  type Graph,
  type ModuleNodeView,
  type ModuleSnapshot,
  type NodeDetails,
  type NodeSummary,
  type OwnerDetails,
  type OwnerSummary,
  type Preview,
  type Request,
  type RootSummary,
  type RuntimeInfo,
} from './protocol.js'

/**
 * The in-page agent (docs/architecture/devtools.md, section 3). It reads the
 * live kernel through each runtime's adapter, never through a node's read
 * function, so looking creates no edge, evaluates no computed, and invokes no
 * getter. The only writes are the explicit actions `state.write`,
 * `node.evaluate`, and `value.invoke`.
 */
export interface AgentOptions {
  hook: BenosDevtoolsHook
  send(message: Envelope): void
  /** Runs `fn` once later (default: the next animation frame). */
  schedule?: (fn: () => void) => void
}

/** A batch larger than this is replaced by `overflow`. */
export const BATCH_LIMIT = 512 * 1024
const SWEEP_EVERY = 1024
const FOLDED = new Set(['branch', 'effect-run'])
const CONTROL_NAMES: Record<string, string> = {
  show: 'Show',
  for: 'For',
  switch: 'Switch',
  match: 'Match',
  dynamic: 'Dynamic',
  portal: 'Portal',
  boundary: 'ErrorBoundary',
}

type Params = Record<string, unknown>

const now = (): number =>
  typeof performance === 'undefined' ? Date.now() : performance.now()

/** Runs `fn` when the page is idle (soon after, where there is no idle callback). */
function idle(fn: () => void): void {
  const request = (
    globalThis as {
      requestIdleCallback?: (
        fn: () => void,
        options?: { timeout: number },
      ) => number
    }
  ).requestIdleCallback
  if (typeof request === 'function') request(fn, { timeout: 1000 })
  else setTimeout(fn, 50)
}

function defaultSchedule(fn: () => void): void {
  const hidden =
    typeof document !== 'undefined' && document.visibilityState === 'hidden'
  if (!hidden && typeof requestAnimationFrame === 'function')
    requestAnimationFrame(() => fn())
  else setTimeout(fn, hidden ? 250 : 16)
}

function stringParam(params: Params, name: string): string {
  const value = params[name]
  if (typeof value !== 'string') throw new Error(`Missing ${name}`)
  return value
}

function numberParam(params: Params, name: string): number {
  const value = params[name]
  if (typeof value !== 'number') throw new Error(`Missing ${name}`)
  return value
}

/** Children of one module node sent per snapshot. */
const MODULE_CHILDREN = 500

const HEAT_COLORS = ['rgb(28 110 232)', 'rgb(214 160 0)', 'rgb(220 50 47)']

function nodeText(node: Node): string {
  if (node.nodeType === 1) {
    const element = node as Element
    return `<${element.localName}${element.id ? `#${element.id}` : ''}>`
  }
  if (node.nodeType === 3) return '#text'
  if (node.nodeType === 8) return '<!---->'
  return node.nodeName
}

function functionName(value: unknown): string {
  if (typeof value !== 'function') return ''
  const name = Object.getOwnPropertyDescriptor(value, 'name')?.value
  return typeof name === 'string' ? name : ''
}

export class Agent {
  readonly #hook: BenosDevtoolsHook
  readonly #send: (message: Envelope) => void
  readonly #schedule: (fn: () => void) => void
  readonly #objects = new Map<string, WeakRef<object>>()
  readonly #ids = new WeakMap<object, string>()
  readonly #runtimeOf = new WeakMap<object, Runtime>()
  readonly #errors = new WeakMap<KernelOwner, unknown>()
  readonly #watched = new Map<string, number | undefined>()
  /** Signal → creating owner, built on demand from the hook's owner lists. */
  #creators: WeakMap<KernelNode, KernelOwner> | null = null
  #creatorsStale = true
  #next = 0
  #sweepAt = SWEEP_EVERY
  #scheduled = false
  #stale = false
  #disconnect: (() => void) | null = null
  #overlay: Overlay | null = null
  #stopPicking: (() => void) | null = null
  #ownerless: WeakSet<KernelNode> | null = null
  #recorder: Recorder | null = null
  #recordQueue: FlushSummary[] = []
  #recordDropped = 0
  /** Update times per element in the last second, for highlight colors. */
  #heat = new WeakMap<Node, number[]>()
  /** Roots that existed when recording started, and roots made since. */
  #rootsBefore: WeakSet<KernelOwner> | null = null
  #rootsMade: Array<{ ref: WeakRef<KernelOwner>; stack?: StackFrame[] }> = []
  #watchedModules = new Set<string>()
  #changedModules = new Set<string>()

  constructor(options: AgentOptions) {
    this.#hook = options.hook
    this.#send = options.send
    this.#schedule = options.schedule ?? defaultSchedule
  }

  get connected(): boolean {
    return this.#disconnect !== null
  }

  /** Starts receiving activity (the connected level). */
  connect(): void {
    if (this.#disconnect) return
    this.#disconnect = this.#hook.connect({
      core: (runtime) => this.#coreSink(runtime),
      dom: this.#domSink(),
    })
    this.#hook.onModuleChange = this.#moduleChanged
    this.#event('runtimes', this.runtimes())
  }

  readonly #moduleChanged = (name: string): void => {
    if (!this.#watchedModules.has(name)) return
    this.#changedModules.add(name)
    this.#schedule_()
  }

  // module panels (8e) ------------------------------------------------------

  #moduleInstances(name: string): object[] {
    const record = this.#hook.modules.get(name)
    if (!record) return []
    const live: object[] = []
    for (const ref of record.instances) {
      const instance = ref.deref()
      if (instance) live.push(instance)
      else record.instances.delete(ref)
    }
    return live
  }

  moduleList(): Array<{ name: string; instances: number }> {
    return [...this.#hook.modules.keys()].map((name) => ({
      name,
      instances: this.#moduleInstances(name).length,
    }))
  }

  #moduleView(node: ModuleNode, depth: number): ModuleNodeView {
    const view: ModuleNodeView = {
      title: String(node.title),
      fields: (node.fields ?? []).map(([label, value]) =>
        this.#moduleField(String(label), value),
      ),
      children: [],
    }
    if (node.badge !== undefined) view.badge = String(node.badge)
    if (node.key !== undefined) view.key = String(node.key)
    if (node.actions?.length)
      view.actions = node.actions.map((action) => ({
        id: String(action.id),
        label: String(action.label),
      }))
    const children = node.children ?? []
    if (depth < 8) {
      view.children = children
        .slice(0, MODULE_CHILDREN)
        .map((child) => this.#moduleView(child, depth + 1))
      if (children.length > MODULE_CHILDREN)
        view.more = children.length - MODULE_CHILDREN
    } else if (children.length) view.more = children.length
    return view
  }

  #moduleField(
    label: string,
    value: unknown,
  ): ModuleNodeView['fields'][number] {
    if (typeof value === 'function')
      for (const runtime of this.#hook.runtimes) {
        const node = runtime.core.nodeOf(value)
        if (!node) continue
        const cached = runtime.core.value(node)
        return {
          label,
          node: this.#nodeId(node, runtime),
          value:
            cached.kind === 'value'
              ? this.#preview(cached.value, runtime)
              : cached.kind === 'error'
                ? { t: 'unreadable', reason: 'error' }
                : { t: 'unreadable', reason: 'not evaluated' },
        }
      }
    return { label, value: this.#preview(value) }
  }

  moduleSnapshot(name: string): ModuleSnapshot {
    const record = this.#hook.modules.get(name)
    const instances = this.#moduleInstances(name)
    return {
      name,
      instances: instances.map((instance) => {
        let node: ModuleNode
        try {
          node = record?.adapter.describe(instance) ?? { title: name }
        } catch (error) {
          node = {
            title: name,
            badge: 'unreadable',
            fields: [['error', error]],
          }
        }
        return { id: this.id(instance, 'm'), node: this.#moduleView(node, 0) }
      }),
    }
  }

  watchModules(names: readonly string[]): { watching: string[] } {
    this.#watchedModules = new Set(names)
    this.#changedModules.clear()
    return { watching: [...this.#watchedModules] }
  }

  /** Explicit action: a module command such as refetching a query. */
  moduleAction(
    name: string,
    instanceId: string,
    key: string,
    action: string,
  ): { done: true } {
    const record = this.#hook.modules.get(name)
    if (!record?.adapter.act) throw new Error(`${name} has no actions`)
    const result = record.adapter.act(this.object(instanceId), key, action)
    // A returned promise (a refetch) settles in the page; its errors are the
    // module's to report.
    if (result instanceof Promise) result.catch(() => undefined)
    return { done: true }
  }

  disconnect(): void {
    if (this.#hook.onModuleChange === this.#moduleChanged)
      this.#hook.onModuleChange = null
    this.#watchedModules.clear()
    this.stopRecording()
    this.#retention = null
    this.#registerPending()
    this.#disconnect?.()
    this.#disconnect = null
    this.#watched.clear()
    this.stopPicking()
    this.#overlay?.dispose()
    this.#overlay = null
  }

  /** Handles one message from the panel. */
  receive(message: Envelope): void {
    if (message.kind !== 'request') return
    const respond = (result: unknown): void =>
      this.#send({
        benos: 'devtools',
        protocol: PROTOCOL,
        kind: 'response',
        id: message.id,
        result,
      })
    const fail = (error: unknown): void =>
      this.#send({
        benos: 'devtools',
        protocol: PROTOCOL,
        kind: 'response',
        id: message.id,
        error: {
          message: error instanceof Error ? error.message : String(error),
        },
      })
    try {
      const result = this.handle(message)
      // Only `source.resolve` answers later (it reads a source map).
      if (result instanceof Promise) result.then(respond, fail)
      else respond(result)
    } catch (error) {
      fail(error)
    }
  }

  handle(request: Pick<Request, 'method' | 'params'>): unknown {
    const params = (request.params ?? {}) as Params
    switch (request.method) {
      case 'hello':
        return {
          protocol: PROTOCOL,
          runtimes: this.runtimes(),
          // Elements created before `since` have no binding records; the
          // panel offers a reload with bindings recorded from load.
          bindings: { ...this.#hook.bindings },
        }
      case 'tree.roots':
        return this.roots()
      case 'tree.children':
        return this.children(
          stringParam(params, 'owner'),
          typeof params.offset === 'number' ? params.offset : 0,
          typeof params.limit === 'number' ? params.limit : 200,
          params.fold !== false,
        )
      case 'owner.details':
        return this.ownerDetails(stringParam(params, 'owner'))
      case 'node.details':
        return this.nodeDetails(stringParam(params, 'node'))
      case 'node.graph':
        return this.graph(
          stringParam(params, 'node'),
          typeof params.depth === 'number' ? params.depth : 2,
        )
      case 'element.inspect':
        return this.inspectElement()
      case 'pick.start':
        return this.startPicking()
      case 'pick.stop':
        return this.stopPicking()
      case 'highlight':
        return this.highlight(params as HighlightTarget)
      case 'value.expand':
        return this.expand(
          stringParam(params, 'handle'),
          Array.isArray(params.path) ? params.path.map(String) : [],
        )
      case 'watch':
        return this.watch(
          Array.isArray(params.nodes) ? params.nodes.map(String) : [],
        )
      case 'state.write':
        return this.writeState(stringParam(params, 'node'), params.value)
      case 'node.evaluate':
        return this.evaluate(stringParam(params, 'node'))
      case 'value.invoke':
        return this.invoke(
          stringParam(params, 'handle'),
          Array.isArray(params.path) ? params.path.map(String) : [],
        )
      case 'record.start':
        return this.startRecording(params as Partial<RecordOptions>)
      case 'record.stop':
        return this.stopRecording()
      case 'record.clear':
        return this.clearRecording()
      case 'record.status':
        return this.recordStatus()
      case 'record.flushes':
        return this.recordedFlushes(
          typeof params.offset === 'number' ? params.offset : 0,
          typeof params.limit === 'number' ? params.limit : 500,
        )
      case 'record.flush':
        return this.recordedFlush(numberParam(params, 'flush'))
      case 'record.chain':
        return this.recordedChain(
          numberParam(params, 'flush'),
          numberParam(params, 'seq'),
        )
      case 'record.report':
        return this.recordReport()
      case 'record.export':
        return this.#recorder?.materialize() ?? null
      case 'record.flame':
        return flame(this.#requireRecording(), numberParam(params, 'flush'))
      case 'record.profile':
        return profile(this.#requireRecording(), stringParam(params, 'node'))
      case 'travel.points':
        return travelPoints(this.#requireRecording())
      case 'travel.state':
        return stateAt(this.#requireRecording(), numberParam(params, 'seq'))
      case 'travel.status':
        return this.travelStatus()
      case 'travel.apply':
        return this.travel(numberParam(params, 'seq'))
      case 'travel.present':
        return this.backToPresent()
      case 'leaks.scan':
        return this.scanLeaks()
      case 'leaks.track':
        return this.trackRetention(params.on === true)
      case 'module.list':
        return this.moduleList()
      case 'module.snapshot':
        return this.moduleSnapshot(stringParam(params, 'name'))
      case 'module.watch':
        return this.watchModules(
          Array.isArray(params.names) ? params.names.map(String) : [],
        )
      case 'module.action':
        return this.moduleAction(
          stringParam(params, 'name'),
          stringParam(params, 'instance'),
          stringParam(params, 'key'),
          stringParam(params, 'action'),
        )
      case 'source.resolve':
        return resolveFrame(params as unknown as StackFrame)
      default:
        throw new Error(`Unknown method ${request.method}`)
    }
  }

  // ids ------------------------------------------------------------------

  id(object: object, prefix: string): string {
    let id = this.#ids.get(object)
    if (id) return id
    // Kernel nodes are named by their kernel ids, never by the counter.
    if (prefix === 'n') return this.#nodeId(object, this.#runtime(object))
    id = `${prefix}${++this.#next}`
    this.#ids.set(object, id)
    this.#objects.set(id, new WeakRef(object))
    // Sweep collected entries when the table has doubled since the last
    // sweep, so handing out ids stays linear in a long recording.
    if (this.#objects.size >= this.#sweepAt) this.#sweep()
    return id
  }

  object(id: string): object {
    let object = this.#objects.get(id)?.deref()
    if (!object && this.#unregistered.length) {
      this.#registerPending()
      object = this.#objects.get(id)?.deref()
    }
    if (!object) throw new Error(`gone: ${id}`)
    return object
  }

  #runtime(object: object): Runtime {
    const runtime = this.#runtimeOf.get(object) ?? this.#hook.runtimes[0]
    if (!runtime) throw new Error('No Benos runtime on this page')
    return runtime
  }

  #adapter(object: object): CoreAdapter {
    return this.#runtime(object).core
  }

  #ownerId(owner: KernelOwner, runtime: Runtime): string {
    this.#runtimeOf.set(owner, runtime)
    return this.id(owner, 'o')
  }

  /**
   * A node's id comes from its kernel id (`n12`, or `n2.12` in a second
   * runtime), so the recorder can name a node without a table entry. The
   * entry that finds the node again by id is added now here, and after the
   * flush for nodes the recorder names (`#nodeKey`).
   */
  #nodeId(node: KernelNode, runtime: Runtime): string {
    const id = this.#nodeKey(node, runtime)
    if (!this.#objects.has(id)) this.#register(id, node, runtime)
    return id
  }

  #nodeKey(node: KernelNode, runtime: Runtime): string {
    const core = runtime.core
    const key = core.key ? core.key(node) : core.describe(node).id
    return runtime.id === 1 ? `n${key}` : `n${runtime.id}.${key}`
  }

  #register(id: string, object: object, runtime: Runtime): void {
    this.#runtimeOf.set(object, runtime)
    this.#ids.set(object, id)
    this.#objects.set(id, new WeakRef(object))
    if (this.#objects.size >= this.#sweepAt) this.#sweep()
  }

  #sweep(): void {
    for (const [key, ref] of this.#objects)
      if (!ref.deref()) this.#objects.delete(key)
    this.#sweepAt = Math.max(SWEEP_EVERY, this.#objects.size * 2)
  }

  /**
   * Nodes the recorder named during a flush, waiting for their table entry:
   * id, node, runtime. Held strongly only until the next idle callback (or
   * the next request), so a flush pays a push instead of a `WeakRef`.
   */
  #unregistered: unknown[] = []
  #registerScheduled = false

  /** The recorder's id for a node: no table entry until after the flush. */
  #recordKey(node: KernelNode, runtime: Runtime): string {
    const id = this.#nodeKey(node, runtime)
    if (!this.#ids.has(node)) {
      this.#unregistered.push(id, node, runtime)
      if (this.#unregistered.length > 300_000) this.#registerPending()
      else if (!this.#registerScheduled) {
        this.#registerScheduled = true
        idle(() => {
          this.#registerScheduled = false
          this.#registerPending()
        })
      }
    }
    return id
  }

  #registerPending(): void {
    const pending = this.#unregistered
    if (pending.length === 0) return
    this.#rememberComponents()
    this.#unregistered = []
    this.#componentsKnown = 0
    for (let index = 0; index < pending.length; index += 3) {
      const id = pending[index] as string
      if (!this.#objects.has(id))
        this.#register(
          id,
          pending[index + 1] as KernelNode,
          pending[index + 2] as Runtime,
        )
    }
  }

  /** How much of `#unregistered` has had its components looked up. */
  #componentsKnown = 0

  /**
   * Looks up the component of every waiting node while owner chains are
   * intact: in the idle callback, or before the first disposal after the
   * flush (a navigation that disposes the rows just recorded).
   */
  #rememberComponents(): void {
    const pending = this.#unregistered
    // Owners shared by many nodes (a row's bindings) are walked once.
    const components = new Map<KernelOwner, RecordedNode['component'] | null>()
    for (
      let index = this.#componentsKnown;
      index < pending.length;
      index += 3
    ) {
      const node = pending[index + 1] as KernelNode
      if (this.#componentOf.has(node)) continue
      const runtime = pending[index + 2] as Runtime
      const core = runtime.core
      const owner = core.ownerOf
        ? core.ownerOf(node)
        : core.describe(node).owner
      if (owner)
        this.#componentOf.set(
          node,
          this.#ownerComponent(owner, runtime, components),
        )
    }
    this.#componentsKnown = pending.length
  }

  #previewContext(runtime: Runtime | undefined): PreviewContext {
    return {
      handle: (value) => this.id(value, 'v'),
      nodeId: (value) => {
        for (const candidate of runtime
          ? [runtime, ...this.#hook.runtimes]
          : this.#hook.runtimes) {
          const node = candidate.core.nodeOf(value)
          if (node) return this.#nodeId(node, candidate)
        }
        return undefined
      },
    }
  }

  #preview(value: unknown, runtime?: Runtime, depth = 1): Preview {
    return preview(value, this.#previewContext(runtime), depth)
  }

  // runtimes and the owner tree -----------------------------------------

  runtimes(): RuntimeInfo[] {
    return this.#hook.runtimes.map((runtime) => ({
      id: runtime.id,
      benos: runtime.core.benos,
      protocol: runtime.core.protocol,
      dom: true,
    }))
  }

  /** Live roots of every runtime, render roots first. */
  roots(): RootSummary[] {
    const result: RootSummary[] = []
    for (const runtime of this.#hook.runtimes) {
      for (const ref of runtime.roots) {
        const owner = ref.deref()
        if (!owner || runtime.core.owner(owner).disposed) {
          runtime.roots.delete(ref)
          continue
        }
        const summary = this.#ownerSummary(owner, runtime)
        const top = runtime.core.children(owner)[0]
        const host = top ? this.#hook.records.hosts.get(top) : undefined
        const kind = this.#hook.records.rootKind.get(owner) ?? 'root'
        result.push({
          ...summary,
          runtime: runtime.id,
          rootKind: host ? 'render' : kind,
          ...(host
            ? { name: 'render', host: this.#elementSummary(host.host) }
            : {}),
        })
      }
    }
    const order = { render: 0, root: 1, synthetic: 2 }
    return result.sort((a, b) => order[a.rootKind] - order[b.rootKind])
  }

  #ownerName(
    owner: KernelOwner,
    runtime: Runtime,
  ): { name: string; control?: string; loc?: string } {
    const component = this.#hook.records.components.get(owner)
    if (component) {
      const fn = (component.descriptor as { component?: unknown }).component
      const loc = this.#hook.records.locs.get(component.descriptor)
      const base = component.control
        ? component.control === 'internal'
          ? { name: functionName(fn) || 'Control', control: functionName(fn) }
          : {
              name: CONTROL_NAMES[component.control] ?? component.control,
              control: component.control,
            }
        : { name: functionName(fn) || 'Anonymous' }
      return loc ? { ...base, loc } : base
    }
    if (this.#hook.records.hosts.has(owner)) return { name: 'render' }
    return { name: runtime.core.owner(owner).kind }
  }

  #ownerSummary(owner: KernelOwner, runtime: Runtime): OwnerSummary {
    const description = runtime.core.owner(owner)
    const summary: OwnerSummary = {
      id: this.#ownerId(owner, runtime),
      kind: description.kind,
      ...this.#ownerName(owner, runtime),
      disposed: description.disposed,
      children: this.#childOwners(owner, runtime, true).length,
    }
    if (description.key !== undefined) summary.key = description.key
    return summary
  }

  #childOwners(
    owner: KernelOwner,
    runtime: Runtime,
    fold: boolean,
  ): KernelOwner[] {
    const result: KernelOwner[] = []
    const visit = (parent: KernelOwner): void => {
      for (const child of runtime.core.children(parent)) {
        if (fold && this.#folds(child, runtime)) visit(child)
        else result.push(child)
      }
    }
    visit(owner)
    return result
  }

  children(
    ownerId: string,
    offset: number,
    limit: number,
    fold: boolean,
  ): { total: number; children: OwnerSummary[] } {
    const owner = this.object(ownerId)
    const runtime = this.#runtime(owner)
    const all = this.#childOwners(owner, runtime, fold)
    return {
      total: all.length,
      children: all
        .slice(offset, offset + limit)
        .map((child) => this.#ownerSummary(child, runtime)),
    }
  }

  /** The whole tree below the roots, for tests and small apps. */
  snapshot(fold = true): unknown[] {
    const tree = (owner: KernelOwner, runtime: Runtime): unknown => ({
      ...this.#ownerSummary(owner, runtime),
      computations: runtime.core
        .computations(owner)
        .map((node) => this.#nodeSummary(node, runtime, false)),
      owners: this.#childOwners(owner, runtime, fold).map((child) =>
        tree(child, runtime),
      ),
    })
    return this.roots().map((root) => {
      const owner = this.object(root.id)
      return tree(owner, this.#runtime(owner))
    })
  }

  // details ---------------------------------------------------------------

  #nodeName(
    node: KernelNode,
    description: NodeDescription,
    runtime: Runtime,
  ): { name: string; loc?: string } {
    const label = this.#hook.records.labels.get(node)
    if (description.name)
      return label
        ? { name: description.name, loc: label.loc }
        : { name: description.name }
    if (label) return { name: label.name, loc: label.loc }
    const binding = this.#hook.records.bindingOf.get(node)
    if (binding) {
      const loc = this.#bindingLoc(binding)
      const element =
        binding.element.nodeType === 1
          ? binding.element
          : (binding.element.parentNode ?? binding.element)
      const name = `${nodeText(element)} ${binding.kind === 'attribute' ? (binding.name ?? 'attribute') : binding.kind}`
      return loc ? { name, loc } : { name }
    }
    if (description.kind === 'effect') {
      const owner = description.owner
      const component = owner && this.#hook.records.components.get(owner)
      if (owner && component?.control)
        return {
          name: `${this.#ownerName(owner, runtime).name} ${description.tier} effect`,
        }
      const fn = functionName(description.run)
      return { name: fn ? `effect ${fn}` : `effect#${description.id}` }
    }
    return {
      name: `${description.kind === 'state' ? 'signal' : 'computed'}#${description.id}`,
    }
  }

  #nodeSummary(
    node: KernelNode,
    runtime: Runtime,
    withValue = true,
  ): NodeSummary {
    const description = runtime.core.describe(node)
    const summary: NodeSummary = {
      id: this.#nodeId(node, runtime),
      kernelId: description.id,
      kind: description.kind,
      ...this.#nodeName(node, description, runtime),
    }
    if (description.tier) summary.tier = description.tier
    if (description.version !== undefined) summary.version = description.version
    if (description.status !== undefined) summary.status = description.status
    if (description.live !== undefined) summary.live = description.live
    if (description.fresh !== undefined) summary.fresh = description.fresh
    if (description.kind === 'state' && withValue && this.#isUserSignal(node))
      summary.editable = true
    if (withValue && description.kind !== 'effect') {
      const value = runtime.core.value(node)
      if (value.kind === 'value')
        summary.value = this.#preview(value.value, runtime)
      else if (value.kind === 'error')
        summary.value = {
          t: 'unreadable',
          reason: 'error',
        }
      else summary.value = { t: 'unreadable', reason: 'uninitialized' }
    }
    return summary
  }

  #bindingLoc(binding: BindingRecord): string | undefined {
    const source = binding.source
    if (typeof source === 'string') return source
    if (typeof source !== 'object' || source === null) return undefined
    const direct = this.#hook.records.locs.get(source)
    if (direct) return direct
    // A template plan: the instruction for this slot carries `loc`.
    const nodes = (source as { nodes?: unknown }).nodes
    if (!Array.isArray(nodes) || binding.slot === undefined) return undefined
    const stack: unknown[] = [...nodes]
    while (stack.length) {
      const instruction = stack.pop() as {
        slot?: number
        loc?: string
        children?: unknown[]
      }
      if (typeof instruction !== 'object' || instruction === null) continue
      if (instruction.slot === binding.slot && instruction.loc)
        return instruction.loc
      if (Array.isArray(instruction.children))
        stack.push(...instruction.children)
    }
    return undefined
  }

  #elementSummary(node: Node): string {
    return nodeText(node)
  }

  #bindingSummary(binding: BindingRecord, runtime: Runtime): BindingSummary {
    const target =
      binding.element.nodeType === 1
        ? binding.element
        : (binding.element.parentNode ?? binding.element)
    const summary: BindingSummary = {
      kind: binding.kind,
      target: this.#elementSummary(target),
      reads: binding.effect
        ? runtime.core
            .sources(binding.effect)
            .map((source) => this.#nodeId(source, runtime))
        : [],
    }
    if (binding.effect) summary.node = this.#nodeId(binding.effect, runtime)
    summary.element = this.id(target, 'e')
    if (binding.name !== undefined) summary.name = binding.name
    const loc = this.#bindingLoc(binding)
    if (loc) summary.loc = loc
    return summary
  }

  /**
   * Whether `owner` folds into its parent in the tree: branches and effect
   * runs that are not components, and a render's top owner, which its root
   * already stands for (`render → <div#app>`).
   */
  #folds(owner: KernelOwner, runtime: Runtime): boolean {
    const records = this.#hook.records
    if (records.hosts.has(owner)) return true
    return (
      FOLDED.has(runtime.core.owner(owner).kind) &&
      !records.components.has(owner)
    )
  }

  /** The DOM range of the first member of a scope that has one. */
  #rangeOf(scope: Set<KernelOwner>): { readonly nodes: Node[] } | undefined {
    const records = this.#hook.records
    for (const member of scope) {
      const range =
        records.components.get(member)?.range ??
        records.hosts.get(member)?.range
      if (range) return range
    }
    return undefined
  }

  /**
   * The owner and the internal owners folded into it in the tree (branches and
   * effect runs that are not components), whose work shows as the owner's.
   */
  #scope(owner: KernelOwner, runtime: Runtime): Set<KernelOwner> {
    const scope = new Set<KernelOwner>([owner])
    const visit = (parent: KernelOwner): void => {
      for (const child of runtime.core.children(parent))
        if (this.#folds(child, runtime)) {
          scope.add(child)
          visit(child)
        }
    }
    visit(owner)
    return scope
  }

  /**
   * The bindings in `owner`'s DOM range that belong to its scope, in document
   * order. Read from the binding records rather than the owner's computations,
   * so a binding whose effect settled (read nothing, so the kernel dropped it)
   * is still listed, with no reads.
   */
  #rangeBindings(
    owner: KernelOwner,
    scope: Set<KernelOwner>,
    runtime: Runtime,
  ): BindingRecord[] {
    const range = this.#rangeOf(scope)
    if (!range) return []
    const found: BindingRecord[] = []
    const visit = (node: Node): void => {
      for (const binding of this.#hook.records.bindingsAt.get(node) ?? []) {
        const bindingOwner =
          binding.owner ??
          (binding.effect
            ? (runtime.core.describe(binding.effect).owner ?? null)
            : null)
        if (bindingOwner && scope.has(bindingOwner)) found.push(binding)
      }
      for (let child = node.firstChild; child; child = child.nextSibling)
        visit(child)
    }
    for (const node of range.nodes) visit(node)
    return found
  }

  ownerDetails(ownerId: string): OwnerDetails {
    const owner = this.object(ownerId)
    const runtime = this.#runtime(owner)
    const description = runtime.core.owner(owner)
    const records = this.#hook.records
    const component = records.components.get(owner)
    const scope = this.#scope(owner, runtime)
    const computations = [...scope].flatMap((member) =>
      runtime.core.computations(member),
    )
    const details: OwnerDetails = {
      ...this.#ownerSummary(owner, runtime),
      boundary: description.boundary,
      pendingMounts: description.pendingMounts,
      signals: [...scope]
        .flatMap((member) => records.states.get(member) ?? [])
        .map((node) => this.#nodeSummary(node, runtime)),
      computations: computations.map((node) =>
        this.#nodeSummary(node, runtime),
      ),
      bindings: this.#rangeBindings(owner, scope, runtime).map((binding) =>
        this.#bindingSummary(binding, runtime),
      ),
      contexts: runtime.core
        .contexts(owner)
        .map(([key, value]) => [
          key.description ?? 'context',
          this.#preview(value, runtime),
        ]),
    }
    if (description.parent)
      details.parent = this.#ownerId(description.parent, runtime)
    if (component) {
      const descriptor = component.descriptor as {
        component?: unknown
        props?: unknown
      }
      if (typeof descriptor.component === 'function')
        details.definition = this.id(descriptor.component, 'v')
      if (
        !component.control &&
        typeof descriptor.props === 'object' &&
        descriptor.props !== null
      ) {
        const props = descriptor.props
        details.propsHandle = this.id(props, 'v')
        details.props = Reflect.ownKeys(props)
          .filter((key) => key !== 'children')
          .map((key) => {
            const name = typeof key === 'symbol' ? key.toString() : key
            const property = Object.getOwnPropertyDescriptor(props, key)
            return [
              name,
              property?.get || property?.set
                ? { t: 'getter', name }
                : this.#preview(property?.value, runtime),
            ] as [string, Preview]
          })
      }
    }
    const host = records.hosts.get(owner)
    if (host) details.host = this.#elementSummary(host.host)
    return details
  }

  nodeDetails(nodeId: string): NodeDetails {
    const node = this.object(nodeId)
    const runtime = this.#runtime(node)
    const description = runtime.core.describe(node)
    const details: NodeDetails = {
      ...this.#nodeSummary(node, runtime),
      sources: runtime.core
        .sources(node)
        .map((source) => this.#nodeId(source, runtime)),
      subscribers: runtime.core
        .sinks(node)
        .map((sink) => this.#nodeId(sink, runtime)),
    }
    if (description.owner)
      details.owner = this.#ownerId(description.owner, runtime)
    const createdIn = this.#creatorOf(node)
    if (createdIn) details.createdIn = this.#ownerId(createdIn, runtime)
    const binding = this.#hook.records.bindingOf.get(node)
    if (binding) details.binding = this.#bindingSummary(binding, runtime)
    const value = runtime.core.value(node)
    if (value.kind === 'error')
      details.error = this.#preview(value.error, runtime)
    return details
  }

  graph(nodeId: string, depth: number): Graph {
    const start = this.object(nodeId)
    const runtime = this.#runtime(start)
    const nodes = new Map<string, NodeSummary>()
    const edges = new Set<string>()
    const walk = (node: KernelNode, level: number, up: boolean): void => {
      const id = this.#nodeId(node, runtime)
      if (!nodes.has(id)) nodes.set(id, this.#nodeSummary(node, runtime))
      if (level >= depth) return
      const next = up ? runtime.core.sources(node) : runtime.core.sinks(node)
      for (const other of next) {
        const otherId = this.#nodeId(other, runtime)
        edges.add(up ? `${otherId}>${id}` : `${id}>${otherId}`)
        walk(other, level + 1, up)
      }
    }
    walk(start, 0, true)
    walk(start, 0, false)
    return {
      root: nodeId,
      nodes: [...nodes.values()],
      edges: [...edges].map(
        (edge) => edge.split('>') as [source: string, consumer: string],
      ),
    }
  }

  /** The nearest owner with a binding at `node` or an ancestor. */
  ownerOfNode(node: Node): { owner: KernelOwner; runtime: Runtime } | null {
    const records = this.#hook.records
    for (
      let current: Node | null = node;
      current;
      current = current.parentNode
    ) {
      const candidates = [current]
      for (let child = current.firstChild; child; child = child.nextSibling)
        if (child.nodeType !== 1) candidates.push(child)
      for (const candidate of candidates)
        for (const binding of records.bindingsAt.get(candidate) ?? []) {
          const owner =
            binding.owner ??
            (binding.effect
              ? (this.#adapter(binding.effect).describe(binding.effect).owner ??
                null)
              : null)
          if (owner) return { owner, runtime: this.#runtime(owner) }
        }
    }
    return null
  }

  /** The component (or render root) that `owner` belongs to. */
  componentOf(owner: KernelOwner, runtime: Runtime): KernelOwner | null {
    for (
      let current: KernelOwner | null = owner;
      current;
      current = runtime.core.owner(current).parent
    )
      if (
        this.#hook.records.components.has(current) ||
        this.#hook.records.hosts.has(current)
      )
        return current
    return null
  }

  /** The element selected in the browser's Elements panel (`hook.mark`). */
  inspectElement(): ElementInspection | null {
    const marked = this.#hook.records.marked?.deref()
    if (typeof Node === 'undefined' || !(marked instanceof Node)) return null
    return this.inspect(marked)
  }

  /** An element's component and the bindings recorded on it. */
  inspect(node: Node): ElementInspection {
    const records = this.#hook.records
    const bindings: BindingSummary[] = []
    const candidates: Node[] = [node]
    for (let child = node.firstChild; child; child = child.nextSibling)
      if (child.nodeType !== 1) candidates.push(child)
    for (const candidate of candidates)
      for (const binding of records.bindingsAt.get(candidate) ?? []) {
        const runtime = this.#runtime(binding.effect ?? binding.owner ?? node)
        bindings.push(this.#bindingSummary(binding, runtime))
      }
    const found = this.ownerOfNode(node) ?? this.#componentByRange(node)
    const component = found
      ? this.componentOf(found.owner, found.runtime)
      : null
    const result: ElementInspection = {
      element: this.#elementSummary(node),
      elementId: this.id(node, 'e'),
      bindings,
    }
    if (component && found)
      result.owner = this.#ownerId(component, found.runtime)
    return result
  }

  /**
   * The deepest component whose DOM range contains `node`, for elements with
   * no binding of their own (or none recorded yet).
   */
  #componentByRange(
    node: Node,
  ): { owner: KernelOwner; runtime: Runtime } | null {
    const records = this.#hook.records
    let best: { owner: KernelOwner; runtime: Runtime; depth: number } | null =
      null
    const visit = (
      owner: KernelOwner,
      runtime: Runtime,
      depth: number,
    ): void => {
      const range =
        records.components.get(owner)?.range ?? records.hosts.get(owner)?.range
      if (range) {
        const inside = range.nodes.some(
          (top) => top === node || top.contains(node),
        )
        if (!inside) return
        if (!best || depth > best.depth) best = { owner, runtime, depth }
      }
      for (const child of runtime.core.children(owner))
        visit(child, runtime, depth + 1)
    }
    for (const runtime of this.#hook.runtimes)
      for (const ref of runtime.roots) {
        const root = ref.deref()
        if (root) visit(root, runtime, 0)
      }
    const found = best as { owner: KernelOwner; runtime: Runtime } | null
    return found ? { owner: found.owner, runtime: found.runtime } : null
  }

  // the page overlay --------------------------------------------------------

  #overlayFor(node: Node | null): Overlay | null {
    const document = node?.ownerDocument ?? globalThis.document
    if (!document) return null
    this.#overlay ??= new Overlay(document)
    return this.#overlay
  }

  #nameOf(node: Node): string {
    const found = this.ownerOfNode(node) ?? this.#componentByRange(node)
    const component = found
      ? this.componentOf(found.owner, found.runtime)
      : null
    const element = this.#elementSummary(node)
    return component && found
      ? `${this.#ownerName(component, found.runtime).name} ${element}`
      : element
  }

  /** Outlines an owner's DOM, an element, or the elements a node feeds. */
  highlight(target: HighlightTarget): { shown: number } {
    const nodes: Node[] = []
    let label: string | undefined
    if (target.owner) {
      const owner = this.object(target.owner)
      const range = this.#rangeOf(this.#scope(owner, this.#runtime(owner)))
      if (range) nodes.push(...range.nodes)
      label = this.#ownerName(owner, this.#runtime(owner)).name
    } else if (target.element) {
      const element = this.object(target.element)
      if (typeof Node !== 'undefined' && element instanceof Node) {
        nodes.push(element)
        label = this.#nameOf(element)
      }
    } else if (target.node) {
      const node = this.object(target.node)
      const runtime = this.#runtime(node)
      const effects =
        runtime.core.describe(node).kind === 'effect'
          ? [node]
          : runtime.core.sinks(node)
      for (const effect of effects) {
        const binding = this.#hook.records.bindingOf.get(effect)
        if (binding)
          nodes.push(
            binding.element.nodeType === 1
              ? binding.element
              : (binding.element.parentNode ?? binding.element),
          )
      }
    }
    const overlay = this.#overlayFor(nodes[0] ?? null)
    if (!overlay) return { shown: 0 }
    const rects = rectsOf(nodes)
    if (rects.length === 0) overlay.clear()
    else overlay.show(rects, label)
    return { shown: rects.length }
  }

  /**
   * Starts the element picker: hovering outlines an element and names its
   * component; a click selects it (sent as `picked`) without reaching the
   * app; Escape cancels. Either way `pick.stopped` follows.
   */
  startPicking(): { picking: true } {
    if (this.#stopPicking) return { picking: true }
    const view = globalThis.window
    if (!view) throw new Error('No page to pick in')
    const overlay = this.#overlayFor(view.document.documentElement)
    const targetOf = (event: Event): Element | null => {
      const target = event.composedPath()[0] ?? event.target
      return typeof Element !== 'undefined' &&
        target instanceof Element &&
        !overlay?.owns(target)
        ? target
        : null
    }
    const swallow = (event: Event): void => {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    const move = (event: Event): void => {
      const element = targetOf(event)
      if (!element || !overlay) return
      overlay.show(rectsOf([element]), this.#nameOf(element))
    }
    const click = (event: Event): void => {
      swallow(event)
      const element = targetOf(event)
      if (element) this.#event('picked', this.inspect(element))
      this.stopPicking()
    }
    const key = (event: Event): void => {
      if ((event as KeyboardEvent).key !== 'Escape') return
      swallow(event)
      this.stopPicking()
    }
    const blocked = ['pointerdown', 'pointerup', 'mousedown', 'mouseup']
    view.addEventListener('pointermove', move, true)
    view.addEventListener('click', click, true)
    view.addEventListener('keydown', key, true)
    for (const type of blocked) view.addEventListener(type, swallow, true)
    this.#stopPicking = () => {
      view.removeEventListener('pointermove', move, true)
      view.removeEventListener('click', click, true)
      view.removeEventListener('keydown', key, true)
      for (const type of blocked) view.removeEventListener(type, swallow, true)
      overlay?.clear()
    }
    return { picking: true }
  }

  stopPicking(): { picking: false } {
    const stop = this.#stopPicking
    if (stop) {
      this.#stopPicking = null
      stop()
      if (this.connected) this.#event('pick.stopped', {})
    }
    return { picking: false }
  }

  // values ----------------------------------------------------------------

  expand(handle: string, path: readonly string[]): Preview {
    const followed = follow(this.object(handle), path)
    if (!followed.found) throw new Error(followed.reason)
    return this.#preview(followed.value)
  }

  /** Explicit action: runs one getter. */
  invoke(handle: string, path: readonly string[]): Preview {
    if (path.length === 0) throw new Error('No getter to invoke')
    const parent = follow(this.object(handle), path.slice(0, -1))
    if (!parent.found) throw new Error(parent.reason)
    const key = path[path.length - 1] as string
    const target = parent.value
    if (
      (typeof target !== 'object' && typeof target !== 'function') ||
      target === null
    )
      throw new Error(`no property ${key}`)
    return this.#preview(Reflect.get(target, key))
  }

  /** Explicit action: writes a signal created by `signal()`. */
  writeState(nodeId: string, value: unknown): NodeSummary {
    const node = this.object(nodeId)
    const runtime = this.#runtime(node)
    if (runtime.core.describe(node).kind !== 'state')
      throw new Error('Only signals can be written')
    if (!this.#isUserSignal(node))
      throw new Error('Renderer-internal state is read-only')
    runtime.core.write(node, value)
    return this.#nodeSummary(node, runtime)
  }

  /** Explicit action: evaluates a computed that may be stale. */
  evaluate(nodeId: string): NodeSummary {
    const node = this.object(nodeId)
    const runtime = this.#runtime(node)
    try {
      runtime.core.evaluate(node)
    } catch {
      // The cached error is shown in the summary.
    }
    return this.#nodeSummary(node, runtime)
  }

  watch(nodeIds: readonly string[]): { watching: number } {
    this.#watched.clear()
    for (const id of nodeIds) {
      try {
        const node = this.object(id)
        this.#watched.set(id, this.#adapter(node).describe(node).version)
      } catch {
        // A collected node is not watched.
      }
    }
    return { watching: this.#watched.size }
  }

  // activity ----------------------------------------------------------------

  #coreSink(runtime: Runtime): CoreSink {
    const noop = (): void => undefined
    return {
      writing: (node) => this.#recorder?.writing(node, runtime),
      write: (node) => {
        this.#recorder?.write(node, runtime)
        this.#tick()
      },
      run: (node) => this.#recorder?.run(node, runtime),
      ran: (node) => this.#recorder?.ran(node, runtime),
      mount: noop,
      flush: (start) => {
        this.#recorder?.flush(start)
        if (!start) this.#tick()
      },
      dispose: (owner) => {
        // A disposed owner is unlinked from its parent: look up the
        // components of nodes waiting for their table entries first.
        if (this.#unregistered.length > this.#componentsKnown)
          this.#rememberComponents()
        if (this.#retention) this.#retained(owner, runtime)
        this.#tick()
      },
      error: (error, owner) => {
        if (owner) {
          this.#errors.set(owner, error)
          this.#runtimeOf.set(owner, runtime)
        }
      },
    }
  }

  #domSink(): DomSink {
    return {
      dispatch: (event, element) => {
        const recorder = this.#recorder
        if (!recorder?.active) return
        const binding = this.#hook.records.bindingsAt
          .get(element)
          ?.find((record) => record.kind === 'event')
        recorder.dispatch(
          event,
          element,
          binding ? this.#bindingLoc(binding) : undefined,
        )
      },
    }
  }

  // the recorder -------------------------------------------------------------

  /** A recorded node's description, the first time the recording sees it. */
  #recordedNode(node: KernelNode, runtime: Runtime, id: string): RecordedNode {
    const description = runtime.core.describe(node)
    const result: RecordedNode = {
      id,
      kind: description.kind,
      ...this.#nodeName(node, description, runtime),
    }
    if (description.tier) result.tier = description.tier
    const component = this.#componentFor(node, description, runtime)
    if (component) result.component = component
    const binding = this.#hook.records.bindingOf.get(node)
    if (binding) {
      const target =
        binding.element.nodeType === 1
          ? binding.element
          : (binding.element.parentNode ?? binding.element)
      result.binding = {
        target: this.#elementSummary(target),
        element: this.id(target, 'e'),
        kind: binding.kind,
      }
      if (binding.name !== undefined) result.binding.name = binding.name
    }
    return result
  }

  /**
   * The user component a computation belongs to, for the profiler's time by
   * component: its owner, up through control flow (`<For>`, `<Show>`) to the
   * first component. Signals never run, so they are not looked up.
   */
  #componentFor(
    node: KernelNode,
    description: NodeDescription,
    runtime: Runtime,
    cache?: Map<KernelOwner, RecordedNode['component'] | null>,
  ): RecordedNode['component'] {
    if (description.kind === 'state') return undefined
    const known = this.#componentOf.get(node)
    if (known !== undefined) return known ?? undefined
    const component = this.#ownerComponent(description.owner, runtime, cache)
    return component ?? undefined
  }

  /**
   * A computation's component, found while its owner chain is intact. A
   * disposed owner is unlinked from its parent, so nodes registered after a
   * flush have theirs looked up then (in the idle callback), before the rows
   * they belong to can be disposed.
   */
  #componentOf = new WeakMap<KernelNode, RecordedNode['component'] | null>()

  #ownerComponent(
    start: KernelOwner | undefined,
    runtime: Runtime,
    cache?: Map<KernelOwner, RecordedNode['component'] | null>,
  ): RecordedNode['component'] | null {
    const records = this.#hook.records
    const visited: KernelOwner[] = []
    let found: RecordedNode['component'] | null = null
    for (let owner: KernelOwner | null | undefined = start; owner;) {
      const cached = cache?.get(owner)
      if (cached !== undefined) {
        found = cached
        break
      }
      visited.push(owner)
      const component = records.components.get(owner)
      if (component && !component.control) {
        const { name, loc } = this.#ownerName(owner, runtime)
        found = { id: this.#ownerId(owner, runtime), name }
        if (loc) found.loc = loc
        break
      }
      owner = runtime.core.owner(owner).parent
    }
    if (cache) for (const owner of visited) cache.set(owner, found)
    return found
  }

  // leaks (DX-15b) -----------------------------------------------------------

  /**
   * Retention tracking: component owners disposed while it is on, until the
   * garbage collector takes them. Held values name the component; the owner
   * itself is only the registry's weak target.
   */
  #retention: {
    since: number
    registry: FinalizationRegistry<number>
    alive: Map<number, { name: string; at: number }>
    disposed: Map<string, number>
    collected: Map<string, number>
    next: number
  } | null = null

  trackRetention(on: boolean): { tracking: boolean } {
    if (!on) this.#retention = null
    else if (!this.#retention && typeof FinalizationRegistry === 'function') {
      const retention = {
        since: now(),
        registry: new FinalizationRegistry<number>((token) => {
          const entry = retention.alive.get(token)
          if (!entry) return
          retention.alive.delete(token)
          retention.collected.set(
            entry.name,
            (retention.collected.get(entry.name) ?? 0) + 1,
          )
        }),
        alive: new Map<number, { name: string; at: number }>(),
        disposed: new Map<string, number>(),
        collected: new Map<string, number>(),
        next: 0,
      }
      this.#retention = retention
    }
    return { tracking: this.#retention !== null }
  }

  #retained(owner: KernelOwner, runtime: Runtime): void {
    const retention = this.#retention
    const component = this.#hook.records.components.get(owner)
    if (!retention || !component || component.control) return
    const name = this.#ownerName(owner, runtime).name
    const token = ++retention.next
    retention.alive.set(token, { name, at: now() })
    retention.disposed.set(name, (retention.disposed.get(name) ?? 0) + 1)
    retention.registry.register(owner, token)
  }

  /**
   * Leaks, any time: roots that outlived the owner that made them (a
   * `createRoot` inside a component, still subscribed after the component
   * was disposed), render roots whose host left the document, roots made
   * during the recording, and, while tracking, disposed components still in
   * memory.
   */
  scanLeaks(): LeakScan {
    const records = this.#hook.records
    const outlived: LeakScan['outlived'] = []
    for (const runtime of this.#hook.runtimes)
      for (const ref of runtime.roots) {
        const root = ref.deref()
        const chain = root && records.rootCreators.get(root)
        if (!root || !chain || runtime.core.owner(root).disposed) continue
        const creator = chain[0]?.deref()
        if (creator && !runtime.core.owner(creator).disposed) continue
        const effects = this.#subscribedEffects(root, runtime)
        if (effects === 0) continue
        let component: KernelOwner | undefined
        for (const link of chain) {
          const candidate = link.deref()
          const record = candidate && records.components.get(candidate)
          if (candidate && record && !record.control) {
            component = candidate
            break
          }
        }
        const entry: LeakScan['outlived'][number] = {
          owner: this.#ownerId(root, runtime),
          effects,
          creator: component
            ? this.#ownerName(component, runtime).name
            : 'an owner that was disposed',
        }
        const first = this.#firstSubscribedEffect(root, runtime)
        if (first) entry.effect = first
        if (component) entry.creatorOwner = this.#ownerId(component, runtime)
        outlived.push(entry)
      }
    const retention = this.#retention
    const components: LeakScan['retention']['components'] = []
    if (retention) {
      const oldest = new Map<string, number>()
      const alive = new Map<string, number>()
      for (const entry of retention.alive.values()) {
        alive.set(entry.name, (alive.get(entry.name) ?? 0) + 1)
        oldest.set(
          entry.name,
          Math.min(oldest.get(entry.name) ?? entry.at, entry.at),
        )
      }
      const time = now()
      for (const [name, disposed] of retention.disposed)
        components.push({
          name,
          disposed,
          collected: retention.collected.get(name) ?? 0,
          alive: alive.get(name) ?? 0,
          oldest: alive.has(name) ? time - (oldest.get(name) ?? time) : 0,
        })
      components.sort((a, b) => b.alive - a.alive || b.disposed - a.disposed)
    }
    const all = this.leaks()
    const shown = new Set(outlived.map((entry) => entry.owner))
    return {
      outlived,
      hosts: all.filter((leak) => leak.kind === 'host'),
      recording: all.filter(
        (leak) => leak.kind === 'root' && !shown.has(leak.owner),
      ),
      retention: {
        tracking: retention !== null,
        since: retention?.since ?? null,
        components,
      },
    }
  }

  #firstSubscribedEffect(
    owner: KernelOwner,
    runtime: Runtime,
  ): string | undefined {
    const visit = (current: KernelOwner): string | undefined => {
      for (const node of runtime.core.computations(current)) {
        const description = runtime.core.describe(node)
        if (
          description.kind === 'effect' &&
          description.status !== 'disposed' &&
          (description.sources ?? 0) > 0
        )
          return this.#nodeName(node, description, runtime).name
      }
      for (const child of runtime.core.children(current)) {
        const found = visit(child)
        if (found) return found
      }
      return undefined
    }
    return visit(owner)
  }

  // time travel (DX-15b) ---------------------------------------------------

  /**
   * While travelling: the present value of every signal travel changed, to
   * write back, and the point the page shows.
   */
  #travel: {
    at: number
    present: Map<KernelNode, { runtime: Runtime; value: unknown }>
  } | null = null

  travelStatus(): { travelling: boolean; at: number | null } {
    return {
      travelling: this.#travel !== null,
      at: this.#travel?.at ?? null,
    }
  }

  /**
   * **Explicit action.** Puts every signal the recording wrote back to its
   * value right after write `seq` (0: before the first), in one batch. The
   * recording stops first, so it does not record the travel. Only signals
   * made by `signal()` are written, as with Edit; derived state follows.
   */
  travel(seq: number): {
    at: number
    written: number
    unknown: number
    gone: number
  } {
    const recorder = this.#recorder
    if (!recorder) throw new Error('Nothing recorded')
    this.stopRecording()
    const recording = recorder.materialize()
    const targets = new Map<
      KernelNode,
      { runtime: Runtime; value: unknown; known: boolean }
    >()
    let gone = 0
    for (const flush of recording.flushes)
      for (const write of flush.writes) {
        const values = recorder.values.get(write.seq)
        const node = values?.node.deref()
        if (!values || !node) {
          if (write.seq > seq) continue
          gone++
          continue
        }
        const target = targets.get(node)
        if (write.seq <= seq)
          targets.set(node, {
            runtime: values.runtime,
            value: values.next,
            known: true,
          })
        else if (!target)
          targets.set(node, {
            runtime: values.runtime,
            value: values.previous,
            known: values.known,
          })
      }
    const travel = (this.#travel ??= { at: seq, present: new Map() })
    travel.at = seq
    const writes: Array<() => void> = []
    let unknown = 0
    for (const [node, target] of targets) {
      if (!target.known) {
        unknown++
        continue
      }
      if (!this.#isUserSignal(node)) continue
      const core = target.runtime.core
      if (!travel.present.has(node)) {
        const current = core.value(node)
        travel.present.set(node, {
          runtime: target.runtime,
          value: current.kind === 'value' ? current.value : undefined,
        })
      }
      writes.push(() => core.write(node, target.value))
    }
    this.#writeAll(writes)
    this.#event('travel.state', this.travelStatus())
    return { at: seq, written: writes.length, unknown, gone }
  }

  /** **Explicit action.** Writes back the values the page had before travel. */
  backToPresent(): { written: number } {
    const travel = this.#travel
    if (!travel) return { written: 0 }
    this.#travel = null
    const writes = [...travel.present].map(
      ([node, entry]) =>
        () =>
          entry.runtime.core.write(node, entry.value),
    )
    this.#writeAll(writes)
    this.#event('travel.state', this.travelStatus())
    return { written: writes.length }
  }

  /** Runs writes as one batch when the runtime can, so the page renders once. */
  #writeAll(writes: ReadonlyArray<() => void>): void {
    const batch = this.#hook.runtimes[0]?.core.batch
    const run = (): void => {
      for (const write of writes) write()
    }
    if (batch && this.#hook.runtimes.length === 1) batch(run)
    else run()
  }

  get recorder(): Recorder | null {
    return this.#recorder
  }

  startRecording(options: Partial<RecordOptions> = {}): {
    recording: true
    started: number
  } {
    if (!this.connected) throw new Error('Not connected')
    this.#recorder?.stop()
    const picked: Partial<RecordOptions> = {}
    if (typeof options.stacks === 'boolean') picked.stacks = options.stacks
    if (typeof options.highlight === 'boolean')
      picked.highlight = options.highlight
    if (typeof options.measure === 'boolean') picked.measure = options.measure
    if (typeof options.limit === 'number' && options.limit > 0)
      picked.limit = Math.floor(options.limit)
    const now: () => number =
      typeof performance === 'undefined'
        ? Date.now
        : performance.now.bind(performance)
    const recorder = new Recorder(
      {
        key: (node, runtime) => this.#recordKey(node, runtime),
        describeNode: (node, runtime, id) => {
          if (!this.#objects.has(id)) this.#register(id, node, runtime)
          return this.#recordedNode(node, runtime, id)
        },
        describe: (id) => {
          let node: object
          try {
            node = this.object(id)
          } catch {
            return undefined
          }
          return this.#recordedNode(node, this.#runtime(node), id)
        },
        writesDom: (node) => this.#hook.records.bindingOf.has(node),
        preview: (value, runtime) => this.#preview(value, runtime, 0),
        elementOf: (node) => {
          const binding = this.#hook.records.bindingOf.get(node)
          if (!binding) return undefined
          return binding.element.nodeType === 1
            ? binding.element
            : (binding.element.parentNode ?? undefined)
        },
        flushed: (summary, updated) => {
          if (this.#recordQueue.length >= 1000) {
            this.#recordQueue.shift()
            this.#recordDropped++
          }
          this.#recordQueue.push(summary)
          if (updated.length) this.#flashUpdates(updated)
          this.#schedule_()
        },
        now,
      },
      picked,
    )
    this.#recorder = recorder
    this.#recordQueue = []
    // Roots alive now are not leaks of this recording; roots made from here
    // on are watched (with the creating stack, when stacks are on).
    const before = new WeakSet<KernelOwner>()
    for (const runtime of this.#hook.runtimes)
      for (const ref of runtime.roots) {
        const owner = ref.deref()
        if (owner) before.add(owner)
      }
    this.#rootsBefore = before
    this.#rootsMade = []
    const stacks = recorder.options.stacks
    this.#hook.observeRoots((owner) => {
      const entry: { ref: WeakRef<KernelOwner>; stack?: StackFrame[] } = {
        ref: new WeakRef(owner),
      }
      if (stacks) entry.stack = parseStack(new Error().stack)
      this.#rootsMade.push(entry)
      if (this.#rootsMade.length % 1024 === 0)
        this.#rootsMade = this.#rootsMade.filter((made) => made.ref.deref())
    })
    this.#event('record.state', this.recordStatus())
    return { recording: true, started: recorder.recording.started }
  }

  stopRecording(): { recording: false; flushes: number } {
    const recorder = this.#recorder
    if (recorder?.active) {
      recorder.stop()
      this.#hook.observeRoots(null)
      if (this.connected) this.#event('record.state', this.recordStatus())
    }
    return {
      recording: false,
      flushes: recorder?.recording.flushes.length ?? 0,
    }
  }

  clearRecording(): { cleared: true } {
    const active = this.#recorder?.active ?? false
    const options = this.#recorder?.options
    this.stopRecording()
    this.#recorder = null
    this.#recordQueue = []
    this.#rootsMade = []
    if (active) this.startRecording(options)
    else if (this.connected) this.#event('record.state', this.recordStatus())
    return { cleared: true }
  }

  recordStatus(): {
    recording: boolean
    flushes: number
    dropped: number
    options: RecordOptions | null
  } {
    const recorder = this.#recorder
    return {
      recording: recorder?.active ?? false,
      flushes: recorder?.recording.flushes.length ?? 0,
      dropped: recorder?.recording.dropped ?? 0,
      options: recorder ? { ...recorder.options } : null,
    }
  }

  recordedFlushes(
    offset: number,
    limit: number,
  ): { total: number; flushes: FlushSummary[] } {
    const recording = this.#recorder?.recording
    if (!recording) return { total: 0, flushes: [] }
    return {
      total: recording.flushes.length,
      flushes: recording.flushes
        .slice(offset, offset + limit)
        .map((flush) => summarize(recording, flush)),
    }
  }

  recordedFlush(id: number): FlushDetails {
    const recording = this.#requireRecording()
    const flush = flushById(recording, id)
    if (!flush) throw new Error(`gone: flush #${id}`)
    return flushDetails(recording, id)
  }

  recordedChain(flush: number, seq: number): ChainStep {
    const recording = this.#requireRecording()
    const result = chain(recording, flush, seq)
    if (!result) throw new Error(`gone: flush #${flush}`)
    return result
  }

  recordReport(): RecordingReport & { leaks: Leak[] } {
    const recording = this.#requireRecording()
    return { ...report(recording), leaks: this.leaks() }
  }

  #requireRecording(): Recording {
    const recording = this.#recorder?.materialize()
    if (!recording) throw new Error('Nothing recorded')
    return recording
  }

  /**
   * Possible leaks: roots made during the recording that are still alive with
   * subscribed effects, and render roots whose host left the document
   * without being disposed.
   */
  leaks(): Leak[] {
    const leaks: Leak[] = []
    const records = this.#hook.records
    for (const made of this.#rootsMade) {
      const owner = made.ref.deref()
      if (!owner || this.#rootsBefore?.has(owner)) continue
      const runtime = this.#runtime(owner)
      if (runtime.core.owner(owner).disposed) continue
      const top = runtime.core.children(owner)[0]
      if (top && records.hosts.has(top)) continue
      const effects = this.#subscribedEffects(owner, runtime)
      if (effects === 0) continue
      const leak: Leak = {
        kind: 'root',
        owner: this.#ownerId(owner, runtime),
        name:
          records.rootKind.get(owner) === 'synthetic'
            ? 'computation root'
            : 'createRoot',
        effects,
      }
      if (made.stack) {
        leak.stack = made.stack
        const frame = userFrame(made.stack)
        if (frame) leak.frame = frame
      }
      leaks.push(leak)
    }
    for (const runtime of this.#hook.runtimes)
      for (const ref of runtime.roots) {
        const owner = ref.deref()
        if (!owner || runtime.core.owner(owner).disposed) continue
        const top = runtime.core.children(owner)[0]
        const host = top ? records.hosts.get(top) : undefined
        if (!host || host.host.isConnected) continue
        leaks.push({
          kind: 'host',
          owner: this.#ownerId(owner, runtime),
          name: `render → ${this.#elementSummary(host.host)}`,
          effects: this.#subscribedEffects(owner, runtime),
        })
      }
    return leaks
  }

  #subscribedEffects(owner: KernelOwner, runtime: Runtime): number {
    let count = 0
    const visit = (current: KernelOwner): void => {
      for (const node of runtime.core.computations(current)) {
        const description = runtime.core.describe(node)
        if (
          description.kind === 'effect' &&
          description.status !== 'disposed' &&
          (description.sources ?? 0) > 0
        )
          count++
      }
      for (const child of runtime.core.children(current)) visit(child)
    }
    visit(owner)
    return count
  }

  #flashUpdates(elements: readonly Node[]): void {
    const overlay = this.#overlayFor(elements[0] ?? null)
    if (!overlay) return
    const now =
      typeof performance === 'undefined' ? Date.now() : performance.now()
    const items: Array<{ rect: DOMRect; color: string }> = []
    const seen = new Set<Node>()
    for (const element of elements) {
      if (seen.has(element)) continue
      seen.add(element)
      const times = (this.#heat.get(element) ?? []).filter(
        (time) => now - time < 1000,
      )
      times.push(now)
      this.#heat.set(element, times)
      const color =
        HEAT_COLORS[times.length >= 5 ? 2 : times.length >= 2 ? 1 : 0] ?? 'blue'
      for (const rect of rectsOf([element])) items.push({ rect, color })
    }
    overlay.flash(items)
  }

  /** The owner that created a signal, if it was created under one. */
  #creatorOf(node: KernelNode): KernelOwner | undefined {
    let creators = this.#creators
    // Rebuilt at most once per flush: activity marks it stale.
    if (!creators || (this.#creatorsStale && !creators.has(node))) {
      this.#creatorsStale = false
      creators = this.#creators = new WeakMap()
      const visit = (owner: KernelOwner, runtime: Runtime): void => {
        for (const state of this.#hook.records.states.get(owner) ?? [])
          creators?.set(state, owner)
        for (const child of runtime.core.children(owner)) visit(child, runtime)
      }
      for (const runtime of this.#hook.runtimes)
        for (const ref of runtime.roots) {
          const root = ref.deref()
          if (root) visit(root, runtime)
        }
      const ownerless = (this.#ownerless = new WeakSet())
      for (const ref of this.#hook.records.ownerlessStates) {
        const state = ref.deref()
        if (state) ownerless.add(state)
      }
    }
    return creators.get(node)
  }

  /** A signal made by `signal()`, not renderer-internal state. */
  #isUserSignal(node: KernelNode): boolean {
    return (
      this.#creatorOf(node) !== undefined || this.#ownerless?.has(node) === true
    )
  }

  #tick(): void {
    this.#stale = true
    this.#creatorsStale = true
    for (const name of this.#watchedModules) this.#changedModules.add(name)
    this.#schedule_()
  }

  #schedule_(): void {
    if (this.#scheduled) return
    this.#scheduled = true
    this.#schedule(() => this.#drain())
  }

  #event(name: string, data: unknown): void {
    this.#send({
      benos: 'devtools',
      protocol: PROTOCOL,
      kind: 'event',
      name,
      data,
    })
  }

  #drain(): void {
    this.#scheduled = false
    if (!this.connected) return
    if (this.#stale) {
      this.#stale = false
      this.#event('tree.stale', {})
    }
    if (this.#changedModules.size) {
      const names = [...this.#changedModules]
      this.#changedModules.clear()
      this.#event('module.changed', { names })
    }
    if (this.#recordQueue.length) {
      const flushes = this.#recordQueue
      this.#recordQueue = []
      const dropped = this.#recordDropped
      this.#recordDropped = 0
      this.#event('record.flush', { flushes, dropped })
    }
    const values: Record<string, NodeSummary> = {}
    for (const [id, version] of this.#watched) {
      let node: object
      try {
        node = this.object(id)
      } catch {
        this.#watched.delete(id)
        continue
      }
      const runtime = this.#runtime(node)
      const next = runtime.core.describe(node).version
      if (next === version) continue
      this.#watched.set(id, next)
      values[id] = this.#nodeSummary(node, runtime)
    }
    if (Object.keys(values).length === 0) return
    if (JSON.stringify(values).length > BATCH_LIMIT) this.#event('overflow', {})
    else this.#event('values', values)
  }

  /** The last error routed from `owner`, if any (shown in owner details). */
  errorOf(owner: KernelOwner): unknown {
    return this.#errors.get(owner)
  }
}

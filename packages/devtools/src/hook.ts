/**
 * The page-global hook that development builds of Benos report to
 * (docs/architecture/devtools.md, section 1). The extension installs it before
 * any page script runs; tests call `installHook()` before importing Benos.
 *
 * The hook records only what a panel opened later needs to find (the
 * installed level): roots, component owners, bindings, signals and the owner
 * that created them, and the compiler's locations and labels. Everything is
 * held weakly, so recording never keeps an object the app released.
 */

/** Kernel objects are opaque to the hook; only the adapters read them. */
export type KernelOwner = object
export type KernelNode = object

export interface NodeDescription {
  id: number
  kind: 'state' | 'computed' | 'effect'
  name?: string | undefined
  version?: number
  status?: string
  live?: boolean
  fresh?: boolean
  tier?: 'render' | 'user'
  owner?: KernelOwner
  runOwner?: KernelOwner | null
  sources?: number
  subscribers?: number
  run?: () => void
}

export type CachedValue =
  | { kind: 'value'; value: unknown }
  | { kind: 'error'; error: unknown }
  | { kind: 'uninitialized' }
  | { kind: 'none' }

export interface OwnerDescription {
  kind: 'root' | 'component' | 'branch' | 'effect-run' | 'boundary'
  parent: KernelOwner | null
  disposed: boolean
  key: string | undefined
  ordinal: number
  boundary: boolean
  pendingMounts: number
  request: string | undefined
}

/** What a development build of `@benosjs/core` registers (protocol 1). */
export interface CoreAdapter {
  readonly protocol: number
  readonly benos: string
  nodeOf(value: unknown): KernelNode | undefined
  describe(node: KernelNode): NodeDescription
  value(node: KernelNode): CachedValue
  sources(node: KernelNode): KernelNode[]
  sinks(node: KernelNode): KernelNode[]
  changedSources(node: KernelNode): KernelNode[]
  owner(owner: KernelOwner): OwnerDescription
  children(owner: KernelOwner): KernelOwner[]
  computations(owner: KernelOwner): KernelNode[]
  contexts(owner: KernelOwner): Array<[symbol, unknown]>
  currentOwner(): KernelOwner | null
  write(node: KernelNode, value: unknown): void
  evaluate(node: KernelNode): unknown
  // Optional, from Benos 0.8.2 (DX-15b). The agent falls back to `describe`
  // and the lists above on runtimes without them.
  /** The kernel id, without allocating. */
  key?(node: KernelNode): number
  version?(node: KernelNode): number | undefined
  /** 0 state, 1 computed, 2 render effect, 3 user effect; +4 a cached error. */
  flags?(node: KernelNode): number
  /** Pushes each source, its version, and whether it changed since the last run. */
  sourceVersions?(node: KernelNode, out: unknown[]): void
  /** How many times an effect has run in the current flush. */
  executions?(node: KernelNode): number
  /** A computation's owner, without describing it. */
  ownerOf?(node: KernelNode): KernelOwner | undefined
  /** Runs `fn` as one batch (time travel's writes render once). */
  batch?(fn: () => void): void
}

export interface DomAdapter {
  readonly protocol: number
  readonly benos: string
}

/** Activity reported while a panel is connected. */
export interface CoreSink {
  /** Just before a write changes a signal's value (from 0.8.2). */
  writing?(node: KernelNode): void
  write(node: KernelNode): void
  run(node: KernelNode): void
  ran(node: KernelNode): void
  mount(owner: KernelOwner): void
  flush(start: boolean): void
  dispose(owner: KernelOwner): void
  error(error: unknown, owner: KernelOwner | null): void
}

export interface DomSink {
  dispatch(event: Event, element: Element): void
}

export interface CoreReporter {
  sink: CoreSink | null
  root(owner: KernelOwner, kind: 'root' | 'synthetic'): void
  state(node: KernelNode, owner: KernelOwner | null): void
  effect(node: KernelNode): void
}

export type BindingKind = 'attribute' | 'text' | 'child' | 'event'

export interface DomRangeLike {
  readonly nodes: Node[]
}

export interface DomReporter {
  sink: DomSink | null
  /**
   * Whether bindings are recorded. The DOM checks it before reporting one, so
   * a page whose panel never opened pays no per-binding cost.
   */
  recording: boolean
  host(owner: KernelOwner, host: Node, range: DomRangeLike): void
  component(
    owner: KernelOwner,
    descriptor: object,
    range: DomRangeLike,
    control: string | undefined,
  ): void
  binding(
    target: Node,
    kind: BindingKind,
    name: string | undefined,
    source: unknown,
    slot?: number,
    handler?: () => unknown,
  ): void
}

export interface BindingRecord {
  readonly target: Node
  /** Where the binding is found: the target, or a child slot's parent. */
  readonly element: Node
  readonly kind: BindingKind
  readonly name: string | undefined
  /** A `loc` string, a template plan (with `slot`), or element props. */
  readonly source: unknown
  readonly slot: number | undefined
  /** Reads an event binding's handler; only called by an explicit action. */
  readonly handler: (() => unknown) | undefined
  /** The render effect that writes the target; none for events. */
  effect: KernelNode | null
  /** The owner current when an event binding was installed. */
  owner: KernelOwner | null
}

export interface ComponentRecord {
  readonly descriptor: object
  readonly range: DomRangeLike
  readonly control: string | undefined
}

export interface HostRecord {
  readonly host: Node
  readonly range: DomRangeLike
}

/**
 * What a module adapter describes (docs/architecture/devtools.md, 6.4): a
 * tree of titled nodes with raw field values. The agent turns values into
 * previews, so a signal accessor shows as a link into the inspector and a
 * getter is never invoked.
 */
export interface ModuleNode {
  title: string
  /** A short status, such as `fetching` or `stale`. */
  badge?: string
  /** Stable within its instance; names the target of an action. */
  key?: string
  fields?: Array<[string, unknown]>
  children?: ModuleNode[]
  /** Explicit actions the panel may offer on this node. */
  actions?: Array<{ id: string; label: string }>
}

/** What a development build of a module package registers (protocol 1). */
export interface ModuleAdapter {
  readonly protocol: number
  readonly name: string
  /** Describes a reported instance. Must not run user code, track, or write. */
  describe(instance: object): ModuleNode
  /** An explicit action from the panel, on the node with `key`. */
  act?(instance: object, key: string, action: string): unknown
}

export interface ModuleReporter {
  /** Reports an instance (a router, a cache, a form, a resource, …). */
  instance(object: object): void
  /** Something the panel shows changed outside a signal write. */
  changed(): void
}

export interface ModuleRecord {
  readonly adapter: ModuleAdapter
  readonly instances: Set<WeakRef<object>>
}

export interface Label {
  readonly name: string
  readonly loc: string
}

export interface Runtime {
  readonly id: number
  readonly core: CoreAdapter
  readonly reporter: CoreReporter
  /** Roots made by `createRoot` (and so by `render`) and ownerless computations. */
  readonly roots: Set<WeakRef<KernelOwner>>
}

export interface Sinks {
  core: (runtime: Runtime) => CoreSink
  dom: DomSink
}

/**
 * When bindings are recorded (docs/architecture/devtools.md, 1.2): `load`
 * records them from page load; `connect` (the default) from the first panel
 * connection on, because recording one per binding from load costs more than
 * the installed level's budget. Everything else is recorded from load.
 */
export type BindingsMode = 'load' | 'connect'

export interface HookOptions {
  bindings?: BindingsMode
  /** Called after a development build of core registers (the extension's detection). */
  onRuntime?: (runtime: Runtime) => void
}

export interface BenosDevtoolsHook {
  readonly hookVersion: 1
  readonly runtimes: readonly Runtime[]
  /** `since` is 0 from page load, the connection time, or null if not yet. */
  readonly bindings: { readonly mode: BindingsMode; since: number | null }
  readonly dom: (adapter: DomAdapter) => DomReporter
  readonly core: (adapter: CoreAdapter) => CoreReporter
  /** Compiler development output: where a descriptor was written. */
  readonly loc: (value: unknown, loc: string) => void
  /** Compiler development output: `const count = signal(0)` names `count`. */
  readonly label: (value: unknown, name: string, loc: string) => void
  /** Stores the element the Elements panel selected (`$0`). */
  readonly mark: (element: unknown) => void
  readonly records: HookRecords
  /**
   * The agent, once the extension has injected one. A DevTools page evaluates
   * `inspect(__BENOS_DEVTOOLS_HOOK__.agent.object(handle))` to reveal a
   * function in the Sources panel.
   */
  agent?: { object(id: string): object }
  /** A module package's development build registers its adapter (8e). */
  readonly module: (adapter: ModuleAdapter) => ModuleReporter
  /** Registered module adapters and their live instances, by name. */
  readonly modules: Map<string, ModuleRecord>
  /** Called when a module reports `changed()` (the agent's module panels). */
  onModuleChange: ((name: string) => void) | null
  /** Sets every reporter's sink, now and for runtimes that register later. */
  connect(sinks: Sinks): () => void
  /**
   * Calls `observer` for every root created from now on (the recorder's leak
   * report), or stops with `null`.
   */
  observeRoots(
    observer: ((owner: KernelOwner, kind: 'root' | 'synthetic') => void) | null,
  ): void
}

export interface HookRecords {
  readonly rootKind: WeakMap<KernelOwner, 'root' | 'synthetic'>
  /**
   * For a root made while another owner was current (a `createRoot` inside a
   * component or effect): that owner and up to three of its ancestors, held
   * weakly. The leak scan names a root that outlived them (DX-15b).
   */
  readonly rootCreators: WeakMap<
    KernelOwner,
    ReadonlyArray<WeakRef<KernelOwner>>
  >
  /** Signals by the owner current at their creation (reverse lookups are the agent's). */
  readonly states: WeakMap<KernelOwner, KernelNode[]>
  /** Signals created with no current owner (module level, event handlers). */
  readonly ownerlessStates: Set<WeakRef<KernelNode>>
  readonly bindingOf: WeakMap<KernelNode, BindingRecord>
  readonly bindingsAt: WeakMap<Node, BindingRecord[]>
  readonly components: WeakMap<KernelOwner, ComponentRecord>
  readonly hosts: WeakMap<KernelOwner, HostRecord>
  readonly locs: WeakMap<object, string>
  readonly labels: WeakMap<object, Label>
  marked: WeakRef<object> | null
}

const HOOK = '__BENOS_DEVTOOLS_HOOK__'

type HookGlobal = typeof globalThis & {
  [HOOK]?: BenosDevtoolsHook
}

/** Ownerless signal records are swept after this many new ones. */
const SWEEP_EVERY = 1024

export function createHook(options: HookOptions = {}): BenosDevtoolsHook {
  const runtimes: Runtime[] = []
  const domReporters: DomReporter[] = []
  const mode = options.bindings ?? 'connect'
  const bindings = { mode, since: mode === 'load' ? 0 : null }
  let sinks: Sinks | null = null
  let pending: BindingRecord | null = null
  const modules = new Map<string, ModuleRecord>()
  let rootObserver:
    ((owner: KernelOwner, kind: 'root' | 'synthetic') => void) | null = null
  let ownerlessAdded = 0
  const records: HookRecords = {
    rootKind: new WeakMap(),
    rootCreators: new WeakMap(),
    states: new WeakMap(),
    ownerlessStates: new Set(),
    bindingOf: new WeakMap(),
    bindingsAt: new WeakMap(),
    components: new WeakMap(),
    hosts: new WeakMap(),
    locs: new WeakMap(),
    labels: new WeakMap(),
    marked: null,
  }

  function sweepOwnerless(): void {
    for (const ref of records.ownerlessStates)
      if (!ref.deref()) records.ownerlessStates.delete(ref)
  }

  const hook: BenosDevtoolsHook = {
    hookVersion: 1,
    runtimes,
    bindings,
    records,
    core(adapter) {
      const roots = new Set<WeakRef<KernelOwner>>()
      const reporter: CoreReporter = {
        sink: null,
        root(owner, kind) {
          roots.add(new WeakRef(owner))
          records.rootKind.set(owner, kind)
          // Roots are few (a `render`, a `createRoot`), so the creator's
          // chain is kept for each; a component reports itself only after
          // it mounts, so it is found later through this chain.
          let creator = kind === 'root' ? adapter.currentOwner() : null
          if (creator) {
            const chain: Array<WeakRef<KernelOwner>> = []
            for (
              ;
              creator && chain.length < 4;
              creator = adapter.owner(creator).parent
            )
              chain.push(new WeakRef(creator))
            records.rootCreators.set(owner, chain)
          }
          rootObserver?.(owner, kind)
        },
        state(node, owner) {
          if (owner) {
            // A read per signal and a write per owner: a write per signal (a
            // reverse map) more than doubled signal creation. The agent builds
            // the reverse lookup when it needs one. Nothing is cached here,
            // since a cached owner would outlive its disposal.
            const list = records.states.get(owner)
            if (list) list.push(node)
            else records.states.set(owner, [node])
            return
          }
          records.ownerlessStates.add(new WeakRef(node))
          if (++ownerlessAdded % SWEEP_EVERY === 0) sweepOwnerless()
        },
        effect(node) {
          // The DOM reports a binding immediately before it creates the
          // render effect that writes it; nothing can run in between.
          if (!pending) return
          pending.effect = node
          records.bindingOf.set(node, pending)
          pending = null
        },
      }
      const runtime: Runtime = {
        id: runtimes.length + 1,
        core: adapter,
        reporter,
        roots,
      }
      runtimes.push(runtime)
      if (sinks) reporter.sink = sinks.core(runtime)
      options.onRuntime?.(runtime)
      return reporter
    },
    dom() {
      const reporter: DomReporter = {
        sink: sinks?.dom ?? null,
        recording: bindings.since !== null,
        host(owner, host, range) {
          records.hosts.set(owner, { host, range })
        },
        component(owner, descriptor, range, control) {
          records.components.set(owner, { descriptor, range, control })
        },
        binding(target, kind, name, source, slot, handler) {
          // A child slot's marker can leave the DOM (a single-element branch
          // drops it), so its binding is found through the marker's parent.
          const element =
            kind === 'child' && target.parentNode ? target.parentNode : target
          const record: BindingRecord = {
            target,
            element,
            kind,
            name,
            source,
            slot,
            handler,
            effect: null,
            owner: null,
          }
          const list = records.bindingsAt.get(element)
          if (list) list.push(record)
          else records.bindingsAt.set(element, [record])
          if (kind === 'event') {
            record.owner = runtimes.at(-1)?.core.currentOwner() ?? null
            return
          }
          pending = record
        },
      }
      domReporters.push(reporter)
      return reporter
    },
    loc(value, loc) {
      if (typeof value !== 'object' || value === null) return
      records.locs.set(value, loc)
      // An element descriptor's bindings are reported with its props.
      const props = (value as { props?: unknown }).props
      if (typeof props === 'object' && props !== null)
        records.locs.set(props, loc)
    },
    label(value, name, loc) {
      if (
        (typeof value !== 'object' || value === null) &&
        typeof value !== 'function'
      )
        return
      const label = { name, loc }
      records.labels.set(value, label)
      // A signal or computed accessor also names its kernel node.
      for (const runtime of runtimes) {
        const node = runtime.core.nodeOf(value)
        if (node) {
          records.labels.set(node, label)
          break
        }
      }
    },
    mark(element) {
      records.marked =
        typeof element === 'object' && element !== null
          ? new WeakRef(element)
          : null
    },
    modules,
    onModuleChange: null,
    module(adapter) {
      let record = modules.get(adapter.name)
      if (!record) {
        record = { adapter, instances: new Set() }
        modules.set(adapter.name, record)
      }
      const current = record
      let added = 0
      return {
        instance(object) {
          current.instances.add(new WeakRef(object))
          if (++added % SWEEP_EVERY === 0)
            for (const ref of current.instances)
              if (!ref.deref()) current.instances.delete(ref)
        },
        changed() {
          hook.onModuleChange?.(adapter.name)
        },
      }
    },
    observeRoots(observer) {
      rootObserver = observer
    },
    connect(next) {
      sinks = next
      if (bindings.since === null) {
        bindings.since =
          typeof performance === 'undefined' ? 1 : performance.now()
        for (const reporter of domReporters) reporter.recording = true
      }
      for (const runtime of runtimes) runtime.reporter.sink = next.core(runtime)
      for (const reporter of domReporters) reporter.sink = next.dom
      return () => {
        if (sinks !== next) return
        sinks = null
        for (const runtime of runtimes) runtime.reporter.sink = null
        for (const reporter of domReporters) reporter.sink = null
      }
    },
  }
  return hook
}

/**
 * Installs the hook on `target` unless one is already there, and returns the
 * installed hook. Call it before any Benos module is evaluated.
 */
export function installHook(
  options: HookOptions & { target?: object } = {},
): BenosDevtoolsHook {
  const host = (options.target ?? globalThis) as HookGlobal
  const existing = host[HOOK]
  if (existing) return existing
  const hook = createHook(options)
  Object.defineProperty(host, HOOK, {
    configurable: true,
    enumerable: false,
    writable: false,
    value: hook,
  })
  return hook
}

export function getHook(
  target: object = globalThis,
): BenosDevtoolsHook | undefined {
  return (target as HookGlobal)[HOOK]
}

/** Removes the hook (tests only; a page keeps it until it unloads). */
export function uninstallHook(target: object = globalThis): void {
  Reflect.deleteProperty(target, HOOK)
}

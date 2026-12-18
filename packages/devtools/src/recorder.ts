import type { CoreAdapter, KernelNode, Runtime } from './hook.js'
import type { Preview } from './protocol.js'
import {
  DEFAULT_RECORD_OPTIONS,
  MANY_RUNS,
  RECORDING_FORMAT,
  RECORDING_VERSION,
  parseStack,
  summarize,
  unknownNode,
  userFrame,
  warningsOf,
  type FlushRecord,
  type FlushSummary,
  type RecordOptions,
  type RecordedNode,
  type Recording,
  type RunRecord,
  type StackFrame,
  type Trigger,
  type WriteRecord,
} from './recording.js'

/**
 * The live side of the recorder (docs/architecture/devtools.md, 6.2). The
 * agent forwards the connected-level activity here while recording; it keeps
 * a bounded `Recording` of flushes with their writes and runs.
 *
 * A run's cause is captured from the kernel's edges: the sources whose
 * version differs from the version the run last saw, read when the run
 * starts, plus the sources (computeds refreshed lazily during the run) whose
 * version changed while it ran.
 */
export interface RecorderHost {
  /**
   * The node's devtools id. Cheap: the host may register the node for later
   * lookup after the flush rather than now.
   */
  key(node: KernelNode, runtime: Runtime): string
  /** Describes a node the recorder holds (and registers it now). */
  describeNode(node: KernelNode, runtime: Runtime, id: string): RecordedNode
  /** The node's description by id, if it is still alive. */
  describe(id: string): RecordedNode | undefined
  /** Whether the node is a render effect with a recorded binding. */
  writesDom(node: KernelNode): boolean
  /** Called when a flush ends, with its summary and the elements it updated. */
  flushed(summary: FlushSummary, updated: readonly Node[]): void
  /** The element a render effect writes, for highlighting. */
  elementOf(node: KernelNode): Node | undefined
  /** A shallow preview of a written value, for the recording. */
  preview(value: unknown, runtime: Runtime): Preview
  now(): number
}

interface Frame {
  node: KernelNode
  runtime: Runtime
  id: string
  start: number
  overheadAt: number
  children: number
  /** Triples: source, its version at run start, whether it had changed. */
  sources: unknown[]
  flags: number
  depth: number
}

interface Bucket {
  writes: WriteRecord[]
  runs: RunRecord[]
  /** The kernel node and runtime of each write and run, in order (pairs). */
  writeNodes: unknown[]
  runNodes: unknown[]
  /**
   * Effects that ran more than `MANY_RUNS` times, from the kernel's own
   * count; null when a runtime cannot say, so the flush is counted at its end.
   */
  many: Map<string, number> | null
  /** Runs that updated the DOM. */
  updates: number
}

/** A write's values: the node, the value it replaced, and the value written. */
export interface WrittenValues {
  /** Held weakly: a signal nothing uses any more is not kept for travel. */
  readonly node: WeakRef<KernelNode>
  readonly runtime: Runtime
  /** False when the runtime did not report the value before the write. */
  readonly known: boolean
  readonly previous: unknown
  readonly next: unknown
}

const emptyBucket = (): Bucket => ({
  writes: [],
  runs: [],
  writeNodes: [],
  runNodes: [],
  many: new Map(),
  updates: 0,
})

/** A pooled frame's node, so the pool holds no app object. */
const RELEASED: KernelNode = Object.freeze({})

/** Shared by every run with no changed source (most runs of new nodes). */
const NONE: string[] = []

/** Kind and tier as in `CoreAdapter.flags`. */
const STATE = 0
const COMPUTED = 1
const RENDER = 2
const ERROR = 4

function flagsOf(core: CoreAdapter, node: KernelNode): number {
  if (core.flags) return core.flags(node)
  const description = core.describe(node)
  if (description.kind === 'state') return STATE
  if (description.kind === 'computed')
    return core.value(node).kind === 'error' ? COMPUTED | ERROR : COMPUTED
  return description.tier === 'render' ? RENDER : 3
}

function versionOf(core: CoreAdapter, node: KernelNode): number | undefined {
  return core.version ? core.version(node) : core.describe(node).version
}

function sourcesOf(core: CoreAdapter, node: KernelNode, out: unknown[]): void {
  if (core.sourceVersions) {
    core.sourceVersions(node, out)
    return
  }
  const changed = new Set(core.changedSources(node))
  for (const source of core.sources(node))
    out.push(source, core.describe(source).version, changed.has(source))
}

/** Flushes with at most this many runs have every node described at once. */
const EAGER_RUNS = 500
/** In larger flushes, runs at least this long are described at once. */
const EAGER_MS = 0.5

const MICROTASK =
  typeof queueMicrotask === 'function'
    ? queueMicrotask
    : (fn: () => void) => void Promise.resolve().then(fn)

export class Recorder {
  readonly recording: Recording
  readonly #host: RecorderHost
  #active = true
  #seq = 0
  #nextFlush = 1
  #kept = 0
  #overhead = 0
  #current: (FlushRecord & { overheadAt: number; bucket: Bucket }) | null = null
  #pending: Bucket = emptyBucket()
  #stack: Frame[] = []
  #trigger: Trigger | null = null
  /**
   * Each write's value before and after, by seq, for time travel: kept in
   * memory only (the recording holds previews), and dropped with its flush.
   */
  readonly values = new Map<number, WrittenValues>()
  /** The node about to be written, and its value then (`writing`). */
  #before: KernelNode | null = null
  #beforeValue: unknown = undefined

  constructor(host: RecorderHost, options: Partial<RecordOptions> = {}) {
    this.#host = host
    this.recording = {
      format: RECORDING_FORMAT,
      version: RECORDING_VERSION,
      options: { ...DEFAULT_RECORD_OPTIONS, ...options },
      started: host.now(),
      nodes: {},
      flushes: [],
      dropped: 0,
    }
  }

  get active(): boolean {
    return this.#active
  }

  get options(): RecordOptions {
    return this.recording.options
  }

  stop(): void {
    if (!this.#active) return
    this.#active = false
    this.recording.stopped = this.#host.now()
    this.#stack.length = 0
    this.#current = null
    this.#pending = emptyBucket()
  }

  /** Flushes up to this id have had every node described (or tried). */
  #described = 0
  /** Frames of finished runs, reused. */
  #frames: Frame[] = []

  #id(node: KernelNode, runtime: Runtime): string {
    return this.#host.key(node, runtime)
  }

  #nodes = 0

  #nodeCount(): number {
    return this.#nodes
  }

  #store(id: string, node: RecordedNode): RecordedNode {
    this.recording.nodes[id] = node
    this.#nodes++
    return node
  }

  #describe(id: string): RecordedNode {
    const existing = this.recording.nodes[id]
    if (existing) return existing
    return this.#store(id, this.#host.describe(id) ?? unknownNode(id))
  }

  /** Describes a node this flush still holds, without a lookup by id. */
  #describeHeld(id: string, node: KernelNode, runtime: Runtime): void {
    if (this.recording.nodes[id]) return
    this.#store(id, this.#host.describeNode(node, runtime, id))
  }

  /**
   * Describes every node seen since the last call. Description is deferred
   * from the hot path; a node collected before it is named by its id.
   */
  materialize(): Recording {
    this.#prune()
    const nodes = this.recording.nodes
    const describe = (id: string): void => {
      if (!(id in nodes)) this.#describe(id)
    }
    for (const flush of this.recording.flushes) {
      if (flush.id <= this.#described) continue
      for (const write of flush.writes) describe(write.node)
      for (const run of flush.runs) {
        describe(run.node)
        for (const source of run.changed) describe(source)
      }
    }
    this.#described = this.recording.flushes.at(-1)?.id ?? this.#described
    return this.recording
  }

  #bucket(): Bucket {
    return this.#current?.bucket ?? this.#pending
  }

  /** An event the DOM is about to dispatch to a handler. */
  dispatch(event: Event, element: Element, loc: string | undefined): void {
    if (!this.#active) return
    const start = this.#host.now()
    const tag = `<${element.localName}${element.id ? `#${element.id}` : ''}>`
    this.#trigger = { kind: 'event', text: `${event.type} on ${tag}` }
    if (loc) this.#trigger.loc = loc
    // A handler's flushes run before the dispatch returns; a later flush has
    // some other cause.
    const trigger = this.#trigger
    MICROTASK(() => {
      if (this.#trigger === trigger) this.#trigger = null
    })
    this.#overhead += this.#host.now() - start
  }

  /** A signal is about to change: remember the value it has now. */
  writing(node: KernelNode, runtime: Runtime): void {
    if (!this.#active) return
    const value = runtime.core.value(node)
    this.#before = node
    this.#beforeValue = value.kind === 'value' ? value.value : undefined
  }

  write(node: KernelNode, runtime: Runtime): void {
    if (!this.#active) return
    const start = this.#host.now()
    const core = runtime.core
    const top = this.#stack.at(-1)
    const record: WriteRecord = {
      seq: ++this.#seq,
      node: this.#id(node, runtime),
      version: versionOf(core, node) ?? 0,
      time: start,
      flush: this.#current?.id ?? 0,
    }
    if (top) {
      record.by = top.id
      // A render effect's write matters when something already reads the
      // signal; a signal nothing reads yet (one the run just created, such
      // as a query entry's state) cannot make finished work stale.
      if ((top.flags & 3) === RENDER && core.sinks(node).length > 0)
        record.byRender = true
    }
    if (this.recording.options.stacks) {
      const frames = parseStack(new Error().stack)
      const frame = userFrame(frames)
      if (frame) record.frame = frame
      record.stack = frames.slice(0, 12)
    }
    const known = this.#before === node
    const next = core.value(node)
    this.values.set(record.seq, {
      node: new WeakRef(node),
      runtime,
      known,
      previous: known ? this.#beforeValue : undefined,
      next: next.kind === 'value' ? next.value : undefined,
    })
    this.#before = null
    this.#beforeValue = undefined
    const bucket = this.#bucket()
    bucket.writes.push(record)
    bucket.writeNodes.push(node, runtime)
    this.#overhead += this.#host.now() - start
  }

  /**
   * The recorder's own time so far: measured for writes, dispatches, and
   * flush boundaries; estimated for runs, from every 32nd run's measured cost
   * (a clock read costs about as much as the bookkeeping it would measure).
   */
  #spent(): number {
    return this.#overhead + this.#estimated
  }

  #runCalls = 0
  /** The estimated cost of every `run` and `ran` call so far. */
  #estimated = 0
  /** Milliseconds per `run` or `ran` call: the mean of every sample so far. */
  #runCost = 0.001
  #sampled = 0
  #sampledTime = 0

  #learn(cost: number): void {
    // A plain mean: browsers coarsen the clock (to 100 µs in Chrome without
    // cross-origin isolation), so one sample of a microsecond call reads 0 or
    // a whole step, and only many of them average to its cost.
    this.#sampledTime += cost
    this.#runCost = this.#sampledTime / ++this.#sampled
  }

  run(node: KernelNode, runtime: Runtime): void {
    if (!this.#active) return
    const sample = (++this.#runCalls & 31) === 0
    this.#estimated += this.#runCost
    const start = sample ? this.#host.now() : 0
    const core = runtime.core
    let frame = this.#frames.pop()
    if (frame) {
      frame.node = node
      frame.runtime = runtime
      frame.id = this.#id(node, runtime)
      frame.children = 0
      frame.flags = flagsOf(core, node)
      frame.depth = this.#stack.length
    } else
      frame = {
        node,
        runtime,
        id: this.#id(node, runtime),
        start: 0,
        overheadAt: 0,
        children: 0,
        sources: [],
        flags: flagsOf(core, node),
        depth: this.#stack.length,
      }
    sourcesOf(core, node, frame.sources)
    this.#stack.push(frame)
    frame.overheadAt = this.#spent()
    frame.start = this.#host.now()
    if (sample) this.#learn(frame.start - start)
  }

  ran(node: KernelNode, runtime: Runtime): void {
    if (!this.#active) return
    const end = this.#host.now()
    let frame = this.#stack.pop()
    // A run whose start was not seen (recording began inside it) is skipped.
    while (frame && frame.node !== node) frame = this.#stack.pop()
    if (!frame) return
    const core = runtime.core
    const duration = Math.max(
      0,
      end - frame.start - (this.#spent() - frame.overheadAt),
    )
    const sample = (++this.#runCalls & 31) === 0
    this.#estimated += this.#runCost
    // Sources whose version moved before or during the run (an effect's
    // computed sources refresh lazily inside it).
    let changed = NONE
    const sources = frame.sources
    for (let index = 0; index < sources.length; index += 3) {
      const source = sources[index] as KernelNode
      if (
        sources[index + 2] === true ||
        versionOf(core, source) !== sources[index + 1]
      ) {
        if (changed === NONE) changed = []
        changed.push(this.#id(source, runtime))
      }
    }
    sources.length = 0
    const record: RunRecord = {
      seq: ++this.#seq,
      node: frame.id,
      flush: this.#current?.id ?? 0,
      start: frame.start,
      duration,
      self: Math.max(0, duration - frame.children),
      changed,
    }
    if (frame.depth > 0) record.depth = frame.depth
    const kind = frame.flags & 3
    const bucket = this.#bucket()
    if (kind >= RENDER) {
      record.effect = true
      if (kind === RENDER && this.#host.writesDom(node)) {
        record.update = true
        bucket.updates++
      }
      if (bucket.many) {
        const count = core.executions?.(node)
        if (count === undefined) bucket.many = null
        else if (count > MANY_RUNS) bucket.many.set(frame.id, count)
      }
    } else if (kind === COMPUTED) {
      const version = versionOf(core, node)
      if (version !== undefined) record.version = version
      if (flagsOf(core, node) & ERROR) record.failed = true
    }
    const parent = this.#stack.at(-1)
    if (parent) parent.children += duration
    bucket.runs.push(record)
    bucket.runNodes.push(node, runtime)
    if (this.#frames.length < 64) {
      frame.node = RELEASED
      this.#frames.push(frame)
    }
    if (sample) this.#learn(this.#host.now() - end)
  }

  flush(start: boolean): void {
    if (!this.#active) return
    const now = this.#host.now()
    if (start) {
      const pending = this.#pending
      this.#pending = emptyBucket()
      const id = this.#nextFlush++
      for (const record of pending.writes) record.flush = id
      for (const record of pending.runs) record.flush = id
      this.#current = {
        id,
        start: now,
        end: now,
        duration: 0,
        overhead: 0,
        overheadAt: this.#spent(),
        bucket: pending,
        trigger: this.#trigger ?? { kind: 'unknown', text: '' },
        writes: pending.writes,
        runs: pending.runs,
        warnings: [],
      }
      this.#overhead += this.#host.now() - now
      return
    }
    const current = this.#current
    this.#current = null
    if (!current) return
    if (current.writes.length === 0 && current.runs.length === 0) {
      this.#nextFlush--
      this.#overhead += this.#host.now() - now
      return
    }
    const overhead = this.#spent() - current.overheadAt
    const flush: FlushRecord = {
      id: current.id,
      start: current.start,
      end: now,
      duration: Math.max(0, now - current.start - overhead),
      overhead,
      trigger: current.trigger,
      writes: current.writes,
      runs: current.runs,
      warnings: [],
    }
    this.#finish(flush, current.bucket)
    this.#overhead += this.#host.now() - now
  }

  #finish(flush: FlushRecord, bucket: Bucket): void {
    // Describe what this flush's questions will be about while the nodes are
    // alive (a disposed row's effects may be collected before the report):
    // its writes and its slower runs, and every run of a small flush.
    const { writeNodes, runNodes } = bucket
    for (let index = 0; index < flush.writes.length; index++) {
      const write = flush.writes[index] as WriteRecord
      const runtime = writeNodes[2 * index + 1] as Runtime
      this.#describeHeld(
        write.node,
        writeNodes[2 * index] as KernelNode,
        runtime,
      )
      const values = this.values.get(write.seq)
      if (!values) continue
      write.value = this.#host.preview(values.next, runtime)
      if (values.known)
        write.previous = this.#host.preview(values.previous, runtime)
    }
    const small = flush.runs.length <= EAGER_RUNS
    for (let index = 0; index < flush.runs.length; index++) {
      const run = flush.runs[index] as RunRecord
      if (small || run.duration >= EAGER_MS)
        this.#describeHeld(
          run.node,
          runNodes[2 * index] as KernelNode,
          runNodes[2 * index + 1] as Runtime,
        )
    }
    if (flush.trigger.kind === 'unknown') flush.trigger = this.#triggerOf(flush)
    flush.warnings = warningsOf(
      flush,
      this.recording.nodes,
      bucket.many ?? undefined,
    )
    // Warnings name their nodes; describe those now, while they are alive.
    if (flush.warnings.length) {
      const held = new Map<string, number>()
      for (let index = 0; index < flush.runs.length; index++)
        held.set((flush.runs[index] as RunRecord).node, index)
      const describe = (id: string): void => {
        const index = held.get(id)
        if (index === undefined) this.#describe(id)
        else
          this.#describeHeld(
            id,
            runNodes[2 * index] as KernelNode,
            runNodes[2 * index + 1] as Runtime,
          )
      }
      for (const warning of flush.warnings) {
        if ('node' in warning) describe(warning.node)
        if ('by' in warning) describe(warning.by)
      }
    }
    this.recording.flushes.push(flush)
    this.#kept += flush.writes.length + flush.runs.length
    this.#trim()
    if (this.recording.options.measure) this.#measure(flush)
    const updated: Node[] = []
    if (this.recording.options.highlight)
      for (let index = 0; index < flush.runs.length; index++) {
        if (!(flush.runs[index] as RunRecord).update) continue
        const element = this.#host.elementOf(runNodes[2 * index] as KernelNode)
        if (element) updated.push(element)
      }
    this.#host.flushed(
      summarize(this.recording, flush, bucket.updates),
      updated,
    )
  }

  #triggerOf(flush: FlushRecord): Trigger {
    const first = flush.writes[0]
    if (first) {
      const node = this.#describe(first.node)
      const trigger: Trigger = {
        kind: 'write',
        text: `${node.name} written`,
      }
      if (first.frame) trigger.frame = first.frame
      return trigger
    }
    return { kind: 'mount', text: 'effects and mounts' }
  }

  /** Forgets nodes no kept flush refers to (after the oldest were dropped). */
  #prune(): void {
    if (!this.#dropped) return
    this.#dropped = false
    const used = new Set<string>()
    for (const flush of this.recording.flushes) {
      for (const write of flush.writes) {
        used.add(write.node)
        if (write.by) used.add(write.by)
      }
      for (const run of flush.runs) {
        used.add(run.node)
        for (const source of run.changed) used.add(source)
      }
    }
    for (const id of Object.keys(this.recording.nodes))
      if (!used.has(id)) {
        Reflect.deleteProperty(this.recording.nodes, id)
        this.#nodes--
      }
  }

  #dropped = false

  #trim(): void {
    const limit = this.recording.options.limit
    const flushes = this.recording.flushes
    while (this.#kept > limit && flushes.length > 1) {
      const dropped = flushes.shift() as FlushRecord
      for (const write of dropped.writes) this.values.delete(write.seq)
      const count = dropped.writes.length + dropped.runs.length
      this.#kept -= count
      this.recording.dropped += count
      this.#dropped = true
    }
    // Keep the node table near the records' size in long sessions.
    if (this.#dropped && this.#nodeCount() > 2 * limit) this.#prune()
  }

  #measure(flush: FlushRecord): void {
    if (typeof performance === 'undefined' || !performance.measure) return
    try {
      performance.measure(`Benos flush #${flush.id}`, {
        start: flush.start,
        end: flush.end,
        detail: {
          devtools: {
            dataType: 'track-entry',
            track: 'Benos',
            color: flush.duration > 16 ? 'error' : 'primary',
            tooltipText: flush.trigger.text,
            properties: [
              ['writes', String(flush.writes.length)],
              ['runs', String(flush.runs.length)],
            ],
          },
        },
      })
    } catch {
      // An engine without the options form of `measure`.
    }
  }
}

export type { StackFrame }

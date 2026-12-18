import type { CoreAdapter, KernelNode } from './hook.js'
import {
  DEFAULT_RECORD_OPTIONS,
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
  adapter(node: KernelNode): CoreAdapter
  /** A stable id for the node (held weakly by the host). */
  id(node: KernelNode): string
  /** The node's description, if it is still alive. */
  describe(id: string): RecordedNode | undefined
  /** Whether the node is a render effect with a recorded binding. */
  writesDom(node: KernelNode): boolean
  /** Called when a flush ends, with its summary and the elements it updated. */
  flushed(summary: FlushSummary, updated: readonly Node[]): void
  /** The element a render effect (by node id) writes, for highlighting. */
  elementOf(id: string): Node | undefined
  now(): number
}

interface Frame {
  node: KernelNode
  id: string
  start: number
  overheadAt: number
  children: number
  versions: Array<[KernelNode, number | undefined]>
  changed: KernelNode[]
  render: boolean
}

interface Bucket {
  writes: WriteRecord[]
  runs: RunRecord[]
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
  #current: (FlushRecord & { overheadAt: number }) | null = null
  #pending: Bucket = { writes: [], runs: [] }
  #stack: Frame[] = []
  #trigger: Trigger | null = null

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
    this.#pending = { writes: [], runs: [] }
  }

  /** Nodes seen but not described yet: description is deferred to a query. */
  #undescribed = new Set<string>()

  #id(node: KernelNode): string {
    const id = this.#host.id(node)
    if (!(id in this.recording.nodes)) this.#undescribed.add(id)
    return id
  }

  #nodes = 0

  #nodeCount(): number {
    return this.#nodes
  }

  #describe(id: string): RecordedNode {
    const existing = this.recording.nodes[id]
    if (existing) return existing
    const node = this.#host.describe(id) ?? unknownNode(id)
    this.recording.nodes[id] = node
    this.#nodes++
    this.#undescribed.delete(id)
    return node
  }

  /**
   * Describes every node seen since the last call. Description is deferred
   * from the hot path; a node collected before it is named by its id.
   */
  materialize(): Recording {
    this.#prune()
    for (const id of this.#undescribed) this.#describe(id)
    this.#undescribed.clear()
    return this.recording
  }

  #bucket(): Bucket {
    return this.#current ?? this.#pending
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

  write(node: KernelNode): void {
    if (!this.#active) return
    const start = this.#host.now()
    const adapter = this.#host.adapter(node)
    const top = this.#stack.at(-1)
    const record: WriteRecord = {
      seq: ++this.#seq,
      node: this.#id(node),
      version: adapter.describe(node).version ?? 0,
      time: start,
      flush: this.#current?.id ?? 0,
    }
    if (top) {
      record.by = top.id
      // A render effect's write matters when something already reads the
      // signal; a signal nothing reads yet (one the run just created, such
      // as a query entry's state) cannot make finished work stale.
      if (top.render && adapter.sinks(node).length > 0) record.byRender = true
    }
    if (this.recording.options.stacks) {
      const frames = parseStack(new Error().stack)
      const frame = userFrame(frames)
      if (frame) record.frame = frame
      record.stack = frames.slice(0, 12)
    }
    this.#bucket().writes.push(record)
    this.#overhead += this.#host.now() - start
  }

  run(node: KernelNode): void {
    if (!this.#active) return
    const start = this.#host.now()
    const adapter = this.#host.adapter(node)
    const description = adapter.describe(node)
    const versions: Array<[KernelNode, number | undefined]> = []
    for (const source of adapter.sources(node))
      versions.push([source, adapter.describe(source).version])
    const frame: Frame = {
      node,
      id: this.#id(node),
      start: 0,
      overheadAt: 0,
      children: 0,
      versions,
      changed: adapter.changedSources(node),
      render: description.tier === 'render',
    }
    this.#stack.push(frame)
    this.#overhead += this.#host.now() - start
    frame.overheadAt = this.#overhead
    frame.start = this.#host.now()
  }

  ran(node: KernelNode): void {
    if (!this.#active) return
    const end = this.#host.now()
    let frame = this.#stack.pop()
    // A run whose start was not seen (recording began inside it) is skipped.
    while (frame && frame.node !== node) frame = this.#stack.pop()
    if (!frame) return
    const adapter = this.#host.adapter(node)
    const duration = Math.max(
      0,
      end - frame.start - (this.#overhead - frame.overheadAt),
    )
    const changed = new Set(frame.changed)
    for (const [source, version] of frame.versions)
      if (adapter.describe(source).version !== version) changed.add(source)
    const description = adapter.describe(node)
    const record: RunRecord = {
      seq: ++this.#seq,
      node: frame.id,
      flush: this.#current?.id ?? 0,
      start: frame.start,
      duration,
      self: Math.max(0, duration - frame.children),
      changed: [...changed].map((source) => this.#id(source)),
    }
    if (description.kind === 'effect') {
      record.effect = true
      if (description.tier === 'render' && this.#host.writesDom(node))
        record.update = true
    }
    if (description.kind === 'computed') {
      if (description.version !== undefined)
        record.version = description.version
      if (adapter.value(node).kind === 'error') record.failed = true
    }
    const parent = this.#stack.at(-1)
    if (parent) parent.children += duration
    this.#bucket().runs.push(record)
    this.#overhead += this.#host.now() - end
  }

  flush(start: boolean): void {
    if (!this.#active) return
    const now = this.#host.now()
    if (start) {
      const pending = this.#pending
      this.#pending = { writes: [], runs: [] }
      const id = this.#nextFlush++
      for (const record of pending.writes) record.flush = id
      for (const record of pending.runs) record.flush = id
      this.#current = {
        id,
        start: now,
        end: now,
        duration: 0,
        overhead: 0,
        overheadAt: this.#overhead,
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
    const overhead = this.#overhead - current.overheadAt
    const flush: FlushRecord = {
      id: current.id,
      start: current.start,
      end: now,
      duration: 0,
      overhead: 0,
      trigger: current.trigger,
      writes: current.writes,
      runs: current.runs,
      warnings: [],
    }
    flush.end = now
    flush.overhead = overhead
    flush.duration = Math.max(0, now - flush.start - overhead)
    if (flush.trigger.kind === 'unknown') flush.trigger = this.#triggerOf(flush)
    flush.warnings = warningsOf(flush, this.recording.nodes)
    // Describe what this flush's questions will be about while the nodes are
    // alive (a disposed row's effects may be collected before the report):
    // its writes and its slower runs, and every run of a small flush.
    for (const write of flush.writes) this.#describe(write.node)
    const small = flush.runs.length <= EAGER_RUNS
    for (const run of flush.runs)
      if (small || run.duration >= EAGER_MS) this.#describe(run.node)
    // Warnings name their nodes; describe those now, while they are alive.
    for (const warning of flush.warnings) {
      if ('node' in warning) this.#describe(warning.node)
      if ('by' in warning) this.#describe(warning.by)
    }
    this.recording.flushes.push(flush)
    this.#kept += flush.writes.length + flush.runs.length
    this.#trim()
    if (this.recording.options.measure) this.#measure(flush)
    const updated: Node[] = []
    if (this.recording.options.highlight)
      for (const run of flush.runs) {
        if (!run.update) continue
        const element = this.#host.elementOf(run.node)
        if (element) updated.push(element)
      }
    this.#host.flushed(summarize(this.recording, flush), updated)
    this.#overhead += this.#host.now() - now
  }

  #triggerOf(flush: FlushRecord): Trigger {
    const first = flush.writes[0]
    if (first) {
      const node = this.#describe(first.node)
      const trigger: Trigger = {
        kind: 'write',
        text: `${node?.name ?? first.node} written`,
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
    for (const id of this.#undescribed)
      if (!used.has(id)) this.#undescribed.delete(id)
  }

  #dropped = false

  #trim(): void {
    const limit = this.recording.options.limit
    const flushes = this.recording.flushes
    while (this.#kept > limit && flushes.length > 1) {
      const dropped = flushes.shift() as FlushRecord
      const count = dropped.writes.length + dropped.runs.length
      this.#kept -= count
      this.recording.dropped += count
      this.#dropped = true
    }
    // Keep the node table near the records' size in long sessions.
    if (this.#dropped && this.#undescribed.size + this.#nodeCount() > 2 * limit)
      this.#prune()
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

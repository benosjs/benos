/**
 * A recording as plain JSON (docs/architecture/devtools.md, section 6.2), and
 * the functions that answer questions about it. The agent builds a recording
 * from the hook's activity; the panel can open a saved one and ask the same
 * questions without a page, so nothing here touches the DOM or the kernel.
 */

import type { Preview } from './protocol.js'

export const RECORDING_FORMAT = 'benos-recording'
export const RECORDING_VERSION = 1

/** A flush is reported as slow above this many milliseconds. */
export const SLOW_FLUSH_MS = 16
/** An effect that runs more often than this in one flush is reported. */
export const MANY_RUNS = 10

export interface RecordOptions {
  /** Capture a stack for every write (slower; names the write's source line). */
  stacks: boolean
  /** Flash the outline of every element whose binding ran. */
  highlight: boolean
  /** Also emit each flush as a `performance.measure` (Chrome's Performance panel). */
  measure: boolean
  /** Writes and runs kept before the oldest flushes are dropped. */
  limit: number
}

export const DEFAULT_RECORD_OPTIONS: RecordOptions = {
  stacks: false,
  highlight: false,
  measure: false,
  limit: 100_000,
}

/** A stack frame, as the browser printed it. */
export interface StackFrame {
  fn?: string
  url: string
  line: number
  column: number
}

/** A reactive node as it was when the recording first saw it. */
export interface RecordedNode {
  id: string
  kind: 'state' | 'computed' | 'effect'
  tier?: 'render' | 'user'
  name: string
  loc?: string
  /** The component that owns it (control flow skipped), for the profiler. */
  component?: { id: string; name: string; loc?: string }
  /** For a render effect that writes the DOM: what it writes. */
  binding?: {
    target: string
    element?: string
    kind: 'attribute' | 'text' | 'child' | 'event'
    name?: string
  }
}

/** What started a flush. */
export interface Trigger {
  kind: 'event' | 'write' | 'mount' | 'unknown'
  /** `click on <a.remove>`, `count written`. */
  text: string
  /** The event binding's location, for an event. */
  loc?: string
  /** The first frame outside Benos of the first write, with stacks on. */
  frame?: StackFrame
}

export interface WriteRecord {
  seq: number
  node: string
  /** The node's version after this write. */
  version: number
  time: number
  flush: number
  /** The computation running when the write happened, if any. */
  by?: string
  /** Whether that computation was a render effect. */
  byRender?: boolean
  frame?: StackFrame
  stack?: StackFrame[]
  /** The value written, shallowly (time travel; from DX-15b). */
  value?: Preview
  /** The value it replaced, when the runtime reports it. */
  previous?: Preview
}

export interface RunRecord {
  /** Assigned when the run ends, so causes are the records before it. */
  seq: number
  node: string
  flush: number
  start: number
  /** Milliseconds, the recorder's own time subtracted. */
  duration: number
  /** `duration` minus the runs nested inside it. */
  self: number
  /** The sources whose version changed since this node last ran. */
  changed: string[]
  /** A computed's version after the run. */
  version?: number
  /** Whether the run threw. */
  failed?: boolean
  /** An effect (not a computed). */
  effect?: boolean
  /** A render effect that wrote the DOM through a recorded binding. */
  update?: boolean
  /** Computations this run was nested in (a computed read by an effect: 1). */
  depth?: number
}

export type Warning =
  | { kind: 'repeated-write'; node: string; count: number }
  | { kind: 'render-write'; node: string; by: string }
  | { kind: 'many-runs'; node: string; count: number }
  | { kind: 'slow'; duration: number }

export interface FlushRecord {
  id: number
  start: number
  end: number
  /** Milliseconds, the recorder's own time subtracted. */
  duration: number
  /** The recorder's own time inside this flush. */
  overhead: number
  trigger: Trigger
  writes: WriteRecord[]
  runs: RunRecord[]
  warnings: Warning[]
}

export interface Recording {
  format: typeof RECORDING_FORMAT
  version: typeof RECORDING_VERSION
  options: RecordOptions
  /** `performance.now()` when recording started and stopped. */
  started: number
  stopped?: number
  nodes: Record<string, RecordedNode>
  flushes: FlushRecord[]
  /** Writes and runs dropped from the start to stay within `limit`. */
  dropped: number
}

/** One line of the recorder's flush table. */
export interface FlushSummary {
  id: number
  start: number
  duration: number
  overhead: number
  trigger: Trigger
  writes: number
  runs: number
  /** Render effects that wrote the DOM. */
  updates: number
  warnings: number
}

/** One step of "why did this update?". */
export interface ChainStep {
  kind: 'run' | 'write' | 'unknown'
  node: RecordedNode
  flush?: number
  seq?: number
  /** For a write or a computed run: the version before and after. */
  from?: number
  to?: number
  frame?: StackFrame
  /** The write's flush trigger, for a write. */
  trigger?: Trigger
  /** The computation that wrote, for a write from inside a computation. */
  by?: RecordedNode
  causes: ChainStep[]
  /** Already shown higher in the chain (a diamond). */
  repeat?: boolean
  /** For `unknown`: why the cause is not in the recording. */
  note?: string
  failed?: boolean
}

/** A flush with its records resolved to nodes, for the recorder's details. */
export interface FlushDetails {
  summary: FlushSummary
  writes: Array<{
    seq: number
    node: RecordedNode
    from: number
    to: number
    frame?: StackFrame
    by?: RecordedNode
  }>
  /** Render effects that wrote the DOM, in run order. */
  updates: Array<{ seq: number; node: RecordedNode; duration: number }>
  /** Every other run (computeds and user effects). */
  runs: Array<{
    seq: number
    node: RecordedNode
    duration: number
    self: number
    changed: number
  }>
  warnings: Array<{ kind: Warning['kind']; text: string; node?: RecordedNode }>
}

/** A possible leak found at report time (live pages only). */
export interface Leak {
  kind: 'root' | 'host'
  owner: string
  name: string
  /** Effects in it still subscribed to a source. */
  effects: number
  frame?: StackFrame
  stack?: StackFrame[]
}

/** The leak scan (DX-15b): live pages only. */
export interface LeakScan {
  /** Roots still subscribed after the owner that made them was disposed. */
  outlived: Array<{
    /** The root, for the Inspector. */
    owner: string
    effects: number
    /** The component (or owner) that made the root. */
    creator: string
    creatorOwner?: string
    /** The first subscribed effect in the root. */
    effect?: string
  }>
  /** Render roots whose host left the document without being disposed. */
  hosts: Leak[]
  /** Roots made during the recording, still subscribed (possible leaks). */
  recording: Leak[]
  /** Disposed components still in memory, while tracking is on. */
  retention: {
    tracking: boolean
    since: number | null
    components: Array<{
      name: string
      disposed: number
      collected: number
      alive: number
      /** Milliseconds since the oldest one still in memory was disposed. */
      oldest: number
    }>
  }
}

export interface ComputationStats {
  node: RecordedNode
  runs: number
  total: number
  self: number
  average: number
  max: number
}

/** Time by component: every computation it owns, all its instances. */
export interface ComponentStats {
  name: string
  loc?: string
  instances: number
  computations: number
  runs: number
  total: number
  self: number
}

export interface RecordingReport {
  flushes: number
  writes: number
  runs: number
  updates: number
  dropped: number
  computations: ComputationStats[]
  components: ComponentStats[]
  repeatedWrites: Array<{ flush: number; node: RecordedNode; count: number }>
  renderWrites: Array<{ flush: number; node: RecordedNode; by: RecordedNode }>
  manyRuns: Array<{ flush: number; node: RecordedNode; count: number }>
  slow: Array<{ flush: number; duration: number }>
}

export function unknownNode(id: string): RecordedNode {
  return { id, kind: 'state', name: id }
}

function nodeOf(recording: Recording, id: string): RecordedNode {
  return recording.nodes[id] ?? unknownNode(id)
}

export function isUpdate(recording: Recording, run: RunRecord): boolean {
  if (run.update) return true
  const node = recording.nodes[run.node]
  return node?.tier === 'render' && node.binding !== undefined
}

export function summarize(
  recording: Recording,
  flush: FlushRecord,
  /** The DOM updates, when the caller already counted them. */
  updates?: number,
): FlushSummary {
  return {
    id: flush.id,
    start: flush.start,
    duration: flush.duration,
    overhead: flush.overhead,
    trigger: flush.trigger,
    writes: flush.writes.length,
    runs: flush.runs.length,
    updates:
      updates ?? flush.runs.filter((run) => isUpdate(recording, run)).length,
    warnings: flush.warnings.length,
  }
}

export function flushDetails(recording: Recording, id: number): FlushDetails {
  const flush = flushById(recording, id)
  if (!flush) throw new Error(`gone: flush #${id}`)
  const details: FlushDetails = {
    summary: summarize(recording, flush),
    writes: flush.writes.map((write) => {
      const entry: FlushDetails['writes'][number] = {
        seq: write.seq,
        node: nodeOf(recording, write.node),
        from: write.version - 1,
        to: write.version,
      }
      if (write.frame) entry.frame = write.frame
      if (write.by) entry.by = nodeOf(recording, write.by)
      return entry
    }),
    updates: [],
    runs: [],
    warnings: flush.warnings.map((warning) => {
      switch (warning.kind) {
        case 'repeated-write':
          return {
            kind: warning.kind,
            node: nodeOf(recording, warning.node),
            text: `${nodeOf(recording, warning.node).name} written ${warning.count} times in one flush`,
          }
        case 'render-write':
          return {
            kind: warning.kind,
            node: nodeOf(recording, warning.node),
            text: `${nodeOf(recording, warning.node).name} written by the render effect ${nodeOf(recording, warning.by).name}`,
          }
        case 'many-runs':
          return {
            kind: warning.kind,
            node: nodeOf(recording, warning.node),
            text: `${nodeOf(recording, warning.node).name} ran ${warning.count} times in one flush`,
          }
        default:
          return {
            kind: warning.kind,
            text: `Slow flush: ${warning.duration.toFixed(1)} ms`,
          }
      }
    }),
  }
  for (const run of flush.runs) {
    const node = nodeOf(recording, run.node)
    if (isUpdate(recording, run))
      details.updates.push({ seq: run.seq, node, duration: run.duration })
    else
      details.runs.push({
        seq: run.seq,
        node,
        duration: run.duration,
        self: run.self,
        changed: run.changed.length,
      })
  }
  return details
}

/** The warnings of one finished flush (computed once, when it ends). */
export function warningsOf(
  flush: Pick<FlushRecord, 'writes' | 'runs' | 'duration'>,
  nodes: Record<string, RecordedNode>,
  /** Effects that ran more than `MANY_RUNS` times, if already counted. */
  many?: ReadonlyMap<string, number>,
): Warning[] {
  const warnings: Warning[] = []
  const writes = new Map<string, number>()
  for (const write of flush.writes) {
    writes.set(write.node, (writes.get(write.node) ?? 0) + 1)
    if (write.byRender && write.by)
      warnings.push({ kind: 'render-write', node: write.node, by: write.by })
  }
  for (const [node, count] of writes)
    if (count > 1) warnings.push({ kind: 'repeated-write', node, count })
  let runs = many
  if (!runs) {
    const counts = new Map<string, number>()
    for (const run of flush.runs)
      if (run.effect || nodes[run.node]?.kind === 'effect')
        counts.set(run.node, (counts.get(run.node) ?? 0) + 1)
    runs = counts
  }
  for (const [node, count] of runs)
    if (count > MANY_RUNS) warnings.push({ kind: 'many-runs', node, count })
  if (flush.duration > SLOW_FLUSH_MS)
    warnings.push({ kind: 'slow', duration: flush.duration })
  return warnings
}

function findFlush(
  recording: Recording,
  id: number,
): { flush: FlushRecord; index: number } | undefined {
  // Flush ids increase; dropped flushes shift the start.
  const first = recording.flushes[0]
  if (!first) return undefined
  const guess = id - first.id
  const at = recording.flushes[guess]
  if (at?.id === id) return { flush: at, index: guess }
  const index = recording.flushes.findIndex((flush) => flush.id === id)
  const flush = recording.flushes[index]
  return flush ? { flush, index } : undefined
}

export function flushById(
  recording: Recording,
  id: number,
): FlushRecord | undefined {
  return findFlush(recording, id)?.flush
}

/**
 * The last record of `node` before `bound`, searching back from flush index
 * `from`: a write for a signal, a run for a computed.
 */
function lastBefore<T extends WriteRecord | RunRecord>(
  recording: Recording,
  from: number,
  bound: number,
  pick: (flush: FlushRecord) => readonly T[],
  node: string,
): { record: T; flush: FlushRecord } | undefined {
  for (let index = from; index >= 0; index--) {
    const flush = recording.flushes[index] as FlushRecord
    const records = pick(flush)
    for (let at = records.length - 1; at >= 0; at--) {
      const record = records[at] as T
      if (record.node === node && record.seq < bound) return { record, flush }
    }
  }
  return undefined
}

/**
 * "Why did this update?": the chain from the run `seq` in flush `flushId`
 * back to the writes that caused it. A changed signal links to its last write
 * before the run; a changed computed links to its last run before it, and on
 * from there. A node reached twice (a diamond) is shown once.
 */
export function chain(
  recording: Recording,
  flushId: number,
  seq: number,
): ChainStep | null {
  const found = findFlush(recording, flushId)
  if (!found) return null
  const run = found.flush.runs.find((record) => record.seq === seq)
  if (!run) return null
  const seen = new Set<number>()
  const step = (
    record: RunRecord,
    flush: FlushRecord,
    index: number,
  ): ChainStep => {
    seen.add(record.seq)
    const node = nodeOf(recording, record.node)
    const result: ChainStep = {
      kind: 'run',
      node,
      flush: flush.id,
      seq: record.seq,
      causes: [],
    }
    if (record.version !== undefined) {
      result.to = record.version
      result.from = record.version - 1
    }
    if (record.failed) result.failed = true
    for (const source of record.changed) {
      const sourceNode = nodeOf(recording, source)
      if (sourceNode.kind === 'computed') {
        const cause = lastBefore(
          recording,
          index,
          record.seq,
          (f) => f.runs,
          source,
        )
        if (!cause) {
          result.causes.push({
            kind: 'unknown',
            node: sourceNode,
            causes: [],
            note: 'evaluated before the recording started',
          })
          continue
        }
        if (seen.has(cause.record.seq)) {
          result.causes.push({
            kind: 'run',
            node: sourceNode,
            flush: cause.flush.id,
            seq: cause.record.seq,
            causes: [],
            repeat: true,
          })
          continue
        }
        const causeIndex = recording.flushes.indexOf(cause.flush)
        result.causes.push(step(cause.record, cause.flush, causeIndex))
        continue
      }
      const write = lastBefore(
        recording,
        index,
        record.seq,
        (f) => f.writes,
        source,
      )
      if (!write) {
        result.causes.push({
          kind: 'unknown',
          node: sourceNode,
          causes: [],
          note: 'written before the recording started',
        })
        continue
      }
      if (seen.has(write.record.seq)) {
        result.causes.push({
          kind: 'write',
          node: sourceNode,
          flush: write.flush.id,
          seq: write.record.seq,
          from: write.record.version - 1,
          to: write.record.version,
          causes: [],
          repeat: true,
        })
        continue
      }
      seen.add(write.record.seq)
      const cause: ChainStep = {
        kind: 'write',
        node: sourceNode,
        flush: write.flush.id,
        seq: write.record.seq,
        from: write.record.version - 1,
        to: write.record.version,
        trigger: write.flush.trigger,
        causes: [],
      }
      if (write.record.frame) cause.frame = write.record.frame
      if (write.record.by) cause.by = nodeOf(recording, write.record.by)
      result.causes.push(cause)
    }
    return result
  }
  return step(run, found.flush, found.index)
}

/** Run counts and times per computation, and every warning, from the data. */
export function report(recording: Recording, limit = 500): RecordingReport {
  const stats = new Map<string, ComputationStats>()
  const result: RecordingReport = {
    flushes: recording.flushes.length,
    writes: 0,
    runs: 0,
    updates: 0,
    dropped: recording.dropped,
    computations: [],
    components: [],
    repeatedWrites: [],
    renderWrites: [],
    manyRuns: [],
    slow: [],
  }
  for (const flush of recording.flushes) {
    result.writes += flush.writes.length
    result.runs += flush.runs.length
    for (const run of flush.runs) {
      if (isUpdate(recording, run)) result.updates++
      let entry = stats.get(run.node)
      if (!entry) {
        entry = {
          node: nodeOf(recording, run.node),
          runs: 0,
          total: 0,
          self: 0,
          average: 0,
          max: 0,
        }
        stats.set(run.node, entry)
      }
      entry.runs++
      entry.total += run.duration
      entry.self += run.self
      if (run.duration > entry.max) entry.max = run.duration
    }
    for (const warning of flush.warnings) {
      if (warning.kind === 'repeated-write')
        result.repeatedWrites.push({
          flush: flush.id,
          node: nodeOf(recording, warning.node),
          count: warning.count,
        })
      else if (warning.kind === 'render-write')
        result.renderWrites.push({
          flush: flush.id,
          node: nodeOf(recording, warning.node),
          by: nodeOf(recording, warning.by),
        })
      else if (warning.kind === 'many-runs')
        result.manyRuns.push({
          flush: flush.id,
          node: nodeOf(recording, warning.node),
          count: warning.count,
        })
      else result.slow.push({ flush: flush.id, duration: warning.duration })
    }
  }
  for (const entry of stats.values()) entry.average = entry.total / entry.runs
  result.computations = [...stats.values()]
    .sort((a, b) => b.total - a.total)
    .slice(0, limit)
  const components = new Map<string, ComponentStats & { owners: Set<string> }>()
  for (const entry of stats.values()) {
    const component = entry.node.component
    const name = component?.name ?? '(no component)'
    const key = `${name}\u0000${component?.loc ?? ''}`
    let group = components.get(key)
    if (!group) {
      group = {
        name,
        instances: 0,
        computations: 0,
        runs: 0,
        total: 0,
        self: 0,
        owners: new Set(),
      }
      if (component?.loc) group.loc = component.loc
      components.set(key, group)
    }
    if (component) group.owners.add(component.id)
    group.computations++
    group.runs += entry.runs
    group.total += entry.total
    group.self += entry.self
  }
  result.components = [...components.values()]
    .map(({ owners, ...group }) => ({ ...group, instances: owners.size }))
    .sort((a, b) => b.self - a.self)
    .slice(0, limit)
  return result
}

/** One bar of a flush's flame chart. */
export interface FlameBar {
  seq: number
  node: RecordedNode
  /** Milliseconds from the flush's start. */
  at: number
  duration: number
  self: number
  depth: number
  update: boolean
}

export interface Flame {
  flush: number
  /** The flush's wall time, recorder included, which the bars span. */
  span: number
  bars: FlameBar[]
  /** Runs left out (the shortest) to keep the chart drawable. */
  omitted: number
}

/**
 * A flush's runs as a flame chart: one row per nesting depth, each bar at
 * its start and as long as its duration. Bars keep the recorder's own time
 * in their positions (it ran between them) but not in their lengths.
 */
export function flame(
  recording: Recording,
  flushId: number,
  limit = 2000,
): Flame {
  const flush = flushById(recording, flushId)
  if (!flush) throw new Error(`gone: flush #${flushId}`)
  let runs = flush.runs
  let omitted = 0
  if (runs.length > limit) {
    const kept = new Set(
      [...runs].sort((a, b) => b.duration - a.duration).slice(0, limit),
    )
    runs = runs.filter((run) => kept.has(run))
    omitted = flush.runs.length - runs.length
  }
  return {
    flush: flush.id,
    span: Math.max(flush.end - flush.start, 0),
    omitted,
    bars: runs
      .map((run) => ({
        seq: run.seq,
        node: nodeOf(recording, run.node),
        at: Math.max(0, run.start - flush.start),
        duration: run.duration,
        self: run.self,
        depth: run.depth ?? 0,
        update: isUpdate(recording, run),
      }))
      .sort((a, b) => a.at - b.at),
  }
}

/** Every run of one computation in the recording, oldest first. */
export interface ComputationProfile {
  node: RecordedNode
  runs: Array<{
    flush: number
    seq: number
    duration: number
    self: number
    changed: number
    failed?: boolean
  }>
  total: number
  self: number
  max: number
}

export function profile(
  recording: Recording,
  nodeId: string,
): ComputationProfile {
  const result: ComputationProfile = {
    node: nodeOf(recording, nodeId),
    runs: [],
    total: 0,
    self: 0,
    max: 0,
  }
  for (const flush of recording.flushes)
    for (const run of flush.runs) {
      if (run.node !== nodeId) continue
      const entry: ComputationProfile['runs'][number] = {
        flush: flush.id,
        seq: run.seq,
        duration: run.duration,
        self: run.self,
        changed: run.changed.length,
      }
      if (run.failed) entry.failed = true
      result.runs.push(entry)
      result.total += run.duration
      result.self += run.self
      if (run.duration > result.max) result.max = run.duration
    }
  return result
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const num = (input: unknown, fallback = 0): number =>
  typeof input === 'number' && Number.isFinite(input) ? input : fallback
const str = (input: unknown): string | undefined =>
  typeof input === 'string' ? input : undefined

/** Shape checks for what crosses from the page (or a file) to the panel. */
export function parseFrame(input: unknown): StackFrame | undefined {
  if (!isRecord(input) || typeof input.url !== 'string') return undefined
  const result: StackFrame = {
    url: input.url,
    line: num(input.line),
    column: num(input.column),
  }
  const fn = str(input.fn)
  if (fn) result.fn = fn
  return result
}

export function parseRecordedNode(raw: unknown): RecordedNode | null {
  if (!isRecord(raw) || typeof raw.id !== 'string') return null
  const kind =
    raw.kind === 'computed' || raw.kind === 'effect' ? raw.kind : 'state'
  const node: RecordedNode = { id: raw.id, kind, name: str(raw.name) ?? raw.id }
  if (raw.tier === 'render' || raw.tier === 'user') node.tier = raw.tier
  const loc = str(raw.loc)
  if (loc) node.loc = loc
  if (isRecord(raw.component) && typeof raw.component.id === 'string') {
    node.component = {
      id: raw.component.id,
      name: str(raw.component.name) ?? '?',
    }
    const componentLoc = str(raw.component.loc)
    if (componentLoc) node.component.loc = componentLoc
  }
  if (isRecord(raw.binding)) {
    const b = raw.binding
    const bindingKind =
      b.kind === 'attribute' || b.kind === 'text' || b.kind === 'event'
        ? b.kind
        : 'child'
    node.binding = { target: str(b.target) ?? '?', kind: bindingKind }
    const name = str(b.name)
    if (name) node.binding.name = name
    const element = str(b.element)
    if (element) node.binding.element = element
  }
  return node
}

export function parseTrigger(input: unknown): Trigger {
  const trigger = isRecord(input) ? input : {}
  const kind =
    trigger.kind === 'event' ||
    trigger.kind === 'write' ||
    trigger.kind === 'mount'
      ? trigger.kind
      : 'unknown'
  const result: Trigger = { kind, text: str(trigger.text) ?? '' }
  const loc = str(trigger.loc)
  if (loc) result.loc = loc
  const frame = parseFrame(trigger.frame)
  if (frame) result.frame = frame
  return result
}

/**
 * Checks a recording read from a file before the panel uses it; returns null
 * when it is not one. Fields are copied, never trusted as a whole.
 */
export function parseRecording(value: unknown): Recording | null {
  if (
    !isRecord(value) ||
    value.format !== RECORDING_FORMAT ||
    value.version !== RECORDING_VERSION ||
    !Array.isArray(value.flushes) ||
    !isRecord(value.nodes)
  )
    return null
  const nodes: Record<string, RecordedNode> = {}
  for (const [id, raw] of Object.entries(value.nodes)) {
    const node = parseRecordedNode(isRecord(raw) ? { ...raw, id } : null)
    if (node) nodes[id] = node
  }
  const flushes: FlushRecord[] = []
  for (const raw of value.flushes) {
    if (!isRecord(raw)) continue
    const id = num(raw.id, -1)
    if (id < 0) continue
    const parsedTrigger = parseTrigger(raw.trigger)
    const writes: WriteRecord[] = []
    for (const w of Array.isArray(raw.writes) ? raw.writes : []) {
      if (!isRecord(w) || typeof w.node !== 'string') continue
      const write: WriteRecord = {
        seq: num(w.seq),
        node: w.node,
        version: num(w.version),
        time: num(w.time),
        flush: id,
      }
      const by = str(w.by)
      if (by) write.by = by
      if (w.byRender === true) write.byRender = true
      const writeFrame = parseFrame(w.frame)
      if (writeFrame) write.frame = writeFrame
      if (w.value !== undefined) write.value = parsePreview(w.value)
      if (w.previous !== undefined) write.previous = parsePreview(w.previous)
      writes.push(write)
    }
    const runs: RunRecord[] = []
    for (const r of Array.isArray(raw.runs) ? raw.runs : []) {
      if (!isRecord(r) || typeof r.node !== 'string') continue
      const run: RunRecord = {
        seq: num(r.seq),
        node: r.node,
        flush: id,
        start: num(r.start),
        duration: num(r.duration),
        self: num(r.self),
        changed: Array.isArray(r.changed)
          ? r.changed.filter((item): item is string => typeof item === 'string')
          : [],
      }
      if (typeof r.version === 'number') run.version = r.version
      if (r.failed === true) run.failed = true
      if (r.effect === true) run.effect = true
      if (r.update === true) run.update = true
      if (typeof r.depth === 'number' && r.depth > 0) run.depth = r.depth
      runs.push(run)
    }
    const flush: FlushRecord = {
      id,
      start: num(raw.start),
      end: num(raw.end),
      duration: num(raw.duration),
      overhead: num(raw.overhead),
      trigger: parsedTrigger,
      writes,
      runs,
      warnings: [],
    }
    flush.warnings = warningsOf(flush, nodes)
    flushes.push(flush)
  }
  const options = isRecord(value.options) ? value.options : {}
  const recording: Recording = {
    format: RECORDING_FORMAT,
    version: RECORDING_VERSION,
    options: {
      stacks: options.stacks === true,
      highlight: options.highlight === true,
      measure: options.measure === true,
      limit: num(options.limit, DEFAULT_RECORD_OPTIONS.limit),
    },
    started: num(value.started),
    nodes,
    flushes,
    dropped: num(value.dropped),
  }
  if (typeof value.stopped === 'number') recording.stopped = value.stopped
  return recording
}

/**
 * Checks a value preview from a file or the page. Recordings keep shallow
 * previews (no entries); deeper ones are cut to that.
 */
export function parsePreview(value: unknown): Preview {
  if (!isRecord(value) || typeof value.t !== 'string')
    return { t: 'unreadable', reason: 'invalid preview' }
  switch (value.t) {
    case 'undefined':
    case 'null':
    case 'cycle':
      return { t: value.t }
    case 'boolean':
      return { t: 'boolean', v: value.v === true }
    case 'number':
    case 'bigint':
    case 'symbol':
      return { t: value.t, v: String(value.v) }
    case 'string': {
      const result: Preview = { t: 'string', v: String(value.v) }
      if (typeof value.length === 'number') result.length = value.length
      return result
    }
    case 'function':
      return {
        t: 'function',
        name: str(value.name) ?? '',
        handle: str(value.handle) ?? '',
      }
    case 'object': {
      const result: Preview = {
        t: 'object',
        class: str(value.class) ?? 'Object',
        handle: str(value.handle) ?? '',
      }
      const summary = str(value.summary)
      if (summary !== undefined) result.summary = summary
      if (typeof value.size === 'number') result.size = value.size
      return result
    }
    default:
      return { t: 'unreadable', reason: str(value.reason) ?? 'unreadable' }
  }
}

// Time travel ---------------------------------------------------------------

/** One recorded write, as a point the page can be put back to. */
export interface TravelPoint {
  seq: number
  flush: number
  node: RecordedNode
  value?: Preview
}

/** A signal's value at a point of the recording. */
export interface TravelEntry {
  node: RecordedNode
  /** Unknown when the runtime did not report the value before a write. */
  value?: Preview
  /** The write that set it, at or before the point; none: as it was before. */
  seq?: number
  /** Writes to it up to the point. */
  writes: number
}

/** Every write of the recording, oldest first (the last `limit`). */
export function travelPoints(
  recording: Recording,
  limit = 5000,
): { total: number; points: TravelPoint[] } {
  const points: TravelPoint[] = []
  for (const flush of recording.flushes)
    for (const write of flush.writes) {
      const point: TravelPoint = {
        seq: write.seq,
        flush: flush.id,
        node: nodeOf(recording, write.node),
      }
      if (write.value) point.value = write.value
      points.push(point)
    }
  return { total: points.length, points: points.slice(-limit) }
}

/**
 * The value of every signal the recording wrote, right after write `seq`
 * (0: before the first write): its last write at or before `seq`, or, if it
 * was first written later, the value that first write replaced.
 */
export function stateAt(recording: Recording, seq: number): TravelEntry[] {
  const entries = new Map<string, TravelEntry>()
  for (const flush of recording.flushes)
    for (const write of flush.writes) {
      let entry = entries.get(write.node)
      if (!entry) {
        entry = { node: nodeOf(recording, write.node), writes: 0 }
        if (write.seq > seq && write.previous) entry.value = write.previous
        entries.set(write.node, entry)
      }
      if (write.seq > seq) continue
      entry.writes++
      entry.seq = write.seq
      if (write.value) entry.value = write.value
      else delete entry.value
    }
  return [...entries.values()]
}

// Stack frames --------------------------------------------------------------

const LOCATION = /^(.*):(\d+):(\d+)$/

/** One line of a V8 (`at fn (url:1:2)`) or Gecko/WebKit (`fn@url:1:2`) stack. */
function parseStackLine(text: string): StackFrame | null {
  let line = text.trim()
  if (line.startsWith('at ')) line = line.slice(3)
  let fn: string | undefined
  let location = line
  const open = line.lastIndexOf(' (')
  if (line.endsWith(')') && open !== -1) {
    fn = line.slice(0, open)
    location = line.slice(open + 2, -1)
  } else {
    const at = line.indexOf('@')
    if (at !== -1 && !line.startsWith('/')) {
      fn = line.slice(0, at)
      location = line.slice(at + 1)
    }
  }
  const match = LOCATION.exec(location)
  if (!match) return null
  const frame: StackFrame = {
    url: match[1] as string,
    line: Number(match[2]),
    column: Number(match[3]),
  }
  const name = fn?.replace(/^async\s+/, '').trim()
  if (name) frame.fn = name
  return frame
}

/** Frames of Benos itself, the agent, and bundled dependencies. */
const INTERNAL =
  /^node:|\/node_modules\/|\/\.vite\/deps\/|\/packages\/(?:core|dom|async|query|forms|router|devtools|primitives|pixel)\/(?:src|dist)\/|^(?:chrome|moz|safari-web)-extension:/

export function parseStack(stack: string | undefined): StackFrame[] {
  if (!stack) return []
  const frames: StackFrame[] = []
  for (const line of stack.split('\n')) {
    const frame = parseStackLine(line)
    if (frame) frames.push(frame)
  }
  return frames
}

/** The first frame that is not Benos, the agent, or a dependency. */
export function userFrame(
  frames: readonly StackFrame[],
): StackFrame | undefined {
  return frames.find((frame) => !INTERNAL.test(frame.url))
}

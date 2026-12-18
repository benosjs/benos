/**
 * A recording as plain JSON (docs/architecture/devtools.md, section 6.2), and
 * the functions that answer questions about it. The agent builds a recording
 * from the hook's activity; the panel can open a saved one and ask the same
 * questions without a page, so nothing here touches the DOM or the kernel.
 */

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

export interface ComputationStats {
  node: RecordedNode
  runs: number
  total: number
  self: number
  average: number
  max: number
}

export interface RecordingReport {
  flushes: number
  writes: number
  runs: number
  updates: number
  dropped: number
  computations: ComputationStats[]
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
  // Only an effect can update the DOM; skip the node lookup for the rest.
  if (run.update === false || !run.effect) return false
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

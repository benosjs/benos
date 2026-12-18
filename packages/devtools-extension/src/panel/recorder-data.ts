import {
  parsePreview,
  parseFrame,
  parseRecordedNode,
  parseTrigger,
  type ChainStep,
  type ComponentStats,
  type ComputationProfile,
  type ComputationStats,
  type Flame,
  type FlushDetails,
  type FlushSummary,
  type Leak,
  type RecordOptions,
  type RecordedNode,
  type RecordingReport,
  type TravelEntry,
  type TravelPoint,
} from '@benosjs/devtools'

/**
 * Shape checks for the recorder's answers, as data.ts does for the
 * Inspector's: the page may answer in the agent's place.
 */

type Record_ = Record<string, unknown>

function isRecord(value: unknown): value is Record_ {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function list<T>(value: unknown, item: (entry: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return []
  const result: T[] = []
  for (const entry of value) {
    const checked = item(entry)
    if (checked !== null) result.push(checked)
  }
  return result
}

function node(value: unknown): RecordedNode {
  return parseRecordedNode(value) ?? { id: '?', kind: 'state', name: 'unknown' }
}

export function flushSummary(value: unknown): FlushSummary | null {
  if (!isRecord(value) || typeof value.id !== 'number') return null
  return {
    id: value.id,
    start: num(value.start),
    duration: num(value.duration),
    overhead: num(value.overhead),
    trigger: parseTrigger(value.trigger),
    writes: num(value.writes),
    runs: num(value.runs),
    updates: num(value.updates),
    warnings: num(value.warnings),
  }
}

export function flushPage(value: unknown): {
  total: number
  flushes: FlushSummary[]
} {
  if (!isRecord(value)) return { total: 0, flushes: [] }
  const flushes = list(value.flushes, flushSummary)
  return { total: Math.max(num(value.total), flushes.length), flushes }
}

/** The `record.flush` event: new summaries, and how many were not sent. */
export function flushEvent(value: unknown): {
  flushes: FlushSummary[]
  dropped: number
} {
  if (!isRecord(value)) return { flushes: [], dropped: 0 }
  return {
    flushes: list(value.flushes, flushSummary),
    dropped: num(value.dropped),
  }
}

export interface RecorderStatus {
  recording: boolean
  flushes: number
  dropped: number
  options: RecordOptions | null
}

export function status(value: unknown): RecorderStatus {
  if (!isRecord(value))
    return { recording: false, flushes: 0, dropped: 0, options: null }
  const options = isRecord(value.options) ? value.options : null
  return {
    recording: value.recording === true,
    flushes: num(value.flushes),
    dropped: num(value.dropped),
    options: options
      ? {
          stacks: options.stacks === true,
          highlight: options.highlight === true,
          measure: options.measure === true,
          limit: num(options.limit),
        }
      : null,
  }
}

const WARNINGS = new Set([
  'repeated-write',
  'render-write',
  'many-runs',
  'slow',
])

export function flushDetails(value: unknown): FlushDetails | null {
  if (!isRecord(value)) return null
  const summary = flushSummary(value.summary)
  if (!summary) return null
  return {
    summary,
    writes: list(value.writes, (entry) => {
      if (!isRecord(entry)) return null
      const write: FlushDetails['writes'][number] = {
        seq: num(entry.seq),
        node: node(entry.node),
        from: num(entry.from),
        to: num(entry.to),
      }
      const frame = parseFrame(entry.frame)
      if (frame) write.frame = frame
      if (isRecord(entry.by)) write.by = node(entry.by)
      return write
    }),
    updates: list(value.updates, (entry) =>
      isRecord(entry)
        ? {
            seq: num(entry.seq),
            node: node(entry.node),
            duration: num(entry.duration),
          }
        : null,
    ),
    runs: list(value.runs, (entry) =>
      isRecord(entry)
        ? {
            seq: num(entry.seq),
            node: node(entry.node),
            duration: num(entry.duration),
            self: num(entry.self),
            changed: num(entry.changed),
          }
        : null,
    ),
    warnings: list(value.warnings, (entry) => {
      if (!isRecord(entry) || !WARNINGS.has(String(entry.kind))) return null
      const warning: FlushDetails['warnings'][number] = {
        kind: entry.kind as FlushDetails['warnings'][number]['kind'],
        text: typeof entry.text === 'string' ? entry.text : '',
      }
      if (isRecord(entry.node)) warning.node = node(entry.node)
      return warning
    }),
  }
}

export function chainStep(value: unknown, depth = 0): ChainStep | null {
  if (!isRecord(value) || depth > 200) return null
  const kind =
    value.kind === 'run' || value.kind === 'write' ? value.kind : 'unknown'
  const step: ChainStep = {
    kind,
    node: node(value.node),
    causes: list(value.causes, (cause) => chainStep(cause, depth + 1)),
  }
  if (typeof value.flush === 'number') step.flush = value.flush
  if (typeof value.seq === 'number') step.seq = value.seq
  if (typeof value.from === 'number') step.from = value.from
  if (typeof value.to === 'number') step.to = value.to
  const frame = parseFrame(value.frame)
  if (frame) step.frame = frame
  if (isRecord(value.trigger)) step.trigger = parseTrigger(value.trigger)
  if (isRecord(value.by)) step.by = node(value.by)
  if (value.repeat === true) step.repeat = true
  if (value.failed === true) step.failed = true
  if (typeof value.note === 'string') step.note = value.note
  return step
}

function stats(value: unknown): ComputationStats | null {
  if (!isRecord(value)) return null
  return {
    node: node(value.node),
    runs: num(value.runs),
    total: num(value.total),
    self: num(value.self),
    average: num(value.average),
    max: num(value.max),
  }
}

function componentStats(value: unknown): ComponentStats | null {
  if (!isRecord(value) || typeof value.name !== 'string') return null
  const result: ComponentStats = {
    name: value.name,
    instances: num(value.instances),
    computations: num(value.computations),
    runs: num(value.runs),
    total: num(value.total),
    self: num(value.self),
  }
  if (typeof value.loc === 'string') result.loc = value.loc
  return result
}

export function flameChart(value: unknown): Flame | null {
  if (!isRecord(value) || typeof value.flush !== 'number') return null
  return {
    flush: value.flush,
    span: num(value.span),
    omitted: num(value.omitted),
    bars: list(value.bars, (entry) =>
      isRecord(entry) && typeof entry.seq === 'number' && isRecord(entry.node)
        ? {
            seq: num(entry.seq),
            node: node(entry.node),
            at: num(entry.at),
            duration: num(entry.duration),
            self: num(entry.self),
            depth: Math.min(64, Math.max(0, Math.floor(num(entry.depth)))),
            update: entry.update === true,
          }
        : null,
    ),
  }
}

export function computationProfile(value: unknown): ComputationProfile | null {
  if (!isRecord(value)) return null
  return {
    node: node(value.node),
    total: num(value.total),
    self: num(value.self),
    max: num(value.max),
    runs: list(value.runs, (entry) => {
      if (!isRecord(entry)) return null
      const run: ComputationProfile['runs'][number] = {
        flush: num(entry.flush),
        seq: num(entry.seq),
        duration: num(entry.duration),
        self: num(entry.self),
        changed: num(entry.changed),
      }
      if (entry.failed === true) run.failed = true
      return run
    }),
  }
}

function leak(value: unknown): Leak | null {
  if (!isRecord(value) || typeof value.owner !== 'string') return null
  const result: Leak = {
    kind: value.kind === 'host' ? 'host' : 'root',
    owner: value.owner,
    name: typeof value.name === 'string' ? value.name : 'root',
    effects: num(value.effects),
  }
  const frame = parseFrame(value.frame)
  if (frame) result.frame = frame
  return result
}

export type FullReport = RecordingReport & { leaks: Leak[] }

export function fullReport(value: unknown): FullReport | null {
  if (!isRecord(value)) return null
  return {
    flushes: num(value.flushes),
    writes: num(value.writes),
    runs: num(value.runs),
    updates: num(value.updates),
    dropped: num(value.dropped),
    computations: list(value.computations, stats),
    components: list(value.components, componentStats),
    repeatedWrites: list(value.repeatedWrites, (entry) =>
      isRecord(entry)
        ? {
            flush: num(entry.flush),
            node: node(entry.node),
            count: num(entry.count),
          }
        : null,
    ),
    renderWrites: list(value.renderWrites, (entry) =>
      isRecord(entry)
        ? {
            flush: num(entry.flush),
            node: node(entry.node),
            by: node(entry.by),
          }
        : null,
    ),
    manyRuns: list(value.manyRuns, (entry) =>
      isRecord(entry)
        ? {
            flush: num(entry.flush),
            node: node(entry.node),
            count: num(entry.count),
          }
        : null,
    ),
    slow: list(value.slow, (entry) =>
      isRecord(entry)
        ? { flush: num(entry.flush), duration: num(entry.duration) }
        : null,
    ),
    leaks: list(value.leaks, leak),
  }
}

export function resolved(
  value: unknown,
): { source: string; line: number; column: number } | null {
  if (!isRecord(value) || typeof value.source !== 'string') return null
  return {
    source: value.source,
    line: num(value.line),
    column: num(value.column),
  }
}

export function travelPoints(value: unknown): TravelPoint[] {
  if (!isRecord(value)) return []
  return list(value.points, (entry) => {
    if (!isRecord(entry) || typeof entry.seq !== 'number') return null
    const point: TravelPoint = {
      seq: entry.seq,
      flush: num(entry.flush),
      node: node(entry.node),
    }
    if (entry.value !== undefined) point.value = parsePreview(entry.value)
    return point
  })
}

export function travelEntries(value: unknown): TravelEntry[] {
  return list(value, (entry) => {
    if (!isRecord(entry) || !isRecord(entry.node)) return null
    const result: TravelEntry = {
      node: node(entry.node),
      writes: num(entry.writes),
    }
    if (entry.value !== undefined) result.value = parsePreview(entry.value)
    if (typeof entry.seq === 'number') result.seq = entry.seq
    return result
  })
}

export interface TravelStatus {
  travelling: boolean
  at: number | null
}

export function travelStatus(value: unknown): TravelStatus {
  if (!isRecord(value)) return { travelling: false, at: null }
  return {
    travelling: value.travelling === true,
    at: typeof value.at === 'number' ? value.at : null,
  }
}

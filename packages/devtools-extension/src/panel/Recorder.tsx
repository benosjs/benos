import { batch, onCleanup, signal, type Signal } from '@benosjs/core'
import { For, Show } from '@benosjs/dom'
import {
  chain,
  flame as localFlame,
  flushDetails as localFlushDetails,
  parseRecording,
  profile as localProfile,
  report as localReport,
  stateAt as localStateAt,
  summarize,
  travelPoints as localTravelPoints,
  type ChainStep,
  type ComputationProfile,
  type Flame,
  type TravelEntry,
  type TravelPoint,
  type FlushDetails,
  type FlushSummary,
  type RecordedNode,
  type Recording,
  type StackFrame,
} from '@benosjs/devtools'
import type { PanelConnection } from '../connection.js'
import { cx, errorMessage, previewClass, shortText } from './format.js'
import type { Inspector } from './inspector.js'
import * as data from './recorder-data.js'
import type {
  FullReport,
  RecorderStatus,
  TravelStatus,
} from './recorder-data.js'

/** Flush summaries kept in the panel's table (the agent keeps more). */
export const TABLE_LIMIT = 5000

export interface ResolvedLine {
  state: 'pending' | 'done' | 'failed'
  text: string
}

export interface RecorderModel {
  readonly status: Signal<RecorderStatus>
  readonly flushes: Signal<readonly FlushSummary[]>
  readonly started: Signal<number | null>
  readonly stacks: Signal<boolean>
  readonly highlight: Signal<boolean>
  readonly measure: Signal<boolean>
  readonly selected: Signal<number | null>
  readonly details: Signal<FlushDetails | null>
  readonly why: Signal<{ seq: number; step: ChainStep } | null>
  /** The selected flush's flame chart. */
  readonly flame: Signal<Flame | null>
  /** Every run of one computation, opened from the report. */
  readonly profile: Signal<ComputationProfile | null>
  readonly report: Signal<FullReport | null>
  readonly showReport: Signal<boolean>
  /** Time travel: the recorded writes, the chosen point, its state. */
  readonly showTravel: Signal<boolean>
  readonly points: Signal<readonly TravelPoint[]>
  /** Index into the points: 0 is before the first write, i after write i. */
  readonly point: Signal<number>
  readonly state: Signal<readonly TravelEntry[]>
  readonly travel: Signal<TravelStatus>
  /** A recording opened from a file; the views read it instead of the page. */
  readonly imported: Signal<Recording | null>
  readonly error: Signal<string | null>
  readonly dropped: Signal<number>
  start(): Promise<void>
  stop(): Promise<void>
  clear(): Promise<void>
  select(id: number): Promise<void>
  explain(seq: number): Promise<void>
  loadReport(): Promise<void>
  loadProfile(node: string): Promise<void>
  openTravel(): Promise<void>
  choose(index: number): Promise<void>
  /** Explicit action: puts the page at the chosen point. */
  applyTravel(): Promise<void>
  /** Explicit action: writes the present values back. */
  present(): Promise<void>
  exportRecording(): Promise<Recording | null>
  open(text: string): boolean
  closeImport(): void
  resolve(frame: StackFrame): Signal<ResolvedLine>
  dispose(): void
}

export function createRecorder(connection: PanelConnection): RecorderModel {
  const status = signal<RecorderStatus>({
    recording: false,
    flushes: 0,
    dropped: 0,
    options: null,
  })
  const flushes = signal<readonly FlushSummary[]>([])
  const started = signal<number | null>(null)
  const stacks = signal(false)
  const highlight = signal(false)
  const measure = signal(false)
  const selected = signal<number | null>(null)
  const details = signal<FlushDetails | null>(null)
  const why = signal<{ seq: number; step: ChainStep } | null>(null)
  const flame = signal<Flame | null>(null)
  const profile = signal<ComputationProfile | null>(null)
  const report = signal<FullReport | null>(null)
  const showReport = signal(false)
  const imported = signal<Recording | null>(null)
  const showTravel = signal(false)
  const points = signal<readonly TravelPoint[]>([])
  const point = signal(0)
  const state = signal<readonly TravelEntry[]>([])
  const travel = signal<TravelStatus>({ travelling: false, at: null })
  const seqAt = (index: number): number =>
    index <= 0 ? 0 : (points()[index - 1]?.seq ?? 0)
  const error = signal<string | null>(null)
  const dropped = signal(0)
  const frames = new Map<string, Signal<ResolvedLine>>()
  let seq = 0

  const guard = async (work: () => Promise<void>): Promise<void> => {
    try {
      error.set(null)
      await work()
    } catch (failure) {
      error.set(errorMessage(failure))
    }
  }

  const append = (next: readonly FlushSummary[], lost: number): void => {
    if (imported()) return
    const all = [...flushes(), ...next]
    const over = all.length - TABLE_LIMIT
    batch(() => {
      flushes.set(over > 0 ? all.slice(over) : all)
      if (over > 0 || lost) dropped.set(dropped() + Math.max(0, over) + lost)
      if (started() === null && next[0]) started.set(next[0].start)
    })
  }

  const unsubscribe = connection.onEvent((name, payload) => {
    if (name === 'record.flush') {
      const event = data.flushEvent(payload)
      append(event.flushes, event.dropped)
    } else if (name === 'record.state') status.set(data.status(payload))
    else if (name === 'travel.state') travel.set(data.travelStatus(payload))
  })

  void guard(async () => {
    status.set(data.status(await connection.request('record.status')))
    connection
      .request('travel.status')
      .then((value) => travel.set(data.travelStatus(value)))
      .catch(() => undefined)
    const page = data.flushPage(
      await connection.request('record.flushes', {
        offset: 0,
        limit: TABLE_LIMIT,
      }),
    )
    if (!imported()) {
      flushes.set(page.flushes)
      if (page.flushes[0]) started.set(page.flushes[0].start)
    }
  })

  const reset = (): void =>
    batch(() => {
      flushes.set([])
      selected.set(null)
      details.set(null)
      why.set(null)
      flame.set(null)
      profile.set(null)
      report.set(null)
      dropped.set(0)
      started.set(null)
    })

  const model: RecorderModel = {
    status,
    flushes,
    started,
    stacks,
    highlight,
    measure,
    selected,
    details,
    why,
    flame,
    profile,
    report,
    showReport,
    showTravel,
    points,
    point,
    state,
    travel,
    imported,
    error,
    dropped,
    start: () =>
      guard(async () => {
        model.closeImport()
        reset()
        const result = (await connection.request('record.start', {
          stacks: stacks(),
          highlight: highlight(),
          measure: measure(),
        })) as { started?: unknown } | null
        if (typeof result?.started === 'number') started.set(result.started)
        status.set(data.status(await connection.request('record.status')))
      }),
    stop: () =>
      guard(async () => {
        await connection.request('record.stop')
        status.set(data.status(await connection.request('record.status')))
      }),
    clear: () =>
      guard(async () => {
        model.closeImport()
        await connection.request('record.clear')
        reset()
        status.set(data.status(await connection.request('record.status')))
      }),
    select: (id) =>
      guard(async () => {
        const ticket = ++seq
        batch(() => {
          selected.set(id)
          why.set(null)
          flame.set(null)
          showReport.set(false)
          showTravel.set(false)
        })
        const local = imported()
        const result = local
          ? localFlushDetails(local, id)
          : data.flushDetails(
              await connection.request('record.flush', { flush: id }),
            )
        if (ticket === seq) details.set(result)
        const chart = local
          ? localFlame(local, id)
          : data.flameChart(
              await connection.request('record.flame', { flush: id }),
            )
        if (ticket === seq) flame.set(chart)
      }),
    explain: (runSeq) =>
      guard(async () => {
        const flush = details()?.summary.id ?? selected()
        if (flush === null) return
        const local = imported()
        const step = local
          ? chain(local, flush, runSeq)
          : data.chainStep(
              await connection.request('record.chain', { flush, seq: runSeq }),
            )
        why.set(step ? { seq: runSeq, step } : null)
      }),
    loadReport: () =>
      guard(async () => {
        batch(() => {
          showReport.set(true)
          showTravel.set(false)
        })
        const local = imported()
        report.set(
          local
            ? { ...localReport(local), leaks: [] }
            : data.fullReport(await connection.request('record.report')),
        )
      }),
    openTravel: () =>
      guard(async () => {
        batch(() => {
          showTravel.set(true)
          showReport.set(false)
        })
        const local = imported()
        const next = local
          ? localTravelPoints(local).points
          : data.travelPoints(await connection.request('travel.points'))
        points.set(next)
        const at = travel().at
        const index =
          at === null ? next.length : next.findIndex((p) => p.seq === at) + 1
        await model.choose(Math.max(0, index))
      }),
    choose: (index) =>
      guard(async () => {
        const clamped = Math.max(0, Math.min(points().length, index))
        point.set(clamped)
        const seq = seqAt(clamped)
        const local = imported()
        const entries = local
          ? localStateAt(local, seq)
          : data.travelEntries(
              await connection.request('travel.state', { seq }),
            )
        if (point() === clamped) state.set(entries)
      }),
    applyTravel: () =>
      guard(async () => {
        if (imported()) return
        await connection.request('travel.apply', { seq: seqAt(point()) })
        travel.set(data.travelStatus(await connection.request('travel.status')))
        status.set(data.status(await connection.request('record.status')))
      }),
    present: () =>
      guard(async () => {
        await connection.request('travel.present')
        travel.set(data.travelStatus(await connection.request('travel.status')))
      }),
    loadProfile: (node) =>
      guard(async () => {
        const local = imported()
        profile.set(
          local
            ? localProfile(local, node)
            : data.computationProfile(
                await connection.request('record.profile', { node }),
              ),
        )
      }),
    async exportRecording() {
      const local = imported()
      if (local) return local
      return parseRecording(await connection.request('record.export'))
    },
    open(text) {
      let parsed: Recording | null
      try {
        parsed = parseRecording(JSON.parse(text))
      } catch {
        parsed = null
      }
      if (!parsed) {
        error.set('This file is not a Benos recording.')
        return false
      }
      const recording = parsed
      batch(() => {
        reset()
        error.set(null)
        imported.set(recording)
        flushes.set(
          recording.flushes.map((flush) => summarize(recording, flush)),
        )
        started.set(recording.started)
        dropped.set(recording.dropped)
      })
      return true
    },
    closeImport() {
      if (!imported()) return
      batch(() => {
        imported.set(null)
        reset()
      })
      void guard(async () => {
        const page = data.flushPage(
          await connection.request('record.flushes', {
            offset: 0,
            limit: TABLE_LIMIT,
          }),
        )
        flushes.set(page.flushes)
      })
    },
    resolve(frame) {
      const key = `${frame.url}:${frame.line}:${frame.column}`
      const existing = frames.get(key)
      if (existing) return existing
      const line = signal<ResolvedLine>({ state: 'pending', text: '…' })
      frames.set(key, line)
      connection
        .request('source.resolve', frame)
        .then((value) => {
          const found = data.resolved(value)
          line.set(
            found
              ? {
                  state: 'done',
                  text: `${found.source}:${found.line}:${found.column}`,
                }
              : { state: 'failed', text: 'No source map' },
          )
        })
        .catch((failure: unknown) =>
          line.set({ state: 'failed', text: errorMessage(failure) }),
        )
      return line
    },
    dispose() {
      unsubscribe()
    },
  }
  return model
}

export function ms(value: number): string {
  return value >= 10 ? `${value.toFixed(1)} ms` : `${value.toFixed(2)} ms`
}

export function frameText(frame: StackFrame): string {
  let file = frame.url
  try {
    const url = new URL(frame.url)
    file = url.pathname
  } catch {
    // A path, as Node prints them.
  }
  return `${frame.fn ? `${frame.fn} ` : ''}${file}:${frame.line}:${frame.column}`
}

function bindingText(node: RecordedNode): string {
  const binding = node.binding
  if (!binding) return node.name
  return `${binding.target} ${binding.kind === 'attribute' ? (binding.name ?? 'attribute') : binding.kind}`
}

/** The Recorder tab. */
export function RecorderView(props: {
  connection: PanelConnection
  inspector: Inspector
}) {
  const model = createRecorder(props.connection)
  onCleanup(() => model.dispose())
  const time = (start: number): string => {
    const origin = model.started()
    return origin === null ? '' : `${((start - origin) / 1000).toFixed(3)} s`
  }
  let fileInput: HTMLInputElement | undefined
  const save = async (): Promise<void> => {
    const recording = await model.exportRecording()
    if (!recording) {
      model.error.set('Nothing recorded yet.')
      return
    }
    const blob = new Blob([JSON.stringify(recording)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `benos-recording-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const open = async (file: File | undefined): Promise<void> => {
    if (file) model.open(await file.text())
  }
  return (
    <div class="recorder">
      <div class="toolbar" role="toolbar" aria-label="Recorder tools">
        <button
          type="button"
          class={cx('tool', 'record-button', model.status().recording && 'on')}
          aria-pressed={model.status().recording}
          aria-label={
            model.status().recording ? 'Stop recording' : 'Start recording'
          }
          title={
            model.status().recording ? 'Stop recording' : 'Start recording'
          }
          onClick={() =>
            void (model.status().recording ? model.stop() : model.start())
          }
        >
          <span class="record-dot" aria-hidden="true" />
        </button>
        <label class="check" title="Capture a stack for every write">
          <input
            type="checkbox"
            checked={model.stacks()}
            disabled={model.status().recording}
            onChange={(event) => model.stacks.set(event.currentTarget.checked)}
          />
          Stacks
        </label>
        <label class="check" title="Flash elements on the page as they update">
          <input
            type="checkbox"
            checked={model.highlight()}
            disabled={model.status().recording}
            onChange={(event) =>
              model.highlight.set(event.currentTarget.checked)
            }
          />
          Highlight updates
        </label>
        <label
          class="check"
          title="Also add each flush to the Performance panel's timeline"
        >
          <input
            type="checkbox"
            checked={model.measure()}
            disabled={model.status().recording}
            onChange={(event) => model.measure.set(event.currentTarget.checked)}
          />
          Performance track
        </label>
        <span class="divider" aria-hidden="true" />
        <button
          type="button"
          class="action small"
          onClick={() => void model.clear()}
        >
          Clear
        </button>
        <button type="button" class="action small" onClick={() => void save()}>
          Save
        </button>
        <button
          type="button"
          class="action small"
          onClick={() => fileInput?.click()}
        >
          Open…
        </button>
        <input
          ref={(element: HTMLInputElement) => {
            fileInput = element
          }}
          type="file"
          accept="application/json,.json"
          class="hidden"
          aria-label="Open a saved recording"
          onChange={(event) => void open(event.currentTarget.files?.[0])}
        />
        <button
          type="button"
          class={cx('action', 'small', model.showReport() && 'on')}
          onClick={() => void model.loadReport()}
        >
          Report
        </button>
        <button
          type="button"
          class={cx('action', 'small', model.showTravel() && 'on')}
          onClick={() => void model.openTravel()}
        >
          Time travel
        </button>
        <span class="spacer" />
        <span class="meta" role="status">
          {model.status().recording ? '● recording · ' : ''}
          {model.flushes().length} flushes
          {model.dropped() ? ` · ${model.dropped()} dropped` : ''}
        </span>
      </div>
      <Show when={model.travel().travelling}>
        <div class="notice travel-notice" role="status">
          <span>
            The page shows the state after write #{model.travel().at ?? 0}.
          </span>
          <button
            type="button"
            class="action small"
            onClick={() => void model.present()}
          >
            Back to present
          </button>
        </div>
      </Show>
      <Show when={model.imported()}>
        <div class="notice" role="status">
          <span>Showing a saved recording.</span>
          <button
            type="button"
            class="action small"
            onClick={() => model.closeImport()}
          >
            Back to the page
          </button>
        </div>
      </Show>
      <Show when={model.error()}>
        {(text) => (
          <p class="inline-error recorder-error" role="alert">
            {text()}
          </p>
        )}
      </Show>
      <div class="split recorder-split">
        <div class="pane">
          <table class="flush-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Time</th>
                <th>Trigger</th>
                <th>Writes</th>
                <th>Runs</th>
                <th>DOM</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              <For each={model.flushes()} by={(flush) => flush.id}>
                {(flush) => (
                  <tr
                    class={cx(
                      'flush-row',
                      model.selected() === flush().id && 'selected',
                    )}
                    tabIndex={0}
                    onClick={() => void model.select(flush().id)}
                    onKeydown={(event) => {
                      if (event.key === 'Enter') void model.select(flush().id)
                    }}
                  >
                    <td class="mono">{flush().id}</td>
                    <td class="mono">{time(flush().start)}</td>
                    <td class="trigger">{flush().trigger.text}</td>
                    <td class="num">{flush().writes}</td>
                    <td class="num">{flush().runs}</td>
                    <td class="num">{flush().updates}</td>
                    <td class="num">
                      {ms(flush().duration)}
                      <Show when={flush().warnings > 0}>
                        <span class="warn-mark" title="Warnings">
                          {' '}
                          ⚠
                        </span>
                      </Show>
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
          <Show when={model.flushes().length === 0}>
            <p class="empty">
              {model.status().recording
                ? 'Recording. Use the page to see its flushes here.'
                : 'Press record, then use the page.'}
            </p>
          </Show>
        </div>
        <div class="pane recorder-details">
          <Show when={model.showTravel()}>
            <TravelView model={model} inspector={props.inspector} />
          </Show>
          <Show when={model.showReport() && !model.showTravel()}>
            <ReportView model={model} inspector={props.inspector} />
          </Show>
          <Show when={!model.showReport() && !model.showTravel()}>
            <Show
              when={model.details()}
              fallback={<p class="empty">Select a flush.</p>}
            >
              {(details) => (
                <FlushView
                  details={details()}
                  model={model}
                  inspector={props.inspector}
                />
              )}
            </Show>
          </Show>
        </div>
      </div>
    </div>
  )
}

function NodeName(props: {
  node: RecordedNode
  model: RecorderModel
  inspector: Inspector
}) {
  return (
    <Show
      when={!props.model.imported()}
      fallback={<span class="node-name">{props.node.name}</span>}
    >
      <button
        type="button"
        class={cx('link', 'node-link', `k-${props.node.kind}`)}
        title={props.node.loc ?? props.node.id}
        onClick={() => props.inspector.openNode(props.node.id)}
      >
        {props.node.name}
      </button>
    </Show>
  )
}

function FrameLine(props: { frame: StackFrame; model: RecorderModel }) {
  const resolved = signal<Signal<ResolvedLine> | null>(null)
  return (
    <span class="frame">
      <span class="loc">{frameText(props.frame)}</span>
      <Show
        when={resolved()}
        fallback={
          <Show when={!props.model.imported()}>
            <button
              type="button"
              class="link small"
              onClick={() => resolved.set(props.model.resolve(props.frame))}
            >
              original source
            </button>
          </Show>
        }
      >
        {(line) => (
          <span class={cx('loc', 'resolved', line()().state)}>
            → {line()().text}
          </span>
        )}
      </Show>
    </span>
  )
}

function FlushView(props: {
  details: FlushDetails
  model: RecorderModel
  inspector: Inspector
}) {
  const summary = () => props.details.summary
  return (
    <div class="flush-view">
      <h2 class="d-title">
        Flush #{summary().id} <span class="meta">{ms(summary().duration)}</span>
      </h2>
      <p class="meta">
        {summary().trigger.text}
        {summary().trigger.loc
          ? ` · ${props.inspector.loc(summary().trigger.loc ?? '')}`
          : ''}
        {summary().overhead > 0
          ? ` · recording overhead ${ms(summary().overhead)}`
          : ''}
      </p>
      <Show when={props.details.warnings.length > 0}>
        <ul class="warnings" aria-label="Warnings">
          <For each={props.details.warnings}>
            {(warning) => <li class="warning">⚠ {warning().text}</li>}
          </For>
        </ul>
      </Show>
      <Show when={props.model.flame()}>
        {(chart) => <FlameView flame={chart()} model={props.model} />}
      </Show>
      <section>
        <h3 class="section-title">
          DOM updates {props.details.updates.length}
        </h3>
        <For each={props.details.updates} by={(update) => update.seq}>
          {(update) => (
            <div
              class={cx(
                'update-row',
                props.model.why()?.seq === update().seq && 'selected',
              )}
            >
              <button
                type="button"
                class="link"
                onClick={() => void props.model.explain(update().seq)}
                onMouseenter={() => {
                  const element = update().node.binding?.element
                  if (element) props.inspector.highlight({ element })
                }}
                onMouseleave={() => props.inspector.highlight({})}
              >
                {bindingText(update().node)}
              </button>
              <span class="meta"> {ms(update().duration)}</span>
              <span class="hint"> why?</span>
            </div>
          )}
        </For>
      </section>
      <Show when={props.model.why()}>
        {(current) => (
          <section class="why" aria-label="Why did this update?">
            <h3 class="section-title">Why did this update?</h3>
            <ChainView
              step={current().step}
              model={props.model}
              inspector={props.inspector}
            />
          </section>
        )}
      </Show>
      <section>
        <h3 class="section-title">Writes {props.details.writes.length}</h3>
        <For each={props.details.writes} by={(write) => write.seq}>
          {(write) => (
            <div class="write-row">
              <NodeName
                node={write().node}
                model={props.model}
                inspector={props.inspector}
              />
              <span class="meta">
                {' '}
                v{write().from} → v{write().to}
              </span>
              <Show when={write().by}>
                {(by) => <span class="meta"> by {by().name}</span>}
              </Show>
              <Show when={write().frame}>
                {(frame) => <FrameLine frame={frame()} model={props.model} />}
              </Show>
            </div>
          )}
        </For>
      </section>
      <section>
        <h3 class="section-title">Other runs {props.details.runs.length}</h3>
        <For each={props.details.runs} by={(run) => run.seq}>
          {(run) => (
            <div class="run-row">
              <NodeName
                node={run().node}
                model={props.model}
                inspector={props.inspector}
              />
              <span class="meta">
                {' '}
                {ms(run().duration)} (self {ms(run().self)})
              </span>
              <button
                type="button"
                class="link small"
                onClick={() => void props.model.explain(run().seq)}
              >
                why?
              </button>
            </div>
          )}
        </For>
      </section>
    </div>
  )
}

/** Bar height in the flame chart, in pixels. */
const FLAME_ROW = 18

/**
 * A flush's runs as a flame chart: one row per nesting depth, each bar at its
 * start and as wide as its duration. A click explains the run.
 */
export function FlameView(props: { flame: Flame; model: RecorderModel }) {
  const depth = () =>
    props.flame.bars.reduce((max, bar) => Math.max(max, bar.depth), 0)
  const span = () =>
    Math.max(
      props.flame.span,
      ...props.flame.bars.map((bar) => bar.at + bar.duration),
      0.001,
    )
  const percent = (value: number): string =>
    `${Math.min(100, (value / span()) * 100).toFixed(3)}%`
  return (
    <section class="flame-section" aria-label="Flame chart">
      <h3 class="section-title">
        Flame chart{' '}
        <span class="meta">
          {props.flame.bars.length} runs over {ms(span())}
          {props.flame.omitted
            ? ` · ${props.flame.omitted} shortest runs not drawn`
            : ''}
        </span>
      </h3>
      <div
        class="flame"
        role="list"
        style={{ height: `${(depth() + 1) * FLAME_ROW}px` }}
      >
        <For each={props.flame.bars} by={(bar) => bar.seq}>
          {(bar) => (
            <button
              type="button"
              role="listitem"
              class={cx(
                'flame-bar',
                bar().update && 'update',
                `k-${bar().node.kind}`,
                props.model.why()?.seq === bar().seq && 'selected',
              )}
              style={{
                left: percent(bar().at),
                width: `max(2px, ${percent(bar().duration)})`,
                top: `${bar().depth * FLAME_ROW}px`,
              }}
              title={`${bar().node.name} · ${ms(bar().duration)} (self ${ms(bar().self)})`}
              onClick={() => void props.model.explain(bar().seq)}
            >
              {bar().node.name}
            </button>
          )}
        </For>
      </div>
    </section>
  )
}

/** The chain as an indented tree, newest first. */
export function ChainView(props: {
  step: ChainStep
  model: RecorderModel
  inspector: Inspector
}) {
  const step = () => props.step
  const label = (): string => {
    const current = step()
    if (current.kind === 'unknown')
      return `${current.node.name}: ${current.note ?? 'unknown'}`
    if (current.kind === 'write')
      return `written ${current.node.name}, version ${current.from} → ${current.to}`
    if (current.node.binding)
      return `${bindingText(current.node)} (render effect)`
    if (current.node.kind === 'computed')
      return `computed ${current.node.name} re-evaluated`
    return `${current.node.name} ran`
  }
  return (
    <div class={cx('chain-step', `c-${step().kind}`)}>
      <div class="chain-line">
        <span>{label()}</span>
        <Show when={step().node.loc}>
          {(loc) => <span class="loc"> {props.inspector.loc(loc())}</span>}
        </Show>
        <Show when={step().repeat}>
          <span class="meta"> (shown above)</span>
        </Show>
        <Show when={step().by}>
          {(by) => <span class="meta"> by {by().name}</span>}
        </Show>
        <Show when={step().kind === 'write' && step().trigger}>
          {(trigger) => (
            <span class="meta">
              {' '}
              in {trigger()?.text}
              {step().flush !== undefined ? `, flush #${step().flush}` : ''}
            </span>
          )}
        </Show>
      </div>
      <Show when={step().frame}>
        {(frame) => (
          <div class="chain-frame">
            at <FrameLine frame={frame()} model={props.model} />
          </div>
        )}
      </Show>
      <div class="chain-causes">
        <For each={step().causes}>
          {(cause) => (
            <ChainView
              step={cause()}
              model={props.model}
              inspector={props.inspector}
            />
          )}
        </For>
      </div>
    </div>
  )
}

type SortKey = 'total' | 'runs' | 'average' | 'self' | 'max'

function ReportView(props: { model: RecorderModel; inspector: Inspector }) {
  const sort = signal<SortKey>('total')
  const grouping = signal<'computations' | 'components'>('computations')
  const sorted = () =>
    [...(props.model.report()?.computations ?? [])].sort(
      (a, b) => b[sort()] - a[sort()],
    )
  const header = (key: SortKey, text: string) => (
    <th>
      <button
        type="button"
        class={cx('link', sort() === key && 'on')}
        aria-pressed={sort() === key}
        onClick={() => sort.set(key)}
      >
        {text}
      </button>
    </th>
  )
  return (
    <Show when={props.model.report()} fallback={<p class="empty">Loading…</p>}>
      {(current) => (
        <div class="report">
          <p class="meta">
            {current().flushes} flushes · {current().writes} writes ·{' '}
            {current().runs} runs · {current().updates} DOM updates
            {current().dropped ? ` · ${current().dropped} dropped` : ''}
          </p>
          <section>
            <h3 class="section-title">
              Possible leaks {current().leaks.length}
            </h3>
            <For each={current().leaks}>
              {(leak) => (
                <div class="leak-row">
                  <button
                    type="button"
                    class="link"
                    onClick={() => props.inspector.openOwner(leak().owner)}
                  >
                    {leak().name}
                  </button>
                  <span class="meta">
                    {' '}
                    {leak().kind === 'host'
                      ? 'host left the document without being disposed'
                      : `made during the recording, ${leak().effects} effects still subscribed`}
                  </span>
                  <Show when={leak().frame}>
                    {(frame) => (
                      <FrameLine frame={frame()} model={props.model} />
                    )}
                  </Show>
                </div>
              )}
            </For>
          </section>
          <section>
            <h3 class="section-title">
              Repeated writes{' '}
              {current().repeatedWrites.length +
                current().renderWrites.length +
                current().manyRuns.length}
            </h3>
            <For each={current().repeatedWrites}>
              {(entry) => (
                <div class="warning">
                  {entry().node.name} written {entry().count} times in flush #
                  {entry().flush}
                </div>
              )}
            </For>
            <For each={current().renderWrites}>
              {(entry) => (
                <div class="warning">
                  {entry().node.name} written by the render effect{' '}
                  {entry().by.name} in flush #{entry().flush}
                </div>
              )}
            </For>
            <For each={current().manyRuns}>
              {(entry) => (
                <div class="warning">
                  {entry().node.name} ran {entry().count} times in flush #
                  {entry().flush}
                </div>
              )}
            </For>
          </section>
          <div class="segmented" role="group" aria-label="Group time by">
            <button
              type="button"
              class={cx(
                'action',
                'small',
                grouping() === 'computations' && 'on',
              )}
              aria-pressed={grouping() === 'computations'}
              onClick={() => grouping.set('computations')}
            >
              By computation
            </button>
            <button
              type="button"
              class={cx('action', 'small', grouping() === 'components' && 'on')}
              aria-pressed={grouping() === 'components'}
              onClick={() => grouping.set('components')}
            >
              By component
            </button>
          </div>
          <Show when={grouping() === 'components'}>
            <section aria-label="Time by component">
              <h3 class="section-title">Components</h3>
              <table class="stats-table">
                <thead>
                  <tr>
                    <th>Component</th>
                    <th>Instances</th>
                    <th>Computations</th>
                    <th>Runs</th>
                    <th>Total</th>
                    <th>Self</th>
                  </tr>
                </thead>
                <tbody>
                  <For
                    each={current().components}
                    by={(entry) => `${entry.name} ${entry.loc ?? ''}`}
                  >
                    {(entry) => (
                      <tr>
                        <td title={entry().loc ?? ''}>{entry().name}</td>
                        <td class="num">{entry().instances}</td>
                        <td class="num">{entry().computations}</td>
                        <td class="num">{entry().runs}</td>
                        <td class="num">{ms(entry().total)}</td>
                        <td class="num">{ms(entry().self)}</td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </section>
          </Show>
          <Show when={props.model.profile()}>
            {(current) => (
              <ProfileView
                profile={current()}
                model={props.model}
                inspector={props.inspector}
              />
            )}
          </Show>
          <section class={cx(grouping() !== 'computations' && 'hidden')}>
            <h3 class="section-title">Computations</h3>
            <table class="stats-table">
              <thead>
                <tr>
                  <th>Computation</th>
                  {header('runs', 'Runs')}
                  {header('total', 'Total')}
                  {header('self', 'Self')}
                  {header('average', 'Average')}
                  {header('max', 'Max')}
                  <th>
                    <span class="hidden">Runs</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <For each={sorted()} by={(entry) => entry.node.id}>
                  {(entry) => (
                    <tr>
                      <td>
                        <NodeName
                          node={entry().node}
                          model={props.model}
                          inspector={props.inspector}
                        />
                      </td>
                      <td class="num">{entry().runs}</td>
                      <td class="num">{ms(entry().total)}</td>
                      <td class="num">{ms(entry().self)}</td>
                      <td class="num">{ms(entry().average)}</td>
                      <td class="num">{ms(entry().max)}</td>
                      <td>
                        <button
                          type="button"
                          class="link small"
                          aria-label={`Every run of ${entry().node.name}`}
                          onClick={() =>
                            void props.model.loadProfile(entry().node.id)
                          }
                        >
                          runs
                        </button>
                      </td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </section>
        </div>
      )}
    </Show>
  )
}

/** Every run of one computation across the recording. */
function ProfileView(props: {
  profile: ComputationProfile
  model: RecorderModel
  inspector: Inspector
}) {
  return (
    <section class="profile" aria-label="Runs of one computation">
      <h3 class="section-title">
        Runs of{' '}
        <NodeName
          node={props.profile.node}
          model={props.model}
          inspector={props.inspector}
        />{' '}
        <span class="meta">
          {props.profile.runs.length} runs · total {ms(props.profile.total)} ·
          self {ms(props.profile.self)} · max {ms(props.profile.max)}
        </span>
        <button
          type="button"
          class="close"
          aria-label="Close"
          onClick={() => props.model.profile.set(null)}
        >
          ×
        </button>
      </h3>
      <table class="stats-table">
        <thead>
          <tr>
            <th>Flush</th>
            <th>Duration</th>
            <th>Self</th>
            <th>Changed sources</th>
          </tr>
        </thead>
        <tbody>
          <For each={props.profile.runs} by={(run) => run.seq}>
            {(run) => (
              <tr>
                <td>
                  <button
                    type="button"
                    class="link"
                    onClick={() => void props.model.select(run().flush)}
                  >
                    #{run().flush}
                  </button>
                  {run().failed ? ' ⚠ threw' : ''}
                </td>
                <td class="num">{ms(run().duration)}</td>
                <td class="num">{ms(run().self)}</td>
                <td class="num">{run().changed}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </section>
  )
}

/**
 * Time travel: a point in the recorded writes, every written signal's value
 * there, and (on a live page) the explicit action that puts the page there.
 */
function TravelView(props: { model: RecorderModel; inspector: Inspector }) {
  const confirming = signal(false)
  const total = () => props.model.points().length
  const current = () => props.model.points()[props.model.point() - 1]
  const label = (): string => {
    const at = current()
    if (!at) return 'Before the first write'
    return `After write ${props.model.point()} of ${total()}: ${at.node.name}${
      at.value ? ` = ${shortText(at.value)}` : ''
    }, flush #${at.flush}`
  }
  const step = (delta: number): void => {
    confirming.set(false)
    void props.model.choose(props.model.point() + delta)
  }
  return (
    <div class="travel" aria-label="Time travel">
      <Show
        when={total() > 0}
        fallback={<p class="empty">No writes recorded yet.</p>}
      >
        <div class="travel-bar">
          <button
            type="button"
            class="tool"
            aria-label="Previous write"
            disabled={props.model.point() === 0}
            onClick={() => step(-1)}
          >
            ◀
          </button>
          <input
            type="range"
            min="0"
            max={String(total())}
            value={String(props.model.point())}
            aria-label="Point in the recording"
            onInput={(event) => {
              confirming.set(false)
              void props.model.choose(Number(event.currentTarget.value))
            }}
          />
          <button
            type="button"
            class="tool"
            aria-label="Next write"
            disabled={props.model.point() >= total()}
            onClick={() => step(1)}
          >
            ▶
          </button>
        </div>
        <p class="travel-label" role="status">
          {label()}
        </p>
        <Show when={!props.model.imported()}>
          <div class="travel-actions">
            <Show
              when={confirming()}
              fallback={
                <button
                  type="button"
                  class="action"
                  onClick={() => confirming.set(true)}
                >
                  Put the page here
                </button>
              }
            >
              <span>
                Write {props.model.state().length} signals in the page?
              </span>
              <button
                type="button"
                class="action primary"
                onClick={() => {
                  confirming.set(false)
                  void props.model.applyTravel()
                }}
              >
                Write
              </button>
              <button
                type="button"
                class="action"
                onClick={() => confirming.set(false)}
              >
                Cancel
              </button>
            </Show>
            <Show when={props.model.travel().travelling}>
              <button
                type="button"
                class="action"
                onClick={() => void props.model.present()}
              >
                Back to present
              </button>
            </Show>
          </div>
          <p class="hint">
            Travel stops the recording and writes signals only: input values,
            timers, and server state stay as they are, and effects run as they
            do for any write.
          </p>
        </Show>
        <table class="stats-table" aria-label="State at this point">
          <thead>
            <tr>
              <th>Signal</th>
              <th>Value</th>
              <th>Writes</th>
            </tr>
          </thead>
          <tbody>
            <For each={[...props.model.state()]} by={(entry) => entry.node.id}>
              {(entry) => (
                <tr class={cx(entry().seq === current()?.seq && 'selected')}>
                  <td>
                    <NodeName
                      node={entry().node}
                      model={props.model}
                      inspector={props.inspector}
                    />
                  </td>
                  <td>
                    <Show
                      when={entry().value}
                      fallback={<span class="meta">unknown</span>}
                    >
                      {(value) => (
                        <span class={previewClass(value())}>
                          {shortText(value(), 80)}
                        </span>
                      )}
                    </Show>
                  </td>
                  <td class="num">{entry().writes}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </Show>
    </div>
  )
}

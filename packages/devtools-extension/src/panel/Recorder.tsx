import { batch, onCleanup, signal, type Signal } from '@benosjs/core'
import { For, Show } from '@benosjs/dom'
import {
  chain,
  flushDetails as localFlushDetails,
  parseRecording,
  report as localReport,
  summarize,
  type ChainStep,
  type FlushDetails,
  type FlushSummary,
  type RecordedNode,
  type Recording,
  type StackFrame,
} from '@benosjs/devtools'
import type { PanelConnection } from '../connection.js'
import { cx, errorMessage } from './format.js'
import type { Inspector } from './inspector.js'
import * as data from './recorder-data.js'
import type { FullReport, RecorderStatus } from './recorder-data.js'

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
  readonly report: Signal<FullReport | null>
  readonly showReport: Signal<boolean>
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
  const report = signal<FullReport | null>(null)
  const showReport = signal(false)
  const imported = signal<Recording | null>(null)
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
  })

  void guard(async () => {
    status.set(data.status(await connection.request('record.status')))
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
    report,
    showReport,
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
          showReport.set(false)
        })
        const local = imported()
        const result = local
          ? localFlushDetails(local, id)
          : data.flushDetails(
              await connection.request('record.flush', { flush: id }),
            )
        if (ticket === seq) details.set(result)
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
        showReport.set(true)
        const local = imported()
        report.set(
          local
            ? { ...localReport(local), leaks: [] }
            : data.fullReport(await connection.request('record.report')),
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
        <span class="spacer" />
        <span class="meta" role="status">
          {model.status().recording ? '● recording · ' : ''}
          {model.flushes().length} flushes
          {model.dropped() ? ` · ${model.dropped()} dropped` : ''}
        </span>
      </div>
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
          <Show
            when={!model.showReport()}
            fallback={<ReportView model={model} inspector={props.inspector} />}
          >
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
          <section>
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

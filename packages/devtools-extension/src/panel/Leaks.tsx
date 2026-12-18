import { onCleanup, signal } from '@benosjs/core'
import { For, Show } from '@benosjs/dom'
import { parseFrame, type Leak, type LeakScan } from '@benosjs/devtools'
import type { PanelConnection } from '../connection.js'
import { cx, errorMessage } from './format.js'
import type { Inspector } from './inspector.js'

type Record_ = Record<string, unknown>

function isRecord(value: unknown): value is Record_ {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const num = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0
const text = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : undefined

function list<T>(value: unknown, item: (entry: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry) => {
    const checked = item(entry)
    return checked === null ? [] : [checked]
  })
}

function leak(value: unknown): Leak | null {
  if (!isRecord(value) || typeof value.owner !== 'string') return null
  const result: Leak = {
    kind: value.kind === 'host' ? 'host' : 'root',
    owner: value.owner,
    name: text(value.name) ?? 'root',
    effects: num(value.effects),
  }
  const frame = parseFrame(value.frame)
  if (frame) result.frame = frame
  return result
}

/** Shape-checks `leaks.scan`; the page may answer in the agent's place. */
export function leakScan(value: unknown): LeakScan {
  const scan = isRecord(value) ? value : {}
  const retention = isRecord(scan.retention) ? scan.retention : {}
  return {
    outlived: list(scan.outlived, (entry) => {
      if (!isRecord(entry) || typeof entry.owner !== 'string') return null
      const result: LeakScan['outlived'][number] = {
        owner: entry.owner,
        effects: num(entry.effects),
        creator: text(entry.creator) ?? 'an owner',
      }
      const creatorOwner = text(entry.creatorOwner)
      if (creatorOwner) result.creatorOwner = creatorOwner
      const effect = text(entry.effect)
      if (effect) result.effect = effect
      return result
    }),
    hosts: list(scan.hosts, leak),
    recording: list(scan.recording, leak),
    retention: {
      tracking: retention.tracking === true,
      since: typeof retention.since === 'number' ? retention.since : null,
      components: list(retention.components, (entry) =>
        isRecord(entry) && typeof entry.name === 'string'
          ? {
              name: entry.name,
              disposed: num(entry.disposed),
              collected: num(entry.collected),
              alive: num(entry.alive),
              oldest: num(entry.oldest),
            }
          : null,
      ),
    },
  }
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`
}

/** The Leaks tab: effects outliving their owners, any time (DX-15b). */
export function LeaksView(props: {
  connection: PanelConnection
  inspector: Inspector
}) {
  const scan = signal<LeakScan | null>(null)
  const error = signal<string | null>(null)
  const busy = signal(false)
  let alive = true
  onCleanup(() => {
    alive = false
  })
  const run = async (work: () => Promise<unknown>): Promise<void> => {
    busy.set(true)
    error.set(null)
    try {
      await work()
      const result = leakScan(await props.connection.request('leaks.scan'))
      if (alive) scan.set(result)
    } catch (failure) {
      if (alive) error.set(errorMessage(failure))
    } finally {
      if (alive) busy.set(false)
    }
  }
  void run(async () => undefined)
  const total = () => {
    const current = scan()
    return current
      ? current.outlived.length +
          current.hosts.length +
          current.recording.length
      : 0
  }
  return (
    <div class="leaks tab-body">
      <div class="toolbar" role="toolbar" aria-label="Leak tools">
        <button
          type="button"
          class="action small"
          disabled={busy()}
          onClick={() => void run(async () => undefined)}
        >
          Scan
        </button>
        <label
          class="check"
          title="Count components disposed from now on until the garbage collector takes them"
        >
          <input
            type="checkbox"
            checked={scan()?.retention.tracking ?? false}
            onChange={(event) => {
              const on = event.currentTarget.checked
              void run(() => props.connection.request('leaks.track', { on }))
            }}
          />
          Track retention
        </label>
        <span class="spacer" />
        <span class="meta" role="status">
          {scan() ? `${total()} found` : 'Scanning…'}
        </span>
      </div>
      <Show when={error()}>
        {(message) => (
          <p class="inline-error" role="alert">
            {message()}
          </p>
        )}
      </Show>
      <div class="leaks-body">
        <Show when={scan()}>
          {(current) => (
            <>
              <section aria-label="Roots that outlived their owner">
                <h3 class="section-title">
                  Outlived their owner {current().outlived.length}
                </h3>
                <p class="hint">
                  A root made inside a component or effect is not disposed with
                  it. These still have subscribed effects after their creator
                  was disposed: dispose them in the creator's cleanup, or create
                  them at module level if they are meant to live on.
                </p>
                <For each={current().outlived} by={(entry) => entry.owner}>
                  {(entry) => (
                    <div class="leak-row">
                      <button
                        type="button"
                        class="link"
                        onClick={() => props.inspector.openOwner(entry().owner)}
                      >
                        createRoot in {entry().creator}
                      </button>
                      <span class="meta">
                        {' '}
                        {entry().effects}{' '}
                        {entry().effects === 1 ? 'effect' : 'effects'} still
                        subscribed
                        {entry().effect ? `, first: ${entry().effect}` : ''}
                      </span>
                    </div>
                  )}
                </For>
              </section>
              <section aria-label="Render roots whose host was removed">
                <h3 class="section-title">
                  Host removed {current().hosts.length}
                </h3>
                <For each={current().hosts} by={(entry) => entry.owner}>
                  {(entry) => (
                    <div class="leak-row">
                      <button
                        type="button"
                        class="link"
                        onClick={() => props.inspector.openOwner(entry().owner)}
                      >
                        {entry().name}
                      </button>
                      <span class="meta">
                        {' '}
                        host left the document without being disposed
                      </span>
                    </div>
                  )}
                </For>
              </section>
              <Show when={current().recording.length > 0}>
                <section aria-label="Roots made while recording">
                  <h3 class="section-title">
                    Made while recording {current().recording.length}
                  </h3>
                  <For each={current().recording} by={(entry) => entry.owner}>
                    {(entry) => (
                      <div class="leak-row">
                        <button
                          type="button"
                          class="link"
                          onClick={() =>
                            props.inspector.openOwner(entry().owner)
                          }
                        >
                          {entry().name}
                        </button>
                        <span class="meta">
                          {' '}
                          {entry().effects} effects still subscribed (possible
                          leak)
                        </span>
                      </div>
                    )}
                  </For>
                </section>
              </Show>
              <section aria-label="Disposed components still in memory">
                <h3 class="section-title">Retained after disposal</h3>
                <Show
                  when={current().retention.tracking}
                  fallback={
                    <p class="hint">
                      Turn on Track retention, use the page, then collect
                      garbage in the Memory panel and scan again.
                    </p>
                  }
                >
                  <p class="hint">
                    Components disposed since tracking started. Collect garbage
                    in the Memory panel before trusting the counts: the
                    collector runs when it likes.
                  </p>
                  <table class="stats-table">
                    <thead>
                      <tr>
                        <th>Component</th>
                        <th>Disposed</th>
                        <th>Collected</th>
                        <th>In memory</th>
                        <th>Oldest</th>
                      </tr>
                    </thead>
                    <tbody>
                      <For
                        each={current().retention.components}
                        by={(entry) => entry.name}
                      >
                        {(entry) => (
                          <tr class={cx(entry().alive > 0 && 'warning')}>
                            <td>{entry().name}</td>
                            <td class="num">{entry().disposed}</td>
                            <td class="num">{entry().collected}</td>
                            <td class="num">{entry().alive}</td>
                            <td class="num">
                              {entry().alive ? seconds(entry().oldest) : ''}
                            </td>
                          </tr>
                        )}
                      </For>
                    </tbody>
                  </table>
                </Show>
              </section>
            </>
          )}
        </Show>
      </div>
    </div>
  )
}

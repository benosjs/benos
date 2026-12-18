import { computed, onCleanup, signal, untrack } from '@benosjs/core'
import { For, Match, Show, Switch } from '@benosjs/dom'
import type {
  BindingSummary,
  ElementInspection,
  Method,
  NodeSummary,
  Preview,
} from '@benosjs/devtools'
import type { PanelConnection } from '../connection.js'
import type { PageStatus } from '../messages.js'
import * as data from '../panel/data.js'
import { errorMessage } from '../panel/format.js'
import { ValueView, type ValueActions } from '../panel/Value.js'
import '../panel/styles.css'

/** Read nodes looked up per inspection. */
const LOOKUP_LIMIT = 100
/** Re-inspect at most this often while the page updates. */
const STALE_DELAY = 150

interface Component {
  name: string
  control?: string | undefined
  key?: string | undefined
}

type State =
  | { kind: 'loading' }
  | { kind: 'nothing' }
  | { kind: 'error'; message: string }
  | {
      kind: 'element'
      inspection: ElementInspection
      component: Component | null
      nodes: ReadonlyMap<string, NodeSummary>
    }

function componentName(component: Component): string {
  return component.control ? `<${component.name}>` : component.name
}

function bindingLabel(binding: BindingSummary): string {
  if (binding.kind === 'attribute') return binding.name ?? 'attribute'
  if (binding.kind === 'event') return `on${binding.name ?? ''}`
  return binding.kind
}

/**
 * The Benos pane in the Elements panel: the component and the bindings of
 * the element selected there, with the current value of every node each
 * binding reads. It only reads; it never sends `watch`, which belongs to
 * the Benos panel, and refreshes after the page updates instead.
 */
export function Sidebar(props: {
  connection: PanelConnection
  theme: 'light' | 'dark'
  onSelectionChange: (listener: () => void) => () => void
}) {
  const status = signal<PageStatus>({ kind: 'connecting' })
  const state = signal<State>({ kind: 'loading' })
  let run = 0
  let staleTimer: ReturnType<typeof setTimeout> | undefined
  const request = <T = unknown,>(method: Method, params?: unknown) =>
    params === undefined
      ? props.connection.request<T>(method)
      : props.connection.request<T>(method, params)

  const lookup = async (
    ids: readonly string[],
  ): Promise<Map<string, NodeSummary>> => {
    const found = new Map<string, NodeSummary>()
    await Promise.all(
      ids.slice(0, LOOKUP_LIMIT).map(async (id) => {
        try {
          const summary = data.nodeSummary(
            await request('node.details', { node: id }),
          )
          if (summary) found.set(id, summary)
        } catch {
          // The read shows its id.
        }
      }),
    )
    return found
  }

  const component = async (
    owner: string | undefined,
  ): Promise<Component | null> => {
    if (!owner) return null
    try {
      const details = data.ownerDetails(
        await request('owner.details', { owner }),
      )
      return details
        ? { name: details.name, control: details.control, key: details.key }
        : null
    } catch {
      return { name: owner }
    }
  }

  const inspect = async (): Promise<void> => {
    const current = ++run
    if (untrack(status).kind !== 'ready') return
    try {
      const raw = await request<unknown>('element.inspect')
      if (current !== run) return
      if (raw === null || raw === undefined) {
        state.set({ kind: 'nothing' })
        return
      }
      const inspection = data.inspection(raw)
      if (!inspection) throw new Error('The agent sent no element')
      const reads = [
        ...new Set(inspection.bindings.flatMap((binding) => binding.reads)),
      ]
      const [owner, nodes] = await Promise.all([
        component(inspection.owner),
        lookup(reads),
      ])
      if (current !== run) return
      state.set({ kind: 'element', inspection, component: owner, nodes })
    } catch (error) {
      if (current === run)
        state.set({ kind: 'error', message: errorMessage(error) })
    }
  }

  onCleanup(
    props.connection.onStatus((next) => {
      const was = untrack(status).kind
      status.set(next)
      if (next.kind === 'ready' && was !== 'ready') void inspect()
    }),
  )
  onCleanup(props.onSelectionChange(() => void inspect()))
  onCleanup(
    props.connection.onEvent((name) => {
      if (name !== 'tree.stale' && name !== 'overflow') return
      if (untrack(state).kind !== 'element') return
      if (staleTimer !== undefined) clearTimeout(staleTimer)
      staleTimer = setTimeout(() => {
        staleTimer = undefined
        void inspect()
      }, STALE_DELAY)
    }),
  )
  onCleanup(() => {
    if (staleTimer !== undefined) clearTimeout(staleTimer)
  })

  const actions: ValueActions = {
    expand: async (handle) =>
      data.preview(await request('value.expand', { handle, path: [] })),
  }
  const hello = computed(() => {
    const current = status()
    return current.kind === 'ready' ? current.hello : null
  })
  const failure = () => {
    const current = state()
    return current.kind === 'error' ? current.message : ''
  }
  const element = computed(() => {
    const current = state()
    return current.kind === 'element' ? current : null
  })

  return (
    <div class="bd-root bd-sidebar" data-theme={props.theme}>
      <Show when={hello()} fallback={<SidebarStatus status={status()} />}>
        <Switch>
          <Match when={state().kind === 'loading'}>
            <p class="none">Inspecting…</p>
          </Match>
          <Match when={state().kind === 'nothing'}>
            <p class="none">Select an element in the Elements panel.</p>
          </Match>
          <Match when={state().kind === 'error'}>
            <p class="inline-error" role="alert">
              Could not inspect the element: {failure()}
            </p>
          </Match>
        </Switch>
        <Show when={element()}>
          {(current) => (
            <div class="sidebar-body">
              <header class="d-head">
                <h2 class="d-name is-node">{current().inspection.element}</h2>
              </header>
              <Show
                when={
                  current().component ||
                  current().inspection.bindings.length > 0
                }
                fallback={
                  <p class="none">
                    {current().inspection.element} is not a Benos element: no
                    component rendered it.
                  </p>
                }
              >
                <section class="section" aria-label="Component">
                  <h3 class="section-title">Component</h3>
                  <div class="row">
                    <Show
                      when={current().component}
                      fallback={
                        <span class="none-inline">Not inside a component</span>
                      }
                    >
                      {(owner) => (
                        <>
                          <span
                            class={
                              owner().control ? 't-control' : 't-component'
                            }
                          >
                            {componentName(owner())}
                          </span>
                          <Show when={owner().key !== undefined}>
                            <span class="key">key {owner().key}</span>
                          </Show>
                        </>
                      )}
                    </Show>
                  </div>
                </section>
                <section class="section" aria-label="Bindings">
                  <h3 class="section-title">
                    Bindings
                    <span class="count">
                      {current().inspection.bindings.length}
                    </span>
                  </h3>
                  <For each={current().inspection.bindings}>
                    {(binding) => (
                      <div class="row binding sidebar-binding">
                        <span class="b-kind">{bindingLabel(binding())}</span>
                        <Show when={binding().loc}>
                          {(loc) => (
                            <span class="loc" title={loc()}>
                              {shortLoc(loc())}
                            </span>
                          )}
                        </Show>
                        <ul class="reads">
                          <For each={binding().reads}>
                            {(id) => (
                              <li>
                                <span class="r-name">
                                  {current().nodes.get(id())?.name ?? id()}
                                </span>
                                <Show when={current().nodes.get(id())?.value}>
                                  {(value) => (
                                    <ReadValue
                                      preview={value()}
                                      actions={actions}
                                    />
                                  )}
                                </Show>
                              </li>
                            )}
                          </For>
                          <Show when={binding().reads.length === 0}>
                            <li class="none-inline">
                              {binding().kind === 'event'
                                ? 'event handler'
                                : 'reads nothing'}
                            </li>
                          </Show>
                        </ul>
                      </div>
                    )}
                  </For>
                  <Show when={current().inspection.bindings.length === 0}>
                    <p class="none">No bindings recorded for this element.</p>
                    <Show when={hello() && hello()?.bindings.since !== 0}>
                      <p class="hint">
                        Elements created before the devtools connected are not
                        linked to their bindings.{' '}
                        <button
                          type="button"
                          class="action"
                          onClick={() =>
                            props.connection.reload({ bindingsFromLoad: true })
                          }
                        >
                          Reload and record bindings
                        </button>
                      </p>
                    </Show>
                  </Show>
                </section>
              </Show>
            </div>
          )}
        </Show>
      </Show>
    </div>
  )
}

function ReadValue(props: { preview: Preview; actions: ValueActions }) {
  return (
    <span class="read-value">
      <span class="b-arrow" aria-hidden="true">
        {' = '}
      </span>
      <ValueView preview={props.preview} actions={props.actions} />
    </span>
  )
}

/** The file name and position of a location. */
function shortLoc(loc: string): string {
  const cut = Math.max(loc.lastIndexOf('/'), loc.lastIndexOf('\\'))
  return cut === -1 ? loc : loc.slice(cut + 1)
}

function SidebarStatus(props: { status: PageStatus }) {
  const text = (): string => {
    const status = props.status
    switch (status.kind) {
      case 'connecting':
        return 'Connecting to the page…'
      case 'none':
        return 'No Benos on this page.'
      case 'production':
        return 'This page runs a production build of Benos; the devtools need a development build.'
      case 'restricted':
        return `Benos Devtools have no access to ${status.origin}. Open the Benos panel to enable them.`
      case 'unsupported':
        return status.message
      case 'disconnected':
        return 'The page disconnected.'
      default:
        return ''
    }
  }
  return (
    <p class="none" role="status" data-status={props.status.kind}>
      {text()}
    </p>
  )
}

import { computed, effect, onCleanup, signal, untrack } from '@benosjs/core'
import { ErrorBoundary, For, Match, Show, Switch } from '@benosjs/dom'
import type { Hello } from '@benosjs/devtools'
import type { PanelConnection } from '../connection.js'
import type { PageStatus } from '../messages.js'
import { DetailsPane } from './Details.js'
import { cx, errorMessage } from './format.js'
import { createInspector } from './inspector.js'
import { LeaksView } from './Leaks.js'
import { MODULES, ModuleView, type ModuleTab } from './Modules.js'
import { RecorderView } from './Recorder.js'
import { OwnerTree } from './Tree.js'
import './styles.css'

export type Theme = 'light' | 'dark'

/** The Benos version(s) the page runs, for the toolbar. */
export function versionText(hello: Hello): string {
  const versions = [...new Set(hello.runtimes.map((runtime) => runtime.benos))]
  if (versions.length === 0) return 'Benos'
  const runtimes =
    hello.runtimes.length > 1 ? ` (${hello.runtimes.length} runtimes)` : ''
  return `Benos ${versions.join(', ')}${runtimes}`
}

/** The Benos panel: a status screen until the agent is ready, then the Inspector. */
export function App(props: { connection: PanelConnection; theme: Theme }) {
  const status = signal<PageStatus>({ kind: 'connecting' })
  onCleanup(props.connection.onStatus((next) => status.set(next)))
  const hello = computed(() => {
    const current = status()
    return current.kind === 'ready' ? current.hello : null
  })
  return (
    <div class="bd-root bd-panel" data-theme={props.theme}>
      <Show
        when={hello()}
        fallback={
          <StatusScreen status={status()} connection={props.connection} />
        }
      >
        {(current) => (
          <InspectorView connection={props.connection} hello={current()} />
        )}
      </Show>
    </div>
  )
}

/** What the panel shows while there is nothing to inspect. */
export function StatusScreen(props: {
  status: PageStatus
  connection: PanelConnection
}) {
  const origin = () =>
    props.status.kind === 'restricted' ? props.status.origin : ''
  const message = () =>
    props.status.kind === 'unsupported' ? props.status.message : ''
  const asking = signal(false)
  const refused = signal<string | null>(null)
  const enable = async (): Promise<void> => {
    asking.set(true)
    refused.set(null)
    try {
      const granted = await props.connection.enableSite()
      if (!granted) refused.set('Access was not granted.')
    } catch (error) {
      refused.set(errorMessage(error))
    } finally {
      asking.set(false)
    }
  }
  return (
    <div class="status-screen" role="status" data-status={props.status.kind}>
      <Switch>
        <Match when={props.status.kind === 'connecting'}>
          <h1>Connecting to the page…</h1>
        </Match>
        <Match when={props.status.kind === 'none'}>
          <h1>No Benos on this page</h1>
          <p>
            Benos was not detected. If the app should be running, reload the
            page with the devtools open.
          </p>
        </Match>
        <Match when={props.status.kind === 'production'}>
          <h1>This page runs a production build of Benos</h1>
          <p>
            The devtools need a development build. Start the app with the Vite
            dev server, or build it in development mode.
          </p>
        </Match>
        <Match when={props.status.kind === 'restricted'}>
          <h1>Benos Devtools have no access to {origin()}</h1>
          <p>
            The extension runs on local development hosts by default. Other
            sites need your permission, one origin at a time.
          </p>
          <button
            type="button"
            class="action primary"
            disabled={asking()}
            onClick={() => void enable()}
          >
            Enable Benos Devtools on {origin()}
          </button>
          <Show when={refused()}>
            {(text) => (
              <p class="inline-error" role="alert">
                {text()}
              </p>
            )}
          </Show>
        </Match>
        <Match when={props.status.kind === 'unsupported'}>
          <h1>This version of Benos is not supported</h1>
          <p class="mono">{message()}</p>
        </Match>
        <Match when={props.status.kind === 'disconnected'}>
          <h1>The page disconnected</h1>
          <p>The tab navigated away, closed, or the extension restarted.</p>
          <button
            type="button"
            class="action"
            onClick={() => props.connection.reload()}
          >
            Reload the page
          </button>
        </Match>
      </Switch>
    </div>
  )
}

/** An arrow over a corner, drawn in CSS: the browsers' element-picker icon. */
function PickerIcon() {
  return <span class="pick-icon" aria-hidden="true" />
}

/** The panel's tabs (docs/architecture/devtools.md, section 6). */
export const TABS = [
  ['inspector', 'Inspector'],
  ['recorder', 'Recorder'],
  ['leaks', 'Leaks'],
  ['router', 'Router'],
  ['query', 'Query'],
  ['forms', 'Forms'],
  ['async', 'Async'],
  ['server', 'Server'],
  ['start', 'Start'],
] as const

export type Tab = (typeof TABS)[number][0]

function InspectorView(props: { connection: PanelConnection; hello: Hello }) {
  const ins = createInspector(props.connection)
  onCleanup(() => ins.dispose())
  // A new handshake means the agent may have restarted: pull everything again.
  const first = untrack(() => props.hello)
  effect(() => {
    if (props.hello !== first) ins.reconnected()
  })
  const tab = signal<Tab>('inspector')
  // The inspector stays mounted behind other tabs, so links from them (a
  // node in a recorded chain) open in it.
  const openNode = ins.openNode
  const inspector = {
    ...ins,
    openNode(id: string) {
      tab.set('inspector')
      openNode(id)
    },
    openOwner(id: string) {
      tab.set('inspector')
      ins.openOwner(id)
    },
  }
  return (
    <div class="inspector">
      <div class="tabs" role="tablist" aria-label="Benos devtools">
        <For each={[...TABS]}>
          {(entry) => (
            <button
              type="button"
              role="tab"
              class={cx('tab', tab() === entry()[0] && 'on')}
              aria-selected={tab() === entry()[0]}
              onClick={() => tab.set(entry()[0])}
            >
              {entry()[1]}
            </button>
          )}
        </For>
        <span class="spacer" />
        <span class="version" title="The Benos runtime on this page">
          {versionText(props.hello)}
        </span>
      </div>
      <Show when={tab() === 'recorder'}>
        <ErrorBoundary
          fallback={(error, reset) => <PaneError error={error} reset={reset} />}
        >
          <RecorderView connection={props.connection} inspector={inspector} />
        </ErrorBoundary>
      </Show>
      <Show when={tab() === 'leaks'}>
        <ErrorBoundary
          fallback={(error, reset) => <PaneError error={error} reset={reset} />}
        >
          <LeaksView connection={props.connection} inspector={inspector} />
        </ErrorBoundary>
      </Show>
      {/* One item keyed by the tab, so each module tab mounts its own view. */}
      <For each={tab() in MODULES ? [tab() as ModuleTab] : []}>
        {(current) => (
          <ErrorBoundary
            fallback={(error, reset) => (
              <PaneError error={error} reset={reset} />
            )}
          >
            <ModuleView
              tab={current()}
              connection={props.connection}
              inspector={inspector}
            />
          </ErrorBoundary>
        )}
      </For>
      <div class={cx('tab-body', tab() !== 'inspector' && 'hidden')}>
        <div class="toolbar" role="toolbar" aria-label="Inspector tools">
          <button
            type="button"
            class={cx('tool', ins.picking() && 'on')}
            aria-pressed={ins.picking()}
            aria-label="Select an element in the page to inspect it"
            title="Select an element in the page to inspect it"
            onClick={() => void ins.togglePicker()}
          >
            <PickerIcon />
          </button>
          <span class="divider" aria-hidden="true" />
          <input
            type="search"
            class="search"
            aria-label="Filter components by name"
            placeholder="Filter components"
            spellcheck={false}
            autocomplete="off"
            value={ins.filter()}
            onInput={(event) => ins.filter.set(event.currentTarget.value)}
          />
        </div>
        <Show when={props.hello.bindings.since !== 0}>
          <div class="banner" role="note">
            <span>
              Elements created before the devtools connected are not linked to
              their bindings.
            </span>
            <button
              type="button"
              class="action"
              onClick={() =>
                props.connection.reload({ bindingsFromLoad: true })
              }
            >
              Reload and record bindings
            </button>
          </div>
        </Show>
        <Show when={ins.notice()}>
          {(text) => (
            <div class="notice" role="status">
              <span>{text()}</span>
              <button
                type="button"
                class="close"
                aria-label="Dismiss"
                onClick={() => ins.notice.set(null)}
              >
                ×
              </button>
            </div>
          )}
        </Show>
        <div class="split">
          <div class="pane tree-pane">
            <ErrorBoundary
              fallback={(error, reset) => (
                <PaneError error={error} reset={reset} />
              )}
            >
              <OwnerTree inspector={ins} />
            </ErrorBoundary>
          </div>
          <div class="pane details-pane">
            <ErrorBoundary
              fallback={(error, reset) => (
                <PaneError error={error} reset={reset} />
              )}
            >
              <DetailsPane inspector={ins} />
            </ErrorBoundary>
          </div>
        </div>
      </div>
    </div>
  )
}

function PaneError(props: { error: unknown; reset: () => void }) {
  return (
    <div class="pane-error" role="alert">
      <p class="inline-error">This view failed: {errorMessage(props.error)}</p>
      <button type="button" class="action" onClick={() => props.reset()}>
        Try again
      </button>
    </div>
  )
}

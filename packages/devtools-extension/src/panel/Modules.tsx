import { onCleanup, signal } from '@benosjs/core'
import { For, Show } from '@benosjs/dom'
import type { ModuleNodeView, ModuleSnapshot } from '@benosjs/devtools'
import type { PanelConnection } from '../connection.js'
import { preview } from './data.js'
import { cx, errorMessage } from './format.js'
import type { Inspector } from './inspector.js'
import { ValueView } from './Value.js'

/** The module panels (docs/architecture/devtools.md, section 6.4). */
export const MODULES = {
  router: {
    module: 'router',
    empty: 'No router on this page. Routers appear when createRouter runs.',
  },
  query: {
    module: 'query',
    empty: 'No query cache on this page yet.',
  },
  forms: {
    module: 'forms',
    empty: 'No form models on this page.',
  },
  async: {
    module: 'async',
    empty: 'No resources, Suspense boundaries, or transitions yet.',
  },
  server: {
    module: 'hydration',
    empty:
      'This page was not hydrated from server-rendered HTML (no hydrate() call).',
  },
  start: {
    module: 'start',
    empty:
      'No Benos Start app on this page (or a Start version older than 0.8.2).',
  },
} as const

export type ModuleTab = keyof typeof MODULES

let watchOwner: object | null = null

/** Re-pulls closer together than this are merged. */
export const MODULE_REFRESH_MS = 100

type Record_ = Record<string, unknown>

function isRecord(value: unknown): value is Record_ {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Shape-checks a module node from the page; depth-limited. */
export function moduleNode(value: unknown, depth = 0): ModuleNodeView | null {
  if (!isRecord(value) || depth > 12) return null
  const node: ModuleNodeView = {
    title: typeof value.title === 'string' ? value.title : '?',
    fields: Array.isArray(value.fields)
      ? value.fields.flatMap((field) => {
          if (!isRecord(field) || typeof field.label !== 'string') return []
          const entry: ModuleNodeView['fields'][number] = {
            label: field.label,
            value: preview(field.value),
          }
          if (typeof field.node === 'string') entry.node = field.node
          return [entry]
        })
      : [],
    children: Array.isArray(value.children)
      ? value.children.flatMap((child) => {
          const checked = moduleNode(child, depth + 1)
          return checked ? [checked] : []
        })
      : [],
  }
  if (typeof value.badge === 'string') node.badge = value.badge
  if (typeof value.key === 'string') node.key = value.key
  if (typeof value.more === 'number' && value.more > 0) node.more = value.more
  if (Array.isArray(value.actions))
    node.actions = value.actions.flatMap((action) =>
      isRecord(action) &&
      typeof action.id === 'string' &&
      typeof action.label === 'string'
        ? [{ id: action.id, label: action.label }]
        : [],
    )
  return node
}

export function moduleSnapshot(value: unknown): ModuleSnapshot {
  if (!isRecord(value)) return { name: '', instances: [] }
  return {
    name: typeof value.name === 'string' ? value.name : '',
    instances: Array.isArray(value.instances)
      ? value.instances.flatMap((instance) => {
          if (!isRecord(instance) || typeof instance.id !== 'string') return []
          const node = moduleNode(instance.node)
          return node ? [{ id: instance.id, node }] : []
        })
      : [],
  }
}

/**
 * One module tab: the instances the module reported, as trees of titled
 * nodes with values. It re-pulls after flushes and module changes while it
 * is shown; actions (such as Refetch) are sent only on click.
 */
export function ModuleView(props: {
  tab: ModuleTab
  connection: PanelConnection
  inspector: Inspector
}) {
  const config = MODULES[props.tab]
  const snapshot = signal<ModuleSnapshot | null>(null)
  const error = signal<string | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined
  let disposed = false
  let ticket = 0
  const pull = async (): Promise<void> => {
    const mine = ++ticket
    try {
      const next = moduleSnapshot(
        await props.connection.request('module.snapshot', {
          name: config.module,
        }),
      )
      if (disposed || mine !== ticket) return
      snapshot.set(next)
      error.set(null)
    } catch (failure) {
      if (!disposed) error.set(errorMessage(failure))
    }
  }
  const schedule = (): void => {
    if (timer !== undefined) return
    timer = setTimeout(() => {
      timer = undefined
      void pull()
    }, MODULE_REFRESH_MS)
  }
  const unsubscribe = props.connection.onEvent((name, data) => {
    if (name !== 'module.changed' || !isRecord(data)) return
    const names = Array.isArray(data.names) ? data.names : []
    if (names.includes(config.module)) schedule()
  })
  // The agent keeps one watch set: the newest view owns it. When switching
  // tabs the next view may mount before this one is cleaned up, so only the
  // owner clears it.
  const token = (watchOwner = {})
  void props.connection
    .request('module.watch', { names: [config.module] })
    .catch(() => undefined)
  void pull()
  onCleanup(() => {
    disposed = true
    unsubscribe()
    if (timer !== undefined) clearTimeout(timer)
    if (watchOwner !== token) return
    watchOwner = null
    void props.connection
      .request('module.watch', { names: [] })
      .catch(() => undefined)
  })
  const act = async (
    instance: string,
    key: string,
    action: string,
  ): Promise<void> => {
    try {
      await props.connection.request('module.action', {
        name: config.module,
        instance,
        key,
        action,
      })
      schedule()
    } catch (failure) {
      error.set(errorMessage(failure))
    }
  }
  return (
    <div class="module-view" data-module={config.module}>
      <div class="toolbar" role="toolbar" aria-label={`${props.tab} tools`}>
        <button type="button" class="action small" onClick={() => void pull()}>
          Refresh
        </button>
        <span class="spacer" />
        <span class="meta">
          {snapshot()?.instances.length ?? 0}{' '}
          {snapshot()?.instances.length === 1 ? 'instance' : 'instances'}
        </span>
      </div>
      <Show when={error()}>
        {(text) => (
          <p class="inline-error recorder-error" role="alert">
            {text()}
          </p>
        )}
      </Show>
      <div class="pane module-details">
        <Show when={snapshot()} fallback={<p class="empty">Loading…</p>}>
          {(current) => (
            <>
              <Show when={current().instances.length === 0}>
                <p class="empty">{config.empty}</p>
              </Show>
              <For each={current().instances} by={(instance) => instance.id}>
                {(instance) => (
                  <ModuleTree
                    node={instance().node}
                    instance={instance().id}
                    depth={0}
                    inspector={props.inspector}
                    act={act}
                  />
                )}
              </For>
            </>
          )}
        </Show>
      </div>
    </div>
  )
}

function ModuleTree(props: {
  node: ModuleNodeView
  instance: string
  depth: number
  inspector: Inspector
  act: (instance: string, key: string, action: string) => Promise<void>
}) {
  // Instances and their first level start open; deeper levels on demand.
  const open = signal(props.depth < 2)
  const hasBody = () =>
    props.node.fields.length > 0 || props.node.children.length > 0
  return (
    <section
      class={cx('module-node', `depth-${Math.min(props.depth, 3)}`)}
      aria-label={props.node.title}
    >
      <div class="module-head">
        <button
          type="button"
          class="twisty-button"
          aria-expanded={open()}
          disabled={!hasBody()}
          onClick={() => open.set(!open())}
        >
          {hasBody() ? (open() ? '▾' : '▸') : ' '} {props.node.title}
        </button>
        <Show when={props.node.badge}>
          {(badge) => <span class="badge">{badge()}</span>}
        </Show>
        <For each={props.node.actions ?? []}>
          {(action) => (
            <button
              type="button"
              class="action small"
              onClick={() =>
                void props.act(
                  props.instance,
                  props.node.key ?? '',
                  action().id,
                )
              }
            >
              {action().label}
            </button>
          )}
        </For>
      </div>
      <Show when={open()}>
        <div class="module-body">
          <For each={props.node.fields}>
            {(field) => (
              <div class="module-field">
                <span class="key">{field().label}</span>
                <span class="value-cell">
                  <ValueView
                    preview={field().value}
                    actions={{
                      expand: (handle) => props.inspector.expandValue(handle),
                      openNode: (id) => props.inspector.openNode(id),
                    }}
                  />
                  <Show when={field().node}>
                    {(node) => (
                      <button
                        type="button"
                        class="link small"
                        title="Open this signal in the Inspector"
                        onClick={() => props.inspector.openNode(node())}
                      >
                        ↗
                      </button>
                    )}
                  </Show>
                </span>
              </div>
            )}
          </For>
          <For each={props.node.children}>
            {(child) => (
              <ModuleTree
                node={child()}
                instance={props.instance}
                depth={props.depth + 1}
                inspector={props.inspector}
                act={props.act}
              />
            )}
          </For>
          <Show when={props.node.more}>
            {(more) => <p class="meta">… {more()} more not shown</p>}
          </Show>
        </div>
      </Show>
    </section>
  )
}

import { batch, computed, effect, signal, untrack } from '@benosjs/core'
import { For, Show, type Child } from '@benosjs/dom'
import type {
  BindingSummary,
  NodeSummary,
  OwnerDetails,
  Preview,
} from '@benosjs/devtools'
import { cx, editText, errorMessage, parseEditValue } from './format.js'
import {
  BINDING_LIMIT,
  type Inspector,
  type NodeView,
  type OwnerView,
  type View,
} from './inspector.js'
import { ValueView, type ValueActions } from './Value.js'

/** The class that replays the change animation (alternating restarts it). */
export function flashClass(flash: number): string | null {
  if (flash === 0) return null
  return flash % 2 === 1 ? 'flash-a' : 'flash-b'
}

function valueActions(inspector: Inspector): ValueActions {
  return {
    expand: (handle) => inspector.expandValue(handle),
    invoke: (target) => inspector.invoke(target),
    openNode: (id) => inspector.openNode(id),
  }
}

function kindLabel(summary: NodeSummary | undefined): string {
  if (!summary) return 'node'
  if (summary.kind === 'state') return 'signal'
  if (summary.kind === 'effect') return `${summary.tier ?? 'user'} effect`
  return 'computed'
}

export function DetailsPane(props: { inspector: Inspector }) {
  // Keyed by the view object, so each page keeps its own state and a new
  // page starts fresh.
  const pages = computed(() => {
    const view = props.inspector.view()
    return view ? [view] : []
  })
  return (
    <div class="details">
      <For each={pages()}>
        {(view) => <Page view={view()} inspector={props.inspector} />}
      </For>
      <Show when={pages().length === 0}>
        <p class="empty">
          Select a component in the tree, or pick an element in the page.
        </p>
      </Show>
    </div>
  )
}

function Page(props: { view: View; inspector: Inspector }) {
  const owner = () => (props.view.kind === 'owner' ? props.view : null)
  const node = () => (props.view.kind === 'node' ? props.view : null)
  return (
    <div class="page">
      <Show when={props.inspector.stack().length > 1}>
        <div class="crumbs">
          <button
            type="button"
            class="action"
            onClick={() => props.inspector.back()}
          >
            ← Back
          </button>
        </div>
      </Show>
      <Show when={props.view.error()}>
        {(message) => (
          <p class="inline-error" role="alert">
            Could not load{' '}
            {props.view.kind === 'owner' ? 'this owner' : 'this node'}:{' '}
            {message()}
          </p>
        )}
      </Show>
      <Show when={owner()}>
        {(view) => <OwnerPage view={view()} inspector={props.inspector} />}
      </Show>
      <Show when={node()}>
        {(view) => <NodePage view={view()} inspector={props.inspector} />}
      </Show>
    </div>
  )
}

function Section(props: {
  title: string
  count?: number | undefined
  children?: Child
}) {
  return (
    <section class="section" aria-label={props.title}>
      <h3 class="section-title">
        {props.title}
        <Show when={props.count !== undefined}>
          <span class="count">{props.count}</span>
        </Show>
      </h3>
      {props.children}
    </section>
  )
}

function Empty(props: { text?: string }) {
  return <p class="none">{props.text ?? 'None'}</p>
}

function Loc(props: { loc: string | undefined; inspector: Inspector }) {
  return (
    <Show when={props.loc}>
      {(loc) => (
        <span class="loc" title={loc()}>
          {props.inspector.loc(loc())}
        </span>
      )}
    </Show>
  )
}

/** A link to a reactive node: its name, opening its details on click. */
export function NodeLink(props: {
  id: string
  inspector: Inspector
  withValue?: boolean
}) {
  const entry = () => props.inspector.node(props.id)
  const summary = () => entry().summary()
  return (
    <span class="node-link-wrap">
      <button
        type="button"
        class={cx('link', 'node-link', `k-${summary()?.kind ?? 'unknown'}`)}
        title={`${kindLabel(summary())} ${props.id}`}
        onClick={() => props.inspector.openNode(props.id)}
        onMouseenter={() => props.inspector.highlight({ node: props.id })}
        onMouseleave={() => props.inspector.highlight({})}
      >
        {summary()?.name ?? props.id}
      </button>
      <Show when={props.withValue ? summary()?.value : undefined}>
        {(value) => (
          <span class={cx('link-value', flashClass(entry().flash()))}>
            <ValueView
              preview={value()}
              actions={valueActions(props.inspector)}
            />
          </span>
        )}
      </Show>
    </span>
  )
}

function OwnerLink(props: { id: string; inspector: Inspector }) {
  const name = () => props.inspector.entry(props.id)?.summary().name
  return (
    <button
      type="button"
      class="link owner-link"
      title={`Owner ${props.id}`}
      onClick={() => props.inspector.openOwner(props.id)}
      onMouseenter={() => props.inspector.highlight({ owner: props.id })}
      onMouseleave={() => props.inspector.highlight({})}
    >
      {name() ?? props.id}
    </button>
  )
}

/**
 * The explicit actions on one node: Evaluate for a stale computed, Edit for
 * a signal made by `signal()`. Nothing here runs without a click, and Edit
 * asks again before it writes.
 */
function NodeControls(props: { id: string; inspector: Inspector }) {
  const summary = () => props.inspector.node(props.id).summary()
  const stale = () =>
    summary()?.kind === 'computed' && summary()?.fresh === false
  const editing = signal(false)
  const draft = signal('')
  const pending = signal<{ value: unknown; text: string } | null>(null)
  const error = signal<string | null>(null)
  const busy = signal(false)

  const evaluate = async (): Promise<void> => {
    batch(() => {
      busy.set(true)
      error.set(null)
    })
    try {
      await props.inspector.evaluate(props.id)
    } catch (reason) {
      error.set(errorMessage(reason))
    } finally {
      busy.set(false)
    }
  }
  const startEdit = (): void => {
    batch(() => {
      draft.set(editText(untrack(summary)?.value))
      pending.set(null)
      error.set(null)
      editing.set(true)
    })
  }
  const cancel = (): void => {
    batch(() => {
      editing.set(false)
      pending.set(null)
      error.set(null)
    })
  }
  const apply = (): void => {
    const parsed = parseEditValue(untrack(draft))
    batch(() => {
      if (parsed.ok) {
        error.set(null)
        pending.set({ value: parsed.value, text: untrack(draft).trim() })
      } else {
        pending.set(null)
        error.set(parsed.message)
      }
    })
  }
  const write = async (): Promise<void> => {
    const confirmed = untrack(pending)
    if (!confirmed) return
    busy.set(true)
    try {
      await props.inspector.writeState(props.id, confirmed.value)
      cancel()
    } catch (reason) {
      batch(() => {
        pending.set(null)
        error.set(errorMessage(reason))
      })
    } finally {
      busy.set(false)
    }
  }

  return (
    <>
      <Show when={stale()}>
        <span class="tag stale" title="The cached value may be out of date">
          stale
        </span>
        <button
          type="button"
          class="action"
          disabled={busy()}
          title="Run this computed in the page"
          onClick={() => void evaluate()}
        >
          Evaluate
        </button>
      </Show>
      <Show when={summary()?.editable && !editing()}>
        <button
          type="button"
          class="action"
          title="Write a new value to this signal"
          onClick={startEdit}
        >
          Edit
        </button>
      </Show>
      <Show when={editing()}>
        <div class="editor">
          <input
            class="editor-input"
            aria-label={`New value for ${summary()?.name ?? props.id}, as JSON`}
            spellcheck={false}
            autocomplete="off"
            value={draft()}
            ref={(input) => queueMicrotask(() => input.focus())}
            onInput={(event) => {
              const text = event.currentTarget.value
              batch(() => {
                draft.set(text)
                pending.set(null)
              })
            }}
            onKeydown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                if (untrack(pending)) void write()
                else apply()
              } else if (event.key === 'Escape') {
                event.preventDefault()
                cancel()
              }
            }}
          />
          <Show
            when={pending()}
            fallback={
              <>
                <button type="button" class="action" onClick={apply}>
                  Apply
                </button>
                <button type="button" class="action" onClick={cancel}>
                  Cancel
                </button>
              </>
            }
          >
            {(confirm) => (
              <span class="confirm" role="alert">
                Write <code>{confirm().text}</code> to{' '}
                {summary()?.name ?? props.id} in the page?
                <button
                  type="button"
                  class="action danger"
                  disabled={busy()}
                  onClick={() => void write()}
                >
                  Write
                </button>
                <button
                  type="button"
                  class="action"
                  onClick={() => pending.set(null)}
                >
                  Back
                </button>
              </span>
            )}
          </Show>
        </div>
      </Show>
      <Show when={error()}>
        {(message) => (
          <span class="inline-error" role="alert">
            {message()}
          </span>
        )}
      </Show>
    </>
  )
}

/** A signal or computed in a list: name, live value, version, actions. */
function NodeRow(props: { id: string; inspector: Inspector }) {
  const entry = () => props.inspector.node(props.id)
  const summary = () => entry().summary()
  return (
    <div class="row node-row" data-node={props.id}>
      <NodeLink id={props.id} inspector={props.inspector} />
      <span class={cx('row-value', flashClass(entry().flash()))}>
        <Show when={summary()?.value}>
          {(value) => (
            <ValueView
              preview={value()}
              actions={valueActions(props.inspector)}
            />
          )}
        </Show>
      </span>
      <Show when={summary()?.version !== undefined}>
        <span class="meta" title="Version">
          v{summary()?.version}
        </span>
      </Show>
      <NodeControls id={props.id} inspector={props.inspector} />
    </div>
  )
}

/** An effect in a list: name, tier, location. */
function EffectRow(props: { id: string; inspector: Inspector }) {
  const summary = () => props.inspector.node(props.id).summary()
  return (
    <div class="row effect-row">
      <NodeLink id={props.id} inspector={props.inspector} />
      <span class="tag">{summary()?.tier ?? 'user'}</span>
      <Loc loc={summary()?.loc} inspector={props.inspector} />
    </div>
  )
}

function bindingLabel(binding: BindingSummary): string {
  if (binding.kind === 'attribute') return binding.name ?? 'attribute'
  if (binding.kind === 'event') return `on${binding.name ?? ''}`
  return binding.kind
}

function BindingRow(props: { binding: BindingSummary; inspector: Inspector }) {
  let row: HTMLElement | undefined
  const marked = () => {
    const element = props.inspector.pickedElement()
    return element !== null && props.binding.element === element
  }
  effect(() => {
    if (marked()) row?.scrollIntoView?.({ block: 'nearest' })
  })
  return (
    <div
      class={cx('row', 'binding', marked() && 'picked')}
      data-element={props.binding.element}
      ref={(element) => (row = element)}
      onMouseenter={() => {
        const element = props.binding.element
        if (element) props.inspector.highlight({ element })
      }}
      onMouseleave={() => {
        if (props.binding.element) props.inspector.highlight({})
      }}
    >
      <span class="b-target">{props.binding.target}</span>
      <span class="b-kind">{bindingLabel(props.binding)}</span>
      <span class="b-arrow" aria-hidden="true">
        {props.binding.kind === 'event' ? '→' : '←'}
      </span>
      <span class="b-reads">
        <For each={props.binding.reads}>
          {(id) => <NodeLink id={id()} inspector={props.inspector} />}
        </For>
        <Show when={props.binding.reads.length === 0}>
          <span class="none-inline">
            {props.binding.kind === 'event' ? 'handler' : 'nothing'}
          </span>
        </Show>
      </span>
      <Loc loc={props.binding.loc} inspector={props.inspector} />
    </div>
  )
}

function ownerTitle(details: OwnerDetails): string {
  if (details.host) return `${details.name} → ${details.host}`
  return details.control ? `<${details.name}>` : details.name
}

function OwnerPage(props: { view: OwnerView; inspector: Inspector }) {
  return (
    <Show
      when={props.view.details()}
      fallback={
        <Show when={!props.view.error()}>
          <p class="none">Loading…</p>
        </Show>
      }
    >
      {(details) => (
        <OwnerBody
          details={details()}
          view={props.view}
          inspector={props.inspector}
        />
      )}
    </Show>
  )
}

function OwnerBody(props: {
  details: OwnerDetails
  view: OwnerView
  inspector: Inspector
}) {
  const ins = props.inspector
  const actions = valueActions(ins)
  const computeds = () =>
    props.details.computations.filter((node) => node.kind === 'computed')
  const userEffects = () =>
    props.details.computations.filter(
      (node) => node.kind === 'effect' && node.tier !== 'render',
    )
  const renderEffects = () =>
    props.details.computations.filter(
      (node) => node.kind === 'effect' && node.tier === 'render',
    )
  const showRender = signal(false)
  const bindings = () => {
    const all = props.details.bindings.map((binding, index) => ({
      index,
      binding,
    }))
    return props.view.allBindings() ? all : all.slice(0, BINDING_LIMIT)
  }
  return (
    <div class="owner-body">
      <header class="d-head">
        <h2
          class={cx(
            'd-name',
            props.details.control ? 'is-control' : 'is-component',
            props.details.disposed && 'disposed',
          )}
        >
          {ownerTitle(props.details)}
        </h2>
        <span class="tag">{props.details.control ?? props.details.kind}</span>
        <Show when={props.details.key !== undefined}>
          <span class="key">key {props.details.key}</span>
        </Show>
        <span class="spacer" />
        <Show when={props.details.definition}>
          {(handle) => (
            <button
              type="button"
              class="action"
              title="Open the component's source in the Sources panel"
              onClick={() => ins.revealDefinition(handle())}
            >
              ↗ definition
            </button>
          )}
        </Show>
      </header>
      <div class="d-meta">
        <Show when={props.details.loc}>
          <span>
            used at <Loc loc={props.details.loc} inspector={ins} />
          </span>
        </Show>
        <Show when={props.details.disposed}>
          <span class="tag">disposed</span>
        </Show>
        <Show when={props.details.boundary}>
          <span class="tag">error boundary</span>
        </Show>
        <Show when={props.details.pendingMounts > 0}>
          <span class="tag">{props.details.pendingMounts} pending mounts</span>
        </Show>
      </div>
      <Show when={props.details.props}>
        {(list) => (
          <Section title="Props" count={list().length}>
            <For each={list()} by={(prop) => prop[0]}>
              {(prop) => (
                <div class="row">
                  <span class="r-name">{prop()[0]}</span>
                  <ValueView
                    preview={prop()[1]}
                    actions={actions}
                    invokeTarget={
                      props.details.propsHandle
                        ? {
                            handle: props.details.propsHandle,
                            path: [prop()[0]],
                          }
                        : undefined
                    }
                  />
                </div>
              )}
            </For>
            <Show when={list().length === 0}>
              <Empty />
            </Show>
          </Section>
        )}
      </Show>
      <Section title="Signals" count={props.details.signals.length}>
        <For each={props.details.signals} by={(node) => node.id}>
          {(node) => <NodeRow id={node().id} inspector={ins} />}
        </For>
        <Show when={props.details.signals.length === 0}>
          <Empty />
        </Show>
      </Section>
      <Section title="Computations" count={props.details.computations.length}>
        <For each={computeds()} by={(node) => node.id}>
          {(node) => <NodeRow id={node().id} inspector={ins} />}
        </For>
        <For each={userEffects()} by={(node) => node.id}>
          {(node) => <EffectRow id={node().id} inspector={ins} />}
        </For>
        <Show when={renderEffects().length > 0}>
          <div class="row">
            <button
              type="button"
              class="tri"
              aria-expanded={showRender()}
              aria-label={
                showRender() ? 'Hide render effects' : 'Show render effects'
              }
              onClick={() => showRender.set(!showRender())}
            >
              {showRender() ? '▾' : '▸'}
            </button>
            <span class="none-inline">
              {renderEffects().length} render{' '}
              {renderEffects().length === 1 ? 'effect' : 'effects'}, one per
              binding
            </span>
          </div>
          <Show when={showRender()}>
            <For each={renderEffects()} by={(node) => node.id}>
              {(node) => <EffectRow id={node().id} inspector={ins} />}
            </For>
          </Show>
        </Show>
        <Show when={props.details.computations.length === 0}>
          <Empty />
        </Show>
      </Section>
      <Section title="Bindings" count={props.details.bindings.length}>
        <For each={bindings()} by={(item) => item.index}>
          {(item) => <BindingRow binding={item().binding} inspector={ins} />}
        </For>
        <Show
          when={
            !props.view.allBindings() &&
            props.details.bindings.length > BINDING_LIMIT
          }
        >
          <button
            type="button"
            class="action"
            onClick={() => ins.showAllBindings(props.view)}
          >
            Show all {props.details.bindings.length} bindings
          </button>
        </Show>
        <Show when={props.details.bindings.length === 0}>
          <Empty text="No bindings recorded" />
        </Show>
      </Section>
      <Section title="Context" count={props.details.contexts.length}>
        <For each={props.details.contexts} by={(context) => context[0]}>
          {(context) => (
            <div class="row">
              <span class="r-name">{context()[0]}</span>
              <ValueView preview={context()[1]} actions={actions} />
            </div>
          )}
        </For>
        <Show when={props.details.contexts.length === 0}>
          <Empty />
        </Show>
      </Section>
    </div>
  )
}

function NodePage(props: { view: NodeView; inspector: Inspector }) {
  return (
    <Show
      when={props.view.details()}
      fallback={
        <Show when={!props.view.error()}>
          <p class="none">Loading…</p>
        </Show>
      }
    >
      <NodeBody view={props.view} inspector={props.inspector} />
    </Show>
  )
}

/** One level of a node's neighborhood, with the next level under each. */
function Neighbors(props: {
  ids: readonly string[]
  next: (id: string) => string[]
  inspector: Inspector
}) {
  return (
    <ul class="neighbors">
      <For each={props.ids}>
        {(id) => (
          <li>
            <NodeLink id={id()} inspector={props.inspector} withValue />
            <Show when={props.next(id()).length > 0}>
              <ul class="neighbors nested">
                <For each={props.next(id())}>
                  {(further) => (
                    <li>
                      <NodeLink
                        id={further()}
                        inspector={props.inspector}
                        withValue
                      />
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          </li>
        )}
      </For>
    </ul>
  )
}

function NodeBody(props: { view: NodeView; inspector: Inspector }) {
  const ins = props.inspector
  const entry = () => ins.node(props.view.id)
  const summary = () => entry().summary()
  const details = () => props.view.details()
  const edges = () => props.view.graph()?.edges ?? []
  const sourcesOf = (id: string): string[] =>
    edges()
      .filter((edge) => edge[1] === id)
      .map((edge) => edge[0])
  const subscribersOf = (id: string): string[] =>
    edges()
      .filter((edge) => edge[0] === id)
      .map((edge) => edge[1])
  const error = (): Preview | undefined => details()?.error
  return (
    <div class="node-body">
      <header class="d-head">
        <h2 class="d-name is-node">{summary()?.name ?? props.view.id}</h2>
        <span class="tag">{kindLabel(summary())}</span>
        <span class="spacer" />
        <Loc loc={summary()?.loc} inspector={ins} />
      </header>
      <dl class="facts">
        <Show when={summary()?.kind !== 'effect'}>
          <dt>value</dt>
          <dd class={cx('row-value', flashClass(entry().flash()))}>
            <Show
              when={summary()?.value}
              fallback={<span class="none-inline">—</span>}
            >
              {(value) => (
                <ValueView preview={value()} actions={valueActions(ins)} />
              )}
            </Show>
            <NodeControls id={props.view.id} inspector={ins} />
          </dd>
        </Show>
        <Show when={summary()?.version !== undefined}>
          <dt>version</dt>
          <dd>{summary()?.version}</dd>
        </Show>
        <Show when={summary()?.status !== undefined}>
          <dt>status</dt>
          <dd>{summary()?.status}</dd>
        </Show>
        <Show when={summary()?.live !== undefined}>
          <dt>live</dt>
          <dd>{summary()?.live ? 'yes' : 'no (unobserved)'}</dd>
        </Show>
        <Show when={summary()?.fresh !== undefined}>
          <dt>fresh</dt>
          <dd>{summary()?.fresh ? 'yes' : 'no (stale)'}</dd>
        </Show>
        <Show when={details()?.owner}>
          {(owner) => (
            <>
              <dt>owner</dt>
              <dd>
                <OwnerLink id={owner()} inspector={ins} />
              </dd>
            </>
          )}
        </Show>
        <Show when={details()?.createdIn}>
          {(owner) => (
            <>
              <dt>created in</dt>
              <dd>
                <OwnerLink id={owner()} inspector={ins} />
              </dd>
            </>
          )}
        </Show>
      </dl>
      <Show when={error()}>
        {(value) => (
          <Section title="Error">
            <div class="row inline-error">
              <ValueView preview={value()} actions={valueActions(ins)} />
            </div>
          </Section>
        )}
      </Show>
      <Show when={details()?.binding}>
        {(binding) => (
          <Section title="Binding">
            <BindingRow binding={binding()} inspector={ins} />
          </Section>
        )}
      </Show>
      <Section title="Sources" count={details()?.sources.length ?? 0}>
        <Neighbors
          ids={details()?.sources ?? []}
          next={sourcesOf}
          inspector={ins}
        />
        <Show when={(details()?.sources.length ?? 0) === 0}>
          <Empty text="Reads nothing" />
        </Show>
      </Section>
      <Section title="Subscribers" count={details()?.subscribers.length ?? 0}>
        <Neighbors
          ids={details()?.subscribers ?? []}
          next={subscribersOf}
          inspector={ins}
        />
        <Show when={(details()?.subscribers.length ?? 0) === 0}>
          <Empty text="Nothing reads it" />
        </Show>
      </Section>
    </div>
  )
}

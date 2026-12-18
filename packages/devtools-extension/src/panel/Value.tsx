import { batch, computed, effect, signal } from '@benosjs/core'
import { For, Show } from '@benosjs/dom'
import type { Preview } from '@benosjs/devtools'
import {
  bracketsOf,
  entrySeparator,
  errorMessage,
  expandable,
  objectLabel,
  previewClass,
  shortText,
  showsKeys,
} from './format.js'

type ObjectPreview = Extract<Preview, { t: 'object' }>
type FunctionPreview = Extract<Preview, { t: 'function' }>

export interface InvokeTarget {
  handle: string
  path: string[]
}

/** What a value needs from the panel: reading deeper, and the explicit Invoke. */
export interface ValueActions {
  expand(handle: string): Promise<Preview>
  /** Runs one getter; offered only where this is given. */
  invoke?: ((target: InvokeTarget) => Promise<Preview>) | undefined
  /** Opens a Benos accessor's node. */
  openNode?: ((id: string) => void) | undefined
}

/** Entries shown inside a collapsed object's line. */
const INLINE = 5

/**
 * A value preview, compactly, like a browser console: strings quoted,
 * numbers as given, objects as `Class {a: 1, …}` with a triangle that loads
 * the next level through `value.expand`. Every string is rendered as text.
 */
export function ValueView(props: {
  preview: Preview
  actions: ValueActions
  /** Where a getter lives, for its Invoke button. */
  invokeTarget?: InvokeTarget | undefined
}) {
  const object = computed(() =>
    props.preview.t === 'object' ? props.preview : null,
  )
  const fn = computed(() =>
    props.preview.t === 'function' ? props.preview : null,
  )
  const getter = computed(() => props.preview.t === 'getter')
  const plain = computed(() => !object() && !fn() && !getter())
  return (
    <span class="value">
      <Show when={plain()}>
        <span
          class={previewClass(props.preview)}
          title={
            props.preview.t === 'string' && props.preview.length !== undefined
              ? `${props.preview.length} characters; the first 200 are shown`
              : undefined
          }
        >
          {shortText(props.preview, 200)}
        </span>
      </Show>
      <Show when={fn()}>
        {(value) => <FunctionValue preview={value()} actions={props.actions} />}
      </Show>
      <Show when={getter()}>
        <GetterValue actions={props.actions} target={props.invokeTarget} />
      </Show>
      <Show when={object()}>
        {(value) => <ObjectValue preview={value()} actions={props.actions} />}
      </Show>
    </span>
  )
}

function FunctionValue(props: {
  preview: FunctionPreview
  actions: ValueActions
}) {
  const label = () => `ƒ ${props.preview.name}`.trimEnd()
  return (
    <Show
      when={
        props.preview.node && props.actions.openNode ? props.preview.node : null
      }
      fallback={<span class="v-function">{label()}</span>}
    >
      {(id) => (
        <button
          type="button"
          class="link v-function"
          title="A Benos accessor: open its node"
          onClick={() => props.actions.openNode?.(id())}
        >
          {label()}
        </button>
      )}
    </Show>
  )
}

/** An accessor property: never read unless the user clicks Invoke. */
function GetterValue(props: {
  actions: ValueActions
  target: InvokeTarget | undefined
}) {
  const result = signal<Preview | null>(null)
  const error = signal<string | null>(null)
  const busy = signal(false)
  const run = async (): Promise<void> => {
    const invoke = props.actions.invoke
    const target = props.target
    if (!invoke || !target) return
    batch(() => {
      busy.set(true)
      error.set(null)
    })
    try {
      const value = await invoke(target)
      batch(() => {
        result.set(value)
        busy.set(false)
      })
    } catch (reason) {
      batch(() => {
        error.set(errorMessage(reason))
        busy.set(false)
      })
    }
  }
  return (
    <Show
      when={result()}
      fallback={
        <span class="getter">
          <span class="v-muted">(getter)</span>
          <Show when={props.actions.invoke && props.target}>
            <button
              type="button"
              class="action"
              disabled={busy()}
              title="Run this getter in the page"
              onClick={() => void run()}
            >
              Invoke
            </button>
          </Show>
          <Show when={error()}>
            {(message) => <span class="inline-error">{message()}</span>}
          </Show>
        </span>
      }
    >
      {(value) => <ValueView preview={value()} actions={props.actions} />}
    </Show>
  )
}

function ObjectValue(props: { preview: ObjectPreview; actions: ValueActions }) {
  const open = signal(false)
  const fetched = signal<ObjectPreview | null>(null)
  const loading = signal(false)
  const error = signal<string | null>(null)
  let attempted: string | null = null

  const loaded = computed(() => {
    const preview = props.preview
    if (Array.isArray(preview.entries))
      return { entries: preview.entries, more: preview.more ?? 0 }
    const deeper = fetched()
    if (deeper && deeper.handle === preview.handle && deeper.entries)
      return { entries: deeper.entries, more: deeper.more ?? 0 }
    return null
  })

  // An open object without its entries loads them, again after the value
  // changes to another object.
  effect(() => {
    if (!open()) return
    const preview = props.preview
    if (Array.isArray(preview.entries) || attempted === preview.handle) return
    attempted = preview.handle
    batch(() => {
      loading.set(true)
      error.set(null)
    })
    props.actions.expand(preview.handle).then(
      (result) =>
        batch(() => {
          if (result.t === 'object') fetched.set(result)
          else error.set('The value can no longer be expanded.')
          loading.set(false)
        }),
      (reason: unknown) =>
        batch(() => {
          error.set(errorMessage(reason))
          loading.set(false)
        }),
    )
  })

  const inline = computed(() => {
    const list = loaded()
    if (!list) return null
    const keys = showsKeys(props.preview)
    return {
      items: list.entries.slice(0, INLINE).map(([key, value], index) => ({
        index,
        key: keys ? key : null,
        text: shortText(value, 24),
        tone: previewClass(value),
      })),
      more: list.entries.length > INLINE || list.more > 0,
    }
  })
  const label = () =>
    inline() ? objectLabel(props.preview) : objectLabel(props.preview, true)

  return (
    <span class="v-object-wrap">
      <Show when={expandable(props.preview)}>
        <button
          type="button"
          class="tri"
          aria-expanded={open()}
          aria-label={open() ? 'Collapse value' : 'Expand value'}
          onClick={() => open.set(!open())}
        >
          {open() ? '▾' : '▸'}
        </button>
      </Show>
      <span class="v-object">{label()}</span>
      <Show when={inline()}>
        {(line) => (
          <span class="v-inline">
            <Show when={label() !== ''}> </Show>
            {bracketsOf(props.preview)[0]}
            <For each={line().items} by={(item) => item.index}>
              {(item) => (
                <>
                  <Show when={item().index > 0}>, </Show>
                  <Show when={item().key !== null}>
                    <span class="v-key">{item().key}</span>
                    {entrySeparator(props.preview)}
                  </Show>
                  <span class={item().tone}>{item().text}</span>
                </>
              )}
            </For>
            <Show when={line().more}>, …</Show>
            {bracketsOf(props.preview)[1]}
          </span>
        )}
      </Show>
      <Show when={open()}>
        <div class="v-children">
          <Show when={loaded()}>
            {(list) => (
              <>
                <For each={list().entries} by={(entry) => entry[0]}>
                  {(entry) => (
                    <div class="v-entry">
                      <span class="v-key">{entry()[0]}</span>
                      <span class="v-sep">{entrySeparator(props.preview)}</span>
                      <ValueView
                        preview={entry()[1]}
                        actions={props.actions}
                        invokeTarget={{
                          handle: props.preview.handle,
                          path: [entry()[0]],
                        }}
                      />
                    </div>
                  )}
                </For>
                <Show when={list().more > 0}>
                  <div class="v-entry v-muted">… {list().more} more</div>
                </Show>
              </>
            )}
          </Show>
          <Show when={loading()}>
            <div class="v-entry v-muted">Loading…</div>
          </Show>
          <Show when={error()}>
            {(message) => <div class="v-entry inline-error">{message()}</div>}
          </Show>
        </div>
      </Show>
    </span>
  )
}

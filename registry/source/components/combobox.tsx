import { computed, createUniqueId, effect, signal } from '@benosjs/core'
import { For, mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export interface ComboboxItem {
  value: string
  label: string
  disabled?: boolean
}

export type ComboboxProps = Omit<
  JSX.IntrinsicElements['input'],
  | 'class'
  | 'ref'
  | 'type'
  | 'value'
  | 'defaultValue'
  | 'children'
  | 'role'
  | 'disabled'
  | 'onInput'
  | 'onKeydown'
  | 'onBlur'
  | 'items'
> & {
  /** The id of the input. Generated when omitted. */
  id?: string
  /** Class for the root. */
  class?: string
  /** Visible label; names the input and the list. */
  label: string
  items: readonly ComboboxItem[]
  /** Controlled selected value; `null` for none. */
  value?: string | null
  /** Initial selected value when uncontrolled. */
  defaultValue?: string | null
  onValueChange?: (value: string | null) => void
  /** Shown in the popup when no item matches. */
  emptyMessage?: string
  /** Accessible name of the button that opens the list. */
  toggleLabel?: string
  invalid?: boolean
  disabled?: boolean
  /** Receives the text input. */
  ref?: (element: HTMLInputElement) => void
}

/** Case- and accent-insensitive comparison key. */
export function comboboxKey(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()
}

export function Combobox(props: ComboboxProps): JSX.Element {
  const merged = mergeProps(
    {
      emptyMessage: 'No results.',
      toggleLabel: 'Show options',
      invalid: false,
      disabled: false,
      autocomplete: 'off',
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'ref',
    'label',
    'items',
    'value',
    'defaultValue',
    'onValueChange',
    'emptyMessage',
    'toggleLabel',
    'invalid',
    'disabled',
    'name',
    'form',
    'aria-invalid',
  ] as const)
  const id = local.id ?? createUniqueId()
  const listId = id + '-listbox'
  const labelId = id + '-label'
  const optionId = (index: number) => id + '-option-' + index

  const uncontrolled = signal<string | null>(local.defaultValue ?? null)
  const selected = () => (local.value === undefined ? uncontrolled() : local.value)
  const labelOf = (value: string | null) =>
    value === null ? '' : (local.items.find((item) => item.value === value)?.label ?? '')
  const text = signal(labelOf(selected()))
  const open = signal(false)
  // Filter only after the user types; opening with the button or arrows shows every item.
  const filtering = signal(false)
  const highlighted = signal<string | null>(null)
  const ariaInvalid = () =>
    local.invalid || local['aria-invalid'] === true || local['aria-invalid'] === 'true'
      ? 'true'
      : undefined

  const visible = computed(() => {
    const entries = local.items.map((item, index) => ({ item, index }))
    if (!filtering()) return entries
    const query = comboboxKey(text().trim())
    return query === ''
      ? entries
      : entries.filter(({ item }) => comboboxKey(item.label).includes(query))
  })
  const enabled = () => visible().filter(({ item }) => !item.disabled)
  const activeIndex = () => {
    const value = highlighted()
    return value === null ? -1 : (visible().find(({ item }) => item.value === value)?.index ?? -1)
  }
  let input: HTMLInputElement | undefined
  let listbox: HTMLUListElement | undefined

  // Follow a controlled value: show its label unless the user is typing.
  effect(() => {
    const label = labelOf(selected())
    if (!filtering()) text.set(label)
  })

  // A highlighted option that is filtered out loses the highlight.
  effect(() => {
    const value = highlighted()
    if (value !== null && !enabled().some(({ item }) => item.value === value)) highlighted.set(null)
  })

  // Keep the highlighted option in view.
  effect(() => {
    const index = activeIndex()
    if (!open() || index === -1 || !listbox) return
    listbox.querySelector('#' + CSS.escape(optionId(index)))?.scrollIntoView({ block: 'nearest' })
  })

  function show(highlight?: 'first' | 'last'): void {
    filtering.set(false)
    open.set(true)
    const list = enabled()
    if (highlight === 'first') highlighted.set(list[0]?.item.value ?? null)
    else if (highlight === 'last') highlighted.set(list[list.length - 1]?.item.value ?? null)
    else highlighted.set(null)
  }

  function hide(): void {
    open.set(false)
    highlighted.set(null)
  }

  function choose(item: ComboboxItem): void {
    if (item.disabled) return
    const previous = selected()
    uncontrolled.set(item.value)
    filtering.set(false)
    hide()
    if (previous !== item.value) local.onValueChange?.(item.value)
    // A controlled combobox that was not updated shows its own value again.
    text.set(labelOf(selected()))
  }

  function clear(): void {
    filtering.set(false)
    if (selected() !== null) {
      uncontrolled.set(null)
      local.onValueChange?.(null)
    }
    text.set(labelOf(selected()))
  }

  function move(delta: 1 | -1): void {
    const list = enabled()
    if (list.length === 0) return
    const current = list.findIndex(({ item }) => item.value === highlighted())
    const next =
      current === -1
        ? delta === 1
          ? 0
          : list.length - 1
        : (current + delta + list.length) % list.length
    highlighted.set(list[next]?.item.value ?? null)
  }

  function onKeydown(event: KeyboardEvent & { currentTarget: HTMLInputElement }): void {
    if (event.ctrlKey || event.metaKey) return
    const target = event.currentTarget
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        if (event.altKey) {
          if (!open()) show()
        } else if (!open()) {
          show('first')
        } else {
          move(1)
        }
        return
      case 'ArrowUp':
        event.preventDefault()
        if (event.altKey) {
          if (open()) hide()
        } else if (!open()) {
          show('last')
        } else {
          move(-1)
        }
        return
      case 'Home':
      case 'End':
        // With an option highlighted, return to editing at the start or end of the text.
        if (highlighted() === null) return
        event.preventDefault()
        highlighted.set(null)
        target.setSelectionRange(
          event.key === 'Home' ? 0 : target.value.length,
          event.key === 'Home' ? 0 : target.value.length,
        )
        return
      case 'Enter': {
        if (!open()) return
        const value = highlighted()
        const item = local.items.find((entry) => entry.value === value)
        event.preventDefault()
        if (item) choose(item)
        else hide()
        return
      }
      case 'Escape':
        if (open()) {
          event.preventDefault()
          hide()
        } else if (text() !== '' || selected() !== null) {
          event.preventDefault()
          clear()
        }
        return
      case 'Tab': {
        // Tab accepts the highlighted option, as in the APG example.
        const value = highlighted()
        const item = local.items.find((entry) => entry.value === value)
        if (open() && item) choose(item)
        return
      }
      default:
        return
    }
  }

  function onBlur(): void {
    hide()
    if (!filtering()) return
    filtering.set(false)
    // Typed text that was never chosen: an empty field clears, other text reverts.
    if (text().trim() === '') clear()
    else text.set(labelOf(selected()))
  }

  const ref = (element: HTMLInputElement) => {
    input = element
    local.ref?.(element)
  }

  return (
    <div
      class={['benos-combobox', local.class].filter(Boolean).join(' ')}
      data-state={open() ? 'open' : 'closed'}
      data-invalid={ariaInvalid() ? 'true' : undefined}
      data-disabled={local.disabled ? 'true' : undefined}
    >
      <label class="benos-combobox__label" id={labelId} for={id} dir="auto">
        {local.label}
      </label>
      <div class="benos-combobox__control">
        <input
          {...native}
          id={id}
          type="text"
          role="combobox"
          class="benos-combobox__input"
          aria-autocomplete="list"
          aria-expanded={open() ? 'true' : 'false'}
          aria-controls={listId}
          aria-activedescendant={activeIndex() === -1 ? undefined : optionId(activeIndex())}
          aria-invalid={ariaInvalid()}
          disabled={local.disabled}
          value={text()}
          dir="auto"
          onInput={(event) => {
            text.set(event.currentTarget.value)
            filtering.set(true)
            open.set(true)
            highlighted.set(null)
          }}
          onKeydown={onKeydown}
          onBlur={onBlur}
          ref={ref}
        />
        <button
          type="button"
          class="benos-combobox__toggle"
          tabIndex={-1}
          aria-label={local.toggleLabel}
          aria-expanded={open() ? 'true' : 'false'}
          aria-controls={listId}
          disabled={local.disabled}
          onPointerdown={(event) => event.preventDefault()}
          onClick={() => {
            if (open()) hide()
            else show()
            input?.focus()
          }}
        >
          <span class="benos-combobox__chevron" aria-hidden="true" />
        </button>
        {local.name !== undefined && (
          <input type="hidden" name={local.name} form={local.form} value={selected() ?? ''} />
        )}
      </div>
      <div class="benos-combobox__popup" hidden={!open()}>
        <ul
          class="benos-combobox__listbox"
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          hidden={visible().length === 0}
          ref={(element) => (listbox = element)}
        >
          <For each={visible()} by={(entry) => entry.item.value}>
            {(entry) => (
              <li
                id={optionId(entry().index)}
                role="option"
                class="benos-combobox__option"
                aria-selected={highlighted() === entry().item.value ? 'true' : 'false'}
                aria-disabled={entry().item.disabled ? 'true' : undefined}
                data-highlighted={highlighted() === entry().item.value ? 'true' : undefined}
                data-checked={selected() === entry().item.value ? 'true' : undefined}
                dir="auto"
                onPointerdown={(event) => event.preventDefault()}
                onPointermove={() => {
                  if (!entry().item.disabled) highlighted.set(entry().item.value)
                }}
                onClick={() => choose(entry().item)}
              >
                <span class="benos-combobox__check" aria-hidden="true" />
                {entry().item.label}
              </li>
            )}
          </For>
        </ul>
        <p class="benos-combobox__empty" role="status" dir="auto">
          {open() && visible().length === 0 ? local.emptyMessage : ''}
        </p>
      </div>
    </div>
  )
}

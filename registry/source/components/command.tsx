import { computed, createUniqueId, onCleanup, onMount, signal, untrack } from '@benosjs/core'
import { createDialog } from '@benosjs/primitives/dialog'
import { For, mergeProps, Portal, Show, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import type { DialogOptions } from '@benosjs/primitives/dialog'
import { createOverlayHost } from './overlay-host.js'

export interface CommandItem {
  /** Unique value; also matched by the filter. */
  value: string
  label: string
  /** Extra search terms. */
  keywords?: readonly string[]
  /** Visible shortcut hint, for example "⌘S". */
  shortcut?: string
  disabled?: boolean
  onSelect?: (value: string) => void
}

export interface CommandGroup {
  heading: string
  items: readonly CommandItem[]
}

export type CommandFilter = (item: CommandItem, search: string) => boolean

export type CommandProps = Omit<
  JSX.IntrinsicElements['div'],
  'class' | 'ref' | 'children' | 'onSelect' | 'filter'
> & {
  id?: string
  class?: string
  /** Accessible name of the search box and the list. */
  label: string
  groups: readonly CommandGroup[]
  placeholder?: string
  /** Shown and announced when nothing matches. */
  emptyMessage?: string
  /** Search text (controlled). */
  search?: string
  defaultSearch?: string
  onSearchChange?: (search: string) => void
  /** Custom matcher. Defaults to a case-insensitive match on label, value and keywords. */
  filter?: CommandFilter
  /** Wrap from the last item to the first with the arrow keys. Default false. */
  loop?: boolean
  onSelect?: (item: CommandItem) => void
  ref?: (element: HTMLDivElement) => void
}

export const defaultCommandFilter: CommandFilter = (item, search) => {
  const query = search.trim().toLocaleLowerCase()
  if (!query) return true
  return [item.label, item.value, ...(item.keywords ?? [])].some((text) =>
    text.toLocaleLowerCase().includes(query),
  )
}

/**
 * A command menu: a combobox search box that filters a grouped listbox.
 * Focus stays in the search box; the active option is tracked with
 * `aria-activedescendant`.
 */
export function Command(props: CommandProps): JSX.Element {
  const merged = mergeProps(
    {
      placeholder: 'Type a command or search…',
      emptyMessage: 'No results found.',
      filter: defaultCommandFilter,
      loop: false,
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'ref',
    'label',
    'groups',
    'placeholder',
    'emptyMessage',
    'search',
    'defaultSearch',
    'onSearchChange',
    'filter',
    'loop',
    'onSelect',
  ] as const)
  const id = local.id ?? createUniqueId()
  const listId = id + '-list'
  const internalSearch = signal(untrack(() => local.defaultSearch ?? ''))
  const search = () => local.search ?? internalSearch()
  const optionIds = computed(() => {
    const ids = new Map<string, string>()
    local.groups.forEach((group, groupIndex) =>
      group.items.forEach((item, itemIndex) =>
        ids.set(item.value, `${id}-option-${groupIndex}-${itemIndex}`),
      ),
    )
    return ids
  })
  const filtered = computed(() =>
    local.groups
      .map((group) => ({
        heading: group.heading,
        items: group.items.filter((item) => local.filter(item, search())),
      }))
      .filter((group) => group.items.length > 0),
  )
  const enabled = computed(() =>
    filtered()
      .flatMap((group) => group.items)
      .filter((item) => !item.disabled),
  )
  const requested = signal<string | null>(null)
  const active = computed(() => {
    const items = enabled()
    const wanted = requested()
    return items.find((item) => item.value === wanted) ?? items[0]
  })
  const empty = () => filtered().length === 0

  function scrollActive(): void {
    queueMicrotask(() => {
      const value = active()?.value
      const element =
        value === undefined ? null : document.getElementById(optionIds().get(value) ?? '')
      element?.scrollIntoView({ block: 'nearest' })
    })
  }

  function setActive(item: CommandItem | undefined): void {
    if (!item) return
    requested.set(item.value)
    scrollActive()
  }

  function select(item: CommandItem | undefined): void {
    if (!item || item.disabled) return
    item.onSelect?.(item.value)
    local.onSelect?.(item)
  }

  const onKeydown = (event: KeyboardEvent) => {
    if (event.isComposing) return
    const items = enabled()
    const index = items.findIndex((item) => item.value === active()?.value)
    const step = (direction: 1 | -1) => {
      if (items.length === 0) return undefined
      const next = index + direction
      if (next < 0) return local.loop ? items[items.length - 1] : items[0]
      if (next >= items.length) return local.loop ? items[0] : items[items.length - 1]
      return items[next]
    }
    switch (event.key) {
      case 'ArrowDown':
        setActive(step(1))
        break
      case 'ArrowUp':
        setActive(step(-1))
        break
      case 'Home':
        setActive(items[0])
        break
      case 'End':
        setActive(items[items.length - 1])
        break
      case 'Enter':
        select(active())
        break
      default:
        return
    }
    event.preventDefault()
  }

  const ref = (element: HTMLDivElement) => local.ref?.(element)

  return (
    <div
      {...native}
      id={id}
      class={['benos-command', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      <div class="benos-command__search">
        <svg class="benos-command__search-icon" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="7" cy="7" r="4.5" />
          <line x1="10.5" y1="10.5" x2="14" y2="14" />
        </svg>
        <input
          class="benos-command__input"
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label={local.label}
          aria-activedescendant={
            active() === undefined ? undefined : optionIds().get(active()?.value ?? '')
          }
          autocomplete="off"
          spellcheck={false}
          dir="auto"
          placeholder={local.placeholder}
          value={search()}
          onInput={(event) => {
            const value = event.currentTarget.value
            internalSearch.set(value)
            requested.set(null)
            local.onSearchChange?.(value)
            scrollActive()
          }}
          onKeydown={onKeydown}
        />
      </div>
      <div class="benos-command__list" id={listId} role="listbox" aria-label={local.label}>
        <For each={filtered()} by={(group) => group.heading}>
          {(group) => {
            const headingId = id + '-group-' + group().heading.replace(/\W+/g, '-')
            return (
              <div class="benos-command__group" role="group" aria-labelledby={headingId}>
                <div
                  class="benos-command__group-heading"
                  id={headingId}
                  aria-hidden="true"
                  dir="auto"
                >
                  {group().heading}
                </div>
                <For each={group().items} by={(item) => item.value}>
                  {(entry) => {
                    const item = entry()
                    const isActive = () => active()?.value === item.value
                    return (
                      <div
                        class="benos-command__item"
                        id={optionIds().get(item.value)}
                        role="option"
                        aria-selected={isActive() ? 'true' : 'false'}
                        aria-disabled={item.disabled ? 'true' : undefined}
                        data-value={item.value}
                        data-active={isActive() ? '' : undefined}
                        onMousedown={(event) => event.preventDefault()}
                        onPointermove={() => {
                          if (!item.disabled && !isActive()) requested.set(item.value)
                        }}
                        onClick={() => select(item)}
                      >
                        <span class="benos-command__label" dir="auto">
                          {item.label}
                        </span>
                        {item.shortcut !== undefined && (
                          <kbd class="benos-command__shortcut">{item.shortcut}</kbd>
                        )}
                      </div>
                    )
                  }}
                </For>
              </div>
            )
          }}
        </For>
      </div>
      <div
        class={['benos-command__empty', empty() ? undefined : 'benos-command__empty--hidden']
          .filter(Boolean)
          .join(' ')}
        role="status"
        dir="auto"
      >
        {empty() ? local.emptyMessage : ''}
      </div>
    </div>
  )
}

export type CommandDialogProps = Omit<CommandProps, 'ref'> &
  Pick<DialogOptions, 'open' | 'defaultOpen' | 'onOpenChange' | 'dir'> & {
    /** Accessible name of the dialog. Default "Command palette". */
    title?: string
    /** Content of an optional trigger button. */
    trigger?: Child
    triggerVariant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
    triggerSize?: 'sm' | 'md' | 'lg'
    /** Open and close with Ctrl+K / ⌘K. Default false. */
    shortcut?: boolean
    /** Close after an item is selected. Default true. */
    closeOnSelect?: boolean
    dialogClass?: string
    ref?: (element: HTMLDivElement) => void
  }

/** The command menu in a modal dialog, optionally opened with Ctrl+K / ⌘K. */
export function CommandDialog(props: CommandDialogProps): JSX.Element {
  const merged = mergeProps(
    {
      title: 'Command palette',
      triggerVariant: 'outline' as const,
      triggerSize: 'md' as const,
      shortcut: false,
      closeOnSelect: true,
    },
    props,
  )
  const [local, commandProps] = splitProps(merged, [
    'open',
    'defaultOpen',
    'onOpenChange',
    'dir',
    'title',
    'trigger',
    'triggerVariant',
    'triggerSize',
    'shortcut',
    'closeOnSelect',
    'dialogClass',
    'onSelect',
    'ref',
  ] as const)
  let rootElement: HTMLDivElement | undefined
  let contentElement: HTMLElement | undefined
  const target = createOverlayHost(
    () => rootElement,
    () => local.dir,
  )
  const machine = createDialog(
    () => ({
      ...(local.open === undefined ? {} : { open: local.open }),
      ...(local.defaultOpen === undefined ? {} : { defaultOpen: local.defaultOpen }),
      modal: true,
      trapFocus: true,
      preventScroll: true,
      closeOnEscape: true,
      closeOnInteractOutside: true,
      restoreFocus: true,
      initialFocusEl: () =>
        contentElement?.querySelector<HTMLElement>('.benos-command__input') ?? null,
      ...(local.dir === undefined ? {} : { dir: local.dir }),
      ...(local.onOpenChange === undefined ? {} : { onOpenChange: local.onOpenChange }),
    }),
    () => rootElement,
  )
  const api = machine.api

  onMount(() => {
    const onKeydown = (event: KeyboardEvent) => {
      if (!local.shortcut || event.altKey || event.shiftKey) return
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      api().setOpen(!api().open)
    }
    document.addEventListener('keydown', onKeydown)
    onCleanup(() => document.removeEventListener('keydown', onKeydown))
  })

  const machineTriggerRef = api().getTriggerProps().ref as
    ((element: HTMLButtonElement) => void) | undefined
  const ref = (element: HTMLDivElement) => {
    rootElement = element
    local.ref?.(element)
  }

  return (
    <div class={['benos-command-dialog', local.dialogClass].filter(Boolean).join(' ')} ref={ref}>
      {local.trigger !== undefined && (
        <button
          {...api().getTriggerProps()}
          ref={(element: HTMLButtonElement) => machineTriggerRef?.(element)}
          type="button"
          tabIndex={0}
          dir="auto"
          class={[
            'benos-button',
            'benos-button--' + local.triggerVariant,
            'benos-button--' + local.triggerSize,
          ].join(' ')}
        >
          {local.trigger}
        </button>
      )}
      <Show when={api().open}>
        <Portal mount={target()}>
          <div class="benos-command-dialog__positioner" {...api().getPositionerProps()}>
            <div class="benos-command-dialog__backdrop" {...api().getBackdropProps()} />
            <section
              class="benos-command-dialog__content"
              {...api().getContentProps()}
              ref={(element: HTMLElement) => {
                contentElement = element
              }}
            >
              <h2 class="benos-command-dialog__title" {...api().getTitleProps()} dir="auto">
                {local.title}
              </h2>
              <Command
                {...commandProps}
                onSelect={(item) => {
                  local.onSelect?.(item)
                  if (local.closeOnSelect) api().setOpen(false)
                }}
              />
            </section>
          </div>
        </Portal>
      </Show>
    </div>
  )
}

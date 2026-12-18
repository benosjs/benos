import { createUniqueId, untrack } from '@benosjs/core'
import { createMenu } from '@benosjs/primitives/menu'
import { mergeProps, Portal, Show, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import type { MenuOptions } from '@benosjs/primitives/menu'
import { createOverlayHost } from './overlay-host.js'

export interface ContextMenuItem {
  value: string
  label: string
  disabled?: boolean
}

export type ContextMenuProps = Pick<
  MenuOptions,
  'closeOnSelect' | 'loopFocus' | 'typeahead' | 'dir' | 'onOpenChange' | 'onSelect'
> & {
  id?: string
  class?: string
  /** Accessible name of the focusable area that owns the menu. */
  label: string
  /** Screen reader hint describing how to open the menu from the keyboard. */
  instructions?: string
  items: readonly ContextMenuItem[]
  /** Content of the right-click area. */
  children: Child
  ref?: (element: HTMLDivElement) => void
}

/**
 * A menu opened by right-click, long-press, Shift+F10 or the Menu key on a
 * focusable area. Escape and selection return focus to the area.
 */
export function ContextMenu(props: ContextMenuProps): JSX.Element {
  const merged = mergeProps(
    {
      closeOnSelect: true,
      loopFocus: true,
      typeahead: true,
      instructions: 'Press Shift+F10 or the Menu key to open the context menu.',
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'ref',
    'label',
    'instructions',
    'items',
    'children',
    'closeOnSelect',
    'loopFocus',
    'typeahead',
    'dir',
    'onOpenChange',
    'onSelect',
  ] as const)
  let rootElement: HTMLDivElement | undefined
  let areaElement: HTMLDivElement | undefined
  const hintId = (untrack(() => local.id) ?? createUniqueId()) + '-hint'
  const target = createOverlayHost(
    () => rootElement,
    () => local.dir,
  )
  // Zag skips trigger focus restoration for context menus, so return focus to
  // the area unless the user already moved it somewhere else.
  const restoreFocus = () => {
    requestAnimationFrame(() => {
      const active = document.activeElement
      if (!areaElement || (active && active !== document.body && active.isConnected)) return
      areaElement.focus({ preventScroll: true })
    })
  }
  const menu = createMenu(
    () => ({
      ...(local.id === undefined ? {} : { id: local.id }),
      'aria-label': local.label,
      closeOnSelect: local.closeOnSelect,
      loopFocus: local.loopFocus,
      typeahead: local.typeahead,
      positioning: {
        placement: 'bottom-start',
        strategy: 'fixed',
        flip: true,
        // Open at the pointer, like a native context menu.
        gutter: 0,
        overflowPadding: 8,
        fitViewport: true,
      },
      ...(local.dir === undefined ? {} : { dir: local.dir }),
      onOpenChange(details) {
        if (!details.open) restoreFocus()
        local.onOpenChange?.(details)
      },
      ...(local.onSelect === undefined ? {} : { onSelect: local.onSelect }),
    }),
    () => rootElement,
  )
  const api = menu.api
  const openFromKeyboard = () => {
    if (!areaElement) return
    const rect = areaElement.getBoundingClientRect()
    const rtl = getComputedStyle(areaElement).direction === 'rtl'
    menu.send({
      type: 'CONTEXT_MENU',
      point: { x: rtl ? rect.right : rect.left, y: rect.top },
    })
    const first = local.items.find((item) => !item.disabled)
    if (first) api().setHighlightedValue(first.value)
  }
  const onAreaKeydown = (event: KeyboardEvent) => {
    const contextKey = event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')
    if (!contextKey) return
    event.preventDefault()
    openFromKeyboard()
  }
  const ref = (element: HTMLDivElement) => {
    rootElement = element
    local.ref?.(element)
  }

  return (
    <div
      {...native}
      id={local.id}
      class={['benos-context-menu', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      <div
        class="benos-context-menu__area"
        {...api().getContextTriggerProps()}
        role="group"
        tabIndex={0}
        aria-label={local.label}
        aria-describedby={hintId}
        onKeydown={onAreaKeydown}
        ref={(element) => {
          areaElement = element
        }}
      >
        {local.children}
      </div>
      <span id={hintId} class="benos-context-menu__hint">
        {local.instructions}
      </span>
      <Show when={api().open}>
        <Portal mount={target()}>
          <div class="benos-context-menu__positioner" {...api().getPositionerProps()}>
            <div class="benos-context-menu__content" {...api().getContentProps()}>
              {local.items.map((item) => (
                <button
                  class="benos-context-menu__item"
                  type="button"
                  {...api().getItemProps({
                    value: item.value,
                    disabled: item.disabled,
                  })}
                  dir="auto"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </Portal>
      </Show>
    </div>
  )
}

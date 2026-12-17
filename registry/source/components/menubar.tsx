import { createUniqueId, onCleanup, onMount, signal } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export interface MenubarItem {
  value: string
  label: string
  /** Shortcut shown beside the label and exposed as `aria-keyshortcuts`. */
  shortcut?: string
  disabled?: boolean
}

export interface MenubarMenu {
  /** Identifies the menu in `onSelect`; defaults to the label. */
  value?: string
  label: string
  items: readonly MenubarItem[]
}

export type MenubarProps = Omit<
  JSX.IntrinsicElements['ul'],
  'class' | 'ref' | 'children' | 'role' | 'aria-label' | 'label' | 'onSelect'
> & {
  id?: string
  class?: string
  /** Accessible name of the menubar. */
  label: string
  menus: readonly MenubarMenu[]
  onSelect?: (menu: string, value: string) => void
  ref?: (element: HTMLUListElement) => void
}

export function Menubar(props: MenubarProps): JSX.Element {
  const [local, native] = splitProps(mergeProps({}, props), [
    'id',
    'label',
    'menus',
    'onSelect',
    'class',
    'ref',
  ] as const)
  const id = local.id ?? createUniqueId()
  const menus = local.menus
  const open = signal<number | null>(null)
  const active = signal(0)
  const triggers: HTMLButtonElement[] = []
  const itemElements: HTMLButtonElement[][] = menus.map(() => [])
  let rootElement: HTMLUListElement | undefined
  let hoverOpened: number | null = null

  const isRtl = () => (rootElement ? getComputedStyle(rootElement).direction === 'rtl' : false)
  const wrap = (index: number, length: number) => (index + length) % length

  function focusTrigger(index: number): void {
    active.set(index)
    triggers[index]?.focus()
  }

  function openMenu(index: number, focus: 'first' | 'last' | 'none'): void {
    active.set(index)
    open.set(index)
    // Event handlers run in a batch, so the menu is shown after this handler returns.
    queueMicrotask(() => {
      const items = itemElements[index] ?? []
      if (focus === 'first') items[0]?.focus()
      else if (focus === 'last') items[items.length - 1]?.focus()
    })
  }

  function close(returnFocus: boolean): void {
    const index = open()
    open.set(null)
    if (returnFocus && index !== null) focusTrigger(index)
  }

  function select(menuIndex: number, item: MenubarItem): void {
    if (item.disabled) return
    const menu = menus[menuIndex]
    close(true)
    if (menu) local.onSelect?.(menu.value ?? menu.label, item.value)
  }

  function horizontalStep(key: string): number {
    const next = isRtl() ? 'ArrowLeft' : 'ArrowRight'
    const previous = isRtl() ? 'ArrowRight' : 'ArrowLeft'
    return key === next ? 1 : key === previous ? -1 : 0
  }

  function onTriggerKeydown(index: number, event: KeyboardEvent): void {
    const step = horizontalStep(event.key)
    if (step !== 0) {
      const next = wrap(index + step, menus.length)
      if (open() !== null) {
        focusTrigger(next)
        openMenu(next, 'first')
      } else focusTrigger(next)
    } else if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ')
      openMenu(index, 'first')
    else if (event.key === 'ArrowUp') openMenu(index, 'last')
    else if (event.key === 'Home') focusTrigger(0)
    else if (event.key === 'End') focusTrigger(menus.length - 1)
    else if (event.key === 'Escape' && open() !== null) close(true)
    else return
    event.preventDefault()
  }

  function onItemKeydown(menuIndex: number, itemIndex: number, event: KeyboardEvent): void {
    const items = itemElements[menuIndex] ?? []
    const menu = menus[menuIndex]
    const step = horizontalStep(event.key)
    if (step !== 0) {
      const next = wrap(menuIndex + step, menus.length)
      focusTrigger(next)
      openMenu(next, 'first')
    } else if (event.key === 'ArrowDown') items[wrap(itemIndex + 1, items.length)]?.focus()
    else if (event.key === 'ArrowUp') items[wrap(itemIndex - 1, items.length)]?.focus()
    else if (event.key === 'Home') items[0]?.focus()
    else if (event.key === 'End') items[items.length - 1]?.focus()
    else if (event.key === 'Escape') close(true)
    else if (event.key === 'Enter' || event.key === ' ') {
      const item = menu?.items[itemIndex]
      if (item) select(menuIndex, item)
    } else if (event.key === 'Tab') {
      // Close and put focus on the menubar item so Tab continues from the menubar.
      close(true)
      return
    } else if (event.key.length === 1 && /\S/.test(event.key) && menu) {
      const char = event.key.toLocaleLowerCase()
      const count = menu.items.length
      for (let offset = 1; offset <= count; offset += 1) {
        const candidate = wrap(itemIndex + offset, count)
        if (menu.items[candidate]?.label.toLocaleLowerCase().startsWith(char)) {
          items[candidate]?.focus()
          break
        }
      }
    } else return
    event.preventDefault()
  }

  function onFocusout(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null
    if (open() !== null && (!next || !rootElement?.contains(next))) close(false)
  }

  onMount(() => {
    const onPointerdown = (event: PointerEvent) => {
      if (open() !== null && !rootElement?.contains(event.target as Node)) close(false)
    }
    document.addEventListener('pointerdown', onPointerdown, true)
    onCleanup(() => document.removeEventListener('pointerdown', onPointerdown, true))
  })

  const ref = (element: HTMLUListElement) => {
    rootElement = element
    local.ref?.(element)
  }

  return (
    <ul
      {...native}
      id={id}
      role="menubar"
      aria-label={local.label}
      class={['benos-menubar', local.class].filter(Boolean).join(' ')}
      onFocusout={onFocusout}
      ref={ref}
    >
      {menus.map((menu, menuIndex) => {
        const triggerId = id + '-trigger-' + menuIndex
        const menuId = id + '-menu-' + menuIndex
        return (
          <li class="benos-menubar__menu" role="none">
            <button
              class="benos-menubar__trigger"
              type="button"
              role="menuitem"
              id={triggerId}
              tabIndex={active() === menuIndex ? 0 : -1}
              aria-haspopup="menu"
              aria-expanded={open() === menuIndex ? 'true' : 'false'}
              aria-controls={menuId}
              dir="auto"
              onClick={() => {
                // A click right after hover switched to this menu keeps it open.
                if (hoverOpened === menuIndex) hoverOpened = null
                else if (open() === menuIndex) close(false)
                else openMenu(menuIndex, 'none')
              }}
              onPointerenter={() => {
                const current = open()
                if (current !== null && current !== menuIndex) {
                  hoverOpened = menuIndex
                  focusTrigger(menuIndex)
                  openMenu(menuIndex, 'none')
                }
              }}
              onPointerleave={() => {
                hoverOpened = null
              }}
              onKeydown={(event) => onTriggerKeydown(menuIndex, event)}
              ref={(element) => {
                triggers[menuIndex] = element
              }}
            >
              {menu.label}
            </button>
            <ul
              class="benos-menubar__content"
              role="menu"
              id={menuId}
              aria-labelledby={triggerId}
              hidden={open() !== menuIndex}
            >
              {menu.items.map((item, itemIndex) => (
                <li role="none">
                  <button
                    class="benos-menubar__item"
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    aria-disabled={item.disabled ? 'true' : undefined}
                    aria-keyshortcuts={item.shortcut}
                    onClick={() => select(menuIndex, item)}
                    onPointerenter={(event) => event.currentTarget.focus()}
                    onKeydown={(event) => onItemKeydown(menuIndex, itemIndex, event)}
                    ref={(element) => {
                      ;(itemElements[menuIndex] ??= [])[itemIndex] = element
                    }}
                  >
                    <span class="benos-menubar__label" dir="auto">
                      {item.label}
                    </span>
                    {item.shortcut !== undefined && (
                      <span class="benos-menubar__shortcut" aria-hidden="true">
                        {item.shortcut}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ul>
  )
}

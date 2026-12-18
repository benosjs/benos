import { createUniqueId, onCleanup, onMount, signal } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export interface NavigationMenuLink {
  label: string
  href: string
  description?: string
  current?: boolean
}

export interface NavigationMenuItem {
  label: string
  /** A top-level link. Give `links` instead to render a disclosure panel. */
  href?: string
  current?: boolean
  links?: readonly NavigationMenuLink[]
}

export type NavigationMenuProps = Omit<
  JSX.IntrinsicElements['nav'],
  'class' | 'ref' | 'children' | 'aria-label' | 'label' | 'items' | 'value'
> & {
  id?: string
  class?: string
  /** Accessible name of the navigation landmark. */
  label: string
  items: readonly NavigationMenuItem[]
  /** Controlled open panel index (`null` when all are closed). */
  value?: number | null
  onValueChange?: (value: number | null) => void
  ref?: (element: HTMLElement) => void
}

export function NavigationMenu(props: NavigationMenuProps): JSX.Element {
  const [local, native] = splitProps(mergeProps({}, props), [
    'id',
    'label',
    'items',
    'value',
    'onValueChange',
    'class',
    'ref',
  ] as const)
  const id = local.id ?? createUniqueId()
  const internal = signal<number | null>(null)
  const open = () => (local.value === undefined ? internal() : local.value)
  const buttons: HTMLButtonElement[] = []
  let rootElement: HTMLElement | undefined

  function setOpen(next: number | null): void {
    if (next === open()) return
    internal.set(next)
    local.onValueChange?.(next)
  }

  function onKeydown(event: KeyboardEvent): void {
    const index = open()
    if (event.key !== 'Escape' || index === null) return
    setOpen(null)
    buttons[index]?.focus()
    event.preventDefault()
  }

  function onFocusout(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null
    if (open() !== null && next && !rootElement?.contains(next)) setOpen(null)
  }

  onMount(() => {
    const onPointerdown = (event: PointerEvent) => {
      if (open() !== null && !rootElement?.contains(event.target as Node)) setOpen(null)
    }
    document.addEventListener('pointerdown', onPointerdown, true)
    onCleanup(() => document.removeEventListener('pointerdown', onPointerdown, true))
  })

  const ref = (element: HTMLElement) => {
    rootElement = element
    local.ref?.(element)
  }

  return (
    <nav
      {...native}
      id={id}
      aria-label={local.label}
      class={['benos-navigation-menu', local.class].filter(Boolean).join(' ')}
      onKeydown={onKeydown}
      onFocusout={onFocusout}
      ref={ref}
    >
      <ul class="benos-navigation-menu__list">
        {local.items.map((item, index) => {
          const panelId = id + '-panel-' + index
          return (
            <li class="benos-navigation-menu__item">
              {item.links === undefined ? (
                <a
                  class="benos-navigation-menu__link"
                  href={item.href}
                  aria-current={item.current ? 'page' : undefined}
                  dir="auto"
                >
                  {item.label}
                </a>
              ) : (
                <>
                  <button
                    class="benos-navigation-menu__trigger"
                    type="button"
                    tabIndex={0}
                    aria-expanded={open() === index ? 'true' : 'false'}
                    aria-controls={panelId}
                    onClick={() => setOpen(open() === index ? null : index)}
                    ref={(element) => {
                      buttons[index] = element
                    }}
                  >
                    <span dir="auto">{item.label}</span>
                    <span class="benos-navigation-menu__chevron" aria-hidden="true">
                      ▾
                    </span>
                  </button>
                  <div class="benos-navigation-menu__panel" id={panelId} hidden={open() !== index}>
                    <ul class="benos-navigation-menu__panel-list">
                      {item.links.map((link) => (
                        <li>
                          <a
                            class="benos-navigation-menu__panel-link"
                            href={link.href}
                            aria-current={link.current ? 'page' : undefined}
                          >
                            <span class="benos-navigation-menu__title" dir="auto">
                              {link.label}
                            </span>
                            {link.description !== undefined && (
                              <span class="benos-navigation-menu__description" dir="auto">
                                {link.description}
                              </span>
                            )}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

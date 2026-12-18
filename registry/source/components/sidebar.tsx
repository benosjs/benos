import { createUniqueId, signal } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'

export interface SidebarItem {
  label: string
  /** Renders a link. Without it the item is a button that calls `onSelect`. */
  href?: string
  onSelect?: () => void
  /** Decorative icon; the first letter of the label is shown when omitted. */
  icon?: Child
  /** Marks the item with `aria-current="page"`. */
  current?: boolean
  badge?: Child
}

export interface SidebarGroup {
  /** Visible group heading; it names the group's list. */
  label?: string
  items: readonly SidebarItem[]
  /** Turn the heading into a disclosure button that shows and hides the list. */
  collapsible?: boolean
  defaultOpen?: boolean
}

export type SidebarProps = Omit<
  JSX.IntrinsicElements['nav'],
  'class' | 'ref' | 'children' | 'aria-label' | 'label' | 'collapsed'
> & {
  id?: string
  class?: string
  /** Accessible name of the navigation landmark. */
  label: string
  groups: readonly SidebarGroup[]
  header?: Child
  footer?: Child
  /** Controlled icon-rail state. */
  collapsed?: boolean
  defaultCollapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  /** Show the collapse toggle (default `true`). */
  collapsible?: boolean
  /** Accessible name of the collapse toggle; `aria-expanded` carries its state. */
  toggleLabel?: string
  ref?: (element: HTMLElement) => void
}

export function Sidebar(props: SidebarProps): JSX.Element {
  const merged = mergeProps(
    { collapsible: true, defaultCollapsed: false, toggleLabel: 'Sidebar' },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'label',
    'groups',
    'header',
    'footer',
    'collapsed',
    'defaultCollapsed',
    'onCollapsedChange',
    'collapsible',
    'toggleLabel',
    'class',
    'ref',
  ] as const)
  const id = local.id ?? createUniqueId()
  const internal = signal(local.defaultCollapsed)
  const collapsed = () => local.collapsed ?? internal()
  const closedGroups = signal<ReadonlySet<number>>(
    new Set(
      local.groups.flatMap((group, index) =>
        group.collapsible && group.defaultOpen === false ? [index] : [],
      ),
    ),
  )
  const groupOpen = (index: number) => !closedGroups().has(index)
  const ref = (element: HTMLElement) => local.ref?.(element)

  function setCollapsed(next: boolean): void {
    internal.set(next)
    local.onCollapsedChange?.(next)
  }

  function toggleGroup(index: number): void {
    const next = new Set(closedGroups())
    if (next.has(index)) next.delete(index)
    else next.add(index)
    closedGroups.set(next)
  }

  const renderItem = (item: SidebarItem) => {
    const content = (
      <>
        <span class="benos-sidebar__icon" aria-hidden="true">
          {item.icon ?? item.label.slice(0, 1)}
        </span>
        <span class="benos-sidebar__label" dir="auto">
          {item.label}
        </span>
        {item.badge !== undefined && <span class="benos-sidebar__badge">{item.badge}</span>}
      </>
    )
    return (
      <li class="benos-sidebar__menu-item">
        {item.href !== undefined ? (
          <a
            class="benos-sidebar__item"
            href={item.href}
            aria-current={item.current ? 'page' : undefined}
            title={collapsed() ? item.label : undefined}
            onClick={() => item.onSelect?.()}
          >
            {content}
          </a>
        ) : (
          <button
            class="benos-sidebar__item"
            type="button"
            tabIndex={0}
            aria-current={item.current ? 'page' : undefined}
            title={collapsed() ? item.label : undefined}
            onClick={() => item.onSelect?.()}
          >
            {content}
          </button>
        )}
      </li>
    )
  }

  return (
    <nav
      {...native}
      id={id}
      aria-label={local.label}
      data-state={collapsed() ? 'collapsed' : 'expanded'}
      class={['benos-sidebar', collapsed() ? 'benos-sidebar--collapsed' : undefined, local.class]
        .filter(Boolean)
        .join(' ')}
      ref={ref}
    >
      <div class="benos-sidebar__header">
        {local.header !== undefined && <div class="benos-sidebar__brand">{local.header}</div>}
        {local.collapsible && (
          <button
            class="benos-sidebar__toggle"
            type="button"
            tabIndex={0}
            aria-label={local.toggleLabel}
            aria-expanded={collapsed() ? 'false' : 'true'}
            aria-controls={id + '-content'}
            onClick={() => setCollapsed(!collapsed())}
          >
            <span class="benos-sidebar__chevron" aria-hidden="true">
              ‹
            </span>
          </button>
        )}
      </div>
      <div class="benos-sidebar__content" id={id + '-content'}>
        {local.groups.map((group, index) => {
          const headingId = id + '-group-' + index
          const listId = headingId + '-list'
          return (
            <div class="benos-sidebar__group">
              {group.label !== undefined &&
                (group.collapsible ? (
                  <button
                    class="benos-sidebar__group-label benos-sidebar__group-toggle"
                    type="button"
                    tabIndex={0}
                    id={headingId}
                    aria-expanded={groupOpen(index) ? 'true' : 'false'}
                    aria-controls={listId}
                    onClick={() => toggleGroup(index)}
                  >
                    <span dir="auto">{group.label}</span>
                    <span class="benos-sidebar__disclosure" aria-hidden="true">
                      ›
                    </span>
                  </button>
                ) : (
                  <div class="benos-sidebar__group-label" id={headingId} dir="auto">
                    {group.label}
                  </div>
                ))}
              <ul
                class="benos-sidebar__menu"
                id={listId}
                aria-labelledby={group.label === undefined ? undefined : headingId}
                hidden={!groupOpen(index) && !collapsed()}
              >
                {group.items.map(renderItem)}
              </ul>
            </div>
          )
        })}
      </div>
      {local.footer !== undefined && <div class="benos-sidebar__footer">{local.footer}</div>}
    </nav>
  )
}

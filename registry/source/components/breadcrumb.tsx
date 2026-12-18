import { mergeProps, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'

export interface BreadcrumbItem {
  label: string
  /** Omit on the current page. Links are rendered for every item with an href. */
  href?: string
}

export type BreadcrumbProps = Omit<
  JSX.IntrinsicElements['nav'],
  'class' | 'ref' | 'children' | 'aria-label' | 'items'
> & {
  id?: string
  class?: string
  items: readonly BreadcrumbItem[]
  /** Accessible name of the navigation landmark. */
  label?: string
  /** Visual separator between items, hidden from assistive technology. */
  separator?: Child
  ref?: (element: HTMLElement) => void
}

export function Breadcrumb(props: BreadcrumbProps): JSX.Element {
  const merged = mergeProps({ label: 'Breadcrumb', separator: '/' as Child }, props)
  const [local, native] = splitProps(merged, [
    'items',
    'label',
    'separator',
    'class',
    'ref',
  ] as const)
  const ref = (element: HTMLElement) => local.ref?.(element)

  return (
    <nav
      {...native}
      aria-label={local.label}
      class={['benos-breadcrumb', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      <ol class="benos-breadcrumb__list">
        {local.items.map((item, index) => {
          const current = index === local.items.length - 1
          return (
            <li class="benos-breadcrumb__item">
              {item.href !== undefined && !current ? (
                <a class="benos-breadcrumb__link" href={item.href} dir="auto">
                  {item.label}
                </a>
              ) : (
                <span
                  class="benos-breadcrumb__page"
                  aria-current={current ? 'page' : undefined}
                  dir="auto"
                >
                  {item.label}
                </span>
              )}
              {!current && (
                <span class="benos-breadcrumb__separator" aria-hidden="true">
                  {local.separator}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

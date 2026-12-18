import { computed } from '@benosjs/core'
import { For, mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type PaginationItem =
  { type: 'page'; key: string; page: number } | { type: 'ellipsis'; key: string }

export type PaginationProps = Omit<
  JSX.IntrinsicElements['nav'],
  'class' | 'ref' | 'children' | 'aria-label' | 'href'
> & {
  id?: string
  class?: string
  /** Current page, starting at 1. */
  page: number
  pageCount: number
  /** Called with the requested page. Renders buttons unless `href` is set. */
  onPageChange?: (page: number) => void
  /** Renders links instead of buttons. */
  href?: (page: number) => string
  /** Pages shown on each side of the current page. Default 1. */
  siblings?: number
  /** Pages always shown at the start and the end. Default 1. */
  boundaries?: number
  /** Accessible name of the navigation landmark. */
  label?: string
  previousLabel?: string
  nextLabel?: string
  /** Screen-reader text for the ellipsis. */
  moreLabel?: string
  /** Accessible name of each page control. */
  pageLabel?: (page: number) => string
  ref?: (element: HTMLElement) => void
}

function range(start: number, end: number): number[] {
  const pages: number[] = []
  for (let page = start; page <= end; page += 1) pages.push(page)
  return pages
}

/** The visible page numbers and ellipses for a page, count, and window. */
export function paginationItems(
  page: number,
  pageCount: number,
  siblings = 1,
  boundaries = 1,
): PaginationItem[] {
  const count = Math.max(0, Math.floor(pageCount))
  if (count === 0) return []
  const current = Math.min(Math.max(1, Math.floor(page)), count)
  const startPages = range(1, Math.min(boundaries, count))
  const endPages = range(Math.max(count - boundaries + 1, boundaries + 1), count)
  const siblingsStart = Math.max(
    Math.min(current - siblings, count - boundaries - siblings * 2 - 1),
    boundaries + 2,
  )
  const siblingsEnd = Math.min(
    Math.max(current + siblings, boundaries + siblings * 2 + 2),
    count - boundaries - 1,
  )
  const pages: (number | 'start' | 'end')[] = [...startPages]
  if (siblingsStart > boundaries + 2) pages.push('start')
  else if (boundaries + 1 < count - boundaries) pages.push(boundaries + 1)
  pages.push(...range(siblingsStart, siblingsEnd))
  if (siblingsEnd < count - boundaries - 1) pages.push('end')
  else if (count - boundaries > boundaries) pages.push(count - boundaries)
  pages.push(...endPages)
  return pages.map((item) =>
    typeof item === 'number'
      ? { type: 'page', key: 'page-' + item, page: item }
      : { type: 'ellipsis', key: 'ellipsis-' + item },
  )
}

function Chevron(props: { side: 'previous' | 'next' }): JSX.Element {
  return (
    <svg
      class={'benos-pagination__icon benos-pagination__icon--' + props.side}
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      <polyline points={props.side === 'previous' ? '10 3 5 8 10 13' : '6 3 11 8 6 13'} />
    </svg>
  )
}

export function Pagination(props: PaginationProps): JSX.Element {
  const merged = mergeProps(
    {
      siblings: 1,
      boundaries: 1,
      label: 'Pagination',
      previousLabel: 'Previous',
      nextLabel: 'Next',
      moreLabel: 'More pages',
      pageLabel: (page: number) => 'Page ' + page,
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'class',
    'ref',
    'page',
    'pageCount',
    'onPageChange',
    'href',
    'siblings',
    'boundaries',
    'label',
    'previousLabel',
    'nextLabel',
    'moreLabel',
    'pageLabel',
  ] as const)
  const items = computed(() =>
    paginationItems(local.page, local.pageCount, local.siblings, local.boundaries),
  )
  const isFirst = () => local.page <= 1
  const isLast = () => local.page >= local.pageCount
  const go = (page: number) => {
    if (page < 1 || page > local.pageCount || page === local.page) return
    local.onPageChange?.(page)
  }
  const ref = (element: HTMLElement) => local.ref?.(element)

  const control = (
    page: () => number,
    disabled: () => boolean,
    className: string,
    current: () => boolean,
    label: () => string | undefined,
    content: JSX.Element,
  ): JSX.Element =>
    local.href ? (
      <a
        class={className}
        href={disabled() ? undefined : local.href(page())}
        tabIndex={disabled() ? undefined : 0}
        role={disabled() ? 'link' : undefined}
        aria-disabled={disabled() ? 'true' : undefined}
        aria-current={current() ? 'page' : undefined}
        aria-label={label()}
        onClick={(event) => {
          if (disabled()) {
            event.preventDefault()
            return
          }
          local.onPageChange?.(page())
        }}
      >
        {content}
      </a>
    ) : (
      <button
        type="button"
        tabIndex={0}
        class={className}
        aria-disabled={disabled() ? 'true' : undefined}
        aria-current={current() ? 'page' : undefined}
        aria-label={label()}
        onClick={() => {
          if (!disabled()) go(page())
        }}
      >
        {content}
      </button>
    )

  return (
    <nav
      {...native}
      aria-label={local.label}
      class={['benos-pagination', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      <ul class="benos-pagination__list">
        <li class="benos-pagination__item">
          {control(
            () => local.page - 1,
            isFirst,
            'benos-pagination__link benos-pagination__link--previous',
            () => false,
            () => undefined,
            <>
              <Chevron side="previous" />
              <span dir="auto">{local.previousLabel}</span>
            </>,
          )}
        </li>
        <For each={items()} by={(item) => item.key}>
          {(item) => {
            const entry = item()
            if (entry.type === 'ellipsis')
              return (
                <li class="benos-pagination__item">
                  <span class="benos-pagination__ellipsis">
                    <span aria-hidden="true">…</span>
                    <span class="benos-pagination__sr-only" dir="auto">
                      {local.moreLabel}
                    </span>
                  </span>
                </li>
              )
            const page = entry.page
            return (
              <li class="benos-pagination__item">
                {control(
                  () => page,
                  () => false,
                  'benos-pagination__link benos-pagination__link--page',
                  () => page === local.page,
                  () => local.pageLabel(page),
                  <>{page}</>,
                )}
              </li>
            )
          }}
        </For>
        <li class="benos-pagination__item">
          {control(
            () => local.page + 1,
            isLast,
            'benos-pagination__link benos-pagination__link--next',
            () => false,
            () => undefined,
            <>
              <span dir="auto">{local.nextLabel}</span>
              <Chevron side="next" />
            </>,
          )}
        </li>
      </ul>
    </nav>
  )
}

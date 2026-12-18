import { createUniqueId, onCleanup, onMount, signal } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type TableProps = Omit<JSX.IntrinsicElements['table'], 'class' | 'ref'> & {
  id?: string
  class?: string
  /** Class for the scroll container that wraps the table. */
  containerClass?: string
  /**
   * Accessible name of the scroll region when the table overflows. Defaults to
   * the `TableCaption` text.
   */
  label?: string
  /** Alternate row backgrounds in the body. */
  striped?: boolean
  ref?: (element: HTMLTableElement) => void
}

/** Pixels scrolled per Left/Right arrow press, as browsers do natively. */
const ARROW_SCROLL_STEP = 40

/**
 * Scrolls a focused overflow region sideways with Left/Right arrows. Chromium
 * and Firefox do this natively; WebKit only scrolls vertically, so the region
 * handles the keys itself in every engine to behave the same everywhere.
 */
function scrollSideways(event: KeyboardEvent) {
  const element = event.currentTarget as HTMLElement
  if (event.target !== element || event.defaultPrevented) return
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  if (element.scrollWidth <= element.clientWidth + 1) return
  if (getComputedStyle(element).overflowX === 'hidden') return
  event.preventDefault()
  element.scrollBy({ left: event.key === 'ArrowRight' ? ARROW_SCROLL_STEP : -ARROW_SCROLL_STEP })
}

/**
 * A styled native table inside a horizontal scroll container. When the table
 * is wider than the container, the container becomes a focusable, named
 * region so keyboard users can scroll it.
 */
export function Table(props: TableProps): JSX.Element {
  const merged = mergeProps({ striped: false }, props)
  const [local, native] = splitProps(merged, [
    'class',
    'containerClass',
    'label',
    'striped',
    'ref',
    'children',
  ] as const)
  const overflowing = signal(false)
  const captionId = signal<string | undefined>(undefined)
  let container: HTMLDivElement | undefined
  let table: HTMLTableElement | undefined

  onMount(() => {
    if (!container || !table) return
    const caption = table.querySelector(':scope > caption')
    if (caption) {
      if (!caption.id) caption.id = createUniqueId()
      captionId.set(caption.id)
    }
    const measure = () => {
      if (container) overflowing.set(container.scrollWidth > container.clientWidth + 1)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    observer.observe(table)
    onCleanup(() => observer.disconnect())
  })

  const ref = (element: HTMLTableElement) => {
    table = element
    local.ref?.(element)
  }

  return (
    <div
      class={['benos-table', local.containerClass].filter(Boolean).join(' ')}
      role={overflowing() ? 'region' : undefined}
      tabIndex={overflowing() ? 0 : undefined}
      aria-label={overflowing() ? local.label : undefined}
      aria-labelledby={overflowing() && local.label === undefined ? captionId() : undefined}
      ref={(element: HTMLDivElement) => {
        container = element
        element.addEventListener('keydown', scrollSideways)
      }}
    >
      <table
        {...native}
        class={[
          'benos-table__table',
          local.striped ? 'benos-table__table--striped' : undefined,
          local.class,
        ]
          .filter(Boolean)
          .join(' ')}
        ref={ref}
      >
        {local.children}
      </table>
    </div>
  )
}

export type TableCaptionProps = Omit<JSX.IntrinsicElements['caption'], 'class' | 'ref'> & {
  id?: string
  class?: string
  /** Place the caption under the table, like shadcn/ui. Defaults to the top. */
  side?: 'top' | 'bottom'
  ref?: (element: HTMLTableCaptionElement) => void
}

export function TableCaption(props: TableCaptionProps): JSX.Element {
  const merged = mergeProps({ side: 'top' as 'top' | 'bottom' }, props)
  const [local, native] = splitProps(merged, ['class', 'side', 'ref', 'children'] as const)
  return (
    <caption
      dir="auto"
      {...native}
      class={['benos-table__caption', 'benos-table__caption--' + local.side, local.class]
        .filter(Boolean)
        .join(' ')}
      ref={(element: HTMLTableCaptionElement) => local.ref?.(element)}
    >
      {local.children}
    </caption>
  )
}

export type TableSectionProps = Omit<JSX.IntrinsicElements['tbody'], 'class' | 'ref'> & {
  id?: string
  class?: string
  ref?: (element: HTMLTableSectionElement) => void
}

export function TableHeader(props: TableSectionProps): JSX.Element {
  const [local, native] = splitProps(props, ['class', 'ref', 'children'] as const)
  return (
    <thead
      {...native}
      class={['benos-table__header', local.class].filter(Boolean).join(' ')}
      ref={(element: HTMLTableSectionElement) => local.ref?.(element)}
    >
      {local.children}
    </thead>
  )
}

export function TableBody(props: TableSectionProps): JSX.Element {
  const [local, native] = splitProps(props, ['class', 'ref', 'children'] as const)
  return (
    <tbody
      {...native}
      class={['benos-table__body', local.class].filter(Boolean).join(' ')}
      ref={(element: HTMLTableSectionElement) => local.ref?.(element)}
    >
      {local.children}
    </tbody>
  )
}

export function TableFooter(props: TableSectionProps): JSX.Element {
  const [local, native] = splitProps(props, ['class', 'ref', 'children'] as const)
  return (
    <tfoot
      {...native}
      class={['benos-table__footer', local.class].filter(Boolean).join(' ')}
      ref={(element: HTMLTableSectionElement) => local.ref?.(element)}
    >
      {local.children}
    </tfoot>
  )
}

export type TableRowProps = Omit<JSX.IntrinsicElements['tr'], 'class' | 'ref'> & {
  id?: string
  class?: string
  /**
   * Highlight the row. Exposed as `data-state="selected"`; a plain table has
   * no selection semantics, so describe the selection in the row's content
   * (for example a checked checkbox) as well.
   */
  selected?: boolean
  ref?: (element: HTMLTableRowElement) => void
}

export function TableRow(props: TableRowProps): JSX.Element {
  const merged = mergeProps({ selected: false }, props)
  const [local, native] = splitProps(merged, ['class', 'selected', 'ref', 'children'] as const)
  return (
    <tr
      {...native}
      data-state={local.selected ? 'selected' : undefined}
      class={['benos-table__row', local.class].filter(Boolean).join(' ')}
      ref={(element: HTMLTableRowElement) => local.ref?.(element)}
    >
      {local.children}
    </tr>
  )
}

export type TableHeadProps = Omit<JSX.IntrinsicElements['th'], 'class' | 'ref'> & {
  id?: string
  class?: string
  /** Align the header with a numeric column (inline end). */
  numeric?: boolean
  ref?: (element: HTMLTableCellElement) => void
}

export function TableHead(props: TableHeadProps): JSX.Element {
  const merged = mergeProps({ scope: 'col', numeric: false }, props)
  const [local, native] = splitProps(merged, ['class', 'numeric', 'ref', 'children'] as const)
  return (
    <th
      dir="auto"
      {...native}
      class={[
        'benos-table__head',
        local.numeric ? 'benos-table__head--numeric' : undefined,
        local.class,
      ]
        .filter(Boolean)
        .join(' ')}
      ref={(element: HTMLTableCellElement) => local.ref?.(element)}
    >
      {local.children}
    </th>
  )
}

export type TableCellProps = Omit<JSX.IntrinsicElements['td'], 'class' | 'ref'> & {
  id?: string
  class?: string
  /** Align to the inline end with tabular figures. */
  numeric?: boolean
  ref?: (element: HTMLTableCellElement) => void
}

export function TableCell(props: TableCellProps): JSX.Element {
  const merged = mergeProps({ numeric: false }, props)
  const [local, native] = splitProps(merged, ['class', 'numeric', 'ref', 'children'] as const)
  return (
    <td
      dir={local.numeric ? undefined : 'auto'}
      {...native}
      class={[
        'benos-table__cell',
        local.numeric ? 'benos-table__cell--numeric' : undefined,
        local.class,
      ]
        .filter(Boolean)
        .join(' ')}
      ref={(element: HTMLTableCellElement) => local.ref?.(element)}
    >
      {local.children}
    </td>
  )
}

import { batch, computed, effect, onCleanup, onMount, signal, untrack } from '@benosjs/core'
import { For, Show, mergeProps, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'

export type DataGridSortDirection = 'ascending' | 'descending'

export interface DataGridSort {
  key: string
  direction: DataGridSortDirection
}

export type DataGridRowKey = string | number

export type DataGridValue = string | number | null | undefined

export interface DataGridColumn<Row> {
  /** Stable column id; also the key in `DataGridSort`. */
  key: string
  /** Header text. */
  header: string
  /** Cell value: rendered as text and used for sorting. */
  value: (row: Row) => DataGridValue
  /**
   * Custom cell content. Controls inside it should set `tabIndex={-1}`; the
   * grid moves focus with the arrow keys.
   */
  cell?: (row: Row) => Child
  /** Aligns the column to the inline end with tabular figures. */
  numeric?: boolean
  /** Fixed column width (number = px). Without it the column flexes. */
  width?: number | string
  /** Smallest width of a flexible column (number = px). Defaults to 6rem. */
  minWidth?: number | string
  /** Set to `false` to make the header plain text. */
  sortable?: boolean
  /** Ascending comparator; the grid reverses it for descending order. */
  compare?: (left: Row, right: Row) => number
}

export interface DataGridOwnProps<Row> {
  class?: string
  /** Accessible name of the grid. */
  label: string
  rows: readonly Row[]
  rowKey: (row: Row) => DataGridRowKey
  columns: readonly DataGridColumn<Row>[]
  /** Row height in px. Every row has this height. Defaults to 36. */
  rowHeight?: number
  /** Height of the scrolling grid, header included (number = px). Defaults to 400. */
  height?: number | string
  /** Rows rendered above and below the visible window. Defaults to 4. */
  overscan?: number
  /** Controlled sort; `null` means unsorted. Pair with `onSortChange`. */
  sort?: DataGridSort | null
  /** Initial sort when uncontrolled. */
  defaultSort?: DataGridSort | null
  onSortChange?: (sort: DataGridSort | null) => void
  /** Adds a checkbox column and row selection. */
  selectable?: boolean
  /** Controlled selection (row keys). Pair with `onSelectionChange`. */
  selected?: ReadonlySet<DataGridRowKey>
  /** Initial selection when uncontrolled. */
  defaultSelected?: Iterable<DataGridRowKey>
  onSelectionChange?: (selected: ReadonlySet<DataGridRowKey>) => void
  /** Accessible name of a row's checkbox. Defaults to "Select " + first cell. */
  rowLabel?: (row: Row) => string
  /** Accessible name of the select-all checkbox. */
  selectAllLabel?: string
  emptyMessage?: string
  ref?: (element: HTMLDivElement) => void
}

export type DataGridProps<Row> = Omit<
  JSX.IntrinsicElements['div'],
  keyof DataGridOwnProps<Row> | 'children' | 'role'
> &
  DataGridOwnProps<Row>

interface DataGridSlot {
  slot: number
  position: number
}

export interface DataGridRange {
  start: number
  end: number
}

/** Rows `[start, end)` that intersect the viewport, plus overscan. */
export function dataGridRange(
  scrollTop: number,
  viewportHeight: number,
  rowHeight: number,
  count: number,
  overscan: number,
): DataGridRange {
  if (count <= 0 || rowHeight <= 0) return { start: 0, end: 0 }
  const first = Math.floor(Math.max(0, scrollTop) / rowHeight)
  const last = Math.ceil((Math.max(0, scrollTop) + Math.max(0, viewportHeight)) / rowHeight)
  return {
    start: Math.min(count, Math.max(0, first - overscan)),
    end: Math.min(count, Math.max(0, last + overscan)),
  }
}

let sharedCollator: Intl.Collator | undefined

/**
 * Display order of `rows` as an index array. Stable: equal values keep their
 * input order in both directions; empty values sort last in both directions.
 */
export function sortDataGridIndexes<Row>(
  rows: readonly Row[],
  column: Pick<DataGridColumn<Row>, 'value' | 'compare'>,
  direction: DataGridSortDirection,
): Uint32Array {
  const count = rows.length
  const order = new Uint32Array(count)
  for (let index = 0; index < count; index++) order[index] = index
  const sign = direction === 'descending' ? -1 : 1
  const compare = column.compare
  if (compare) {
    return order.sort(
      (left, right) => sign * compare(rows[left] as Row, rows[right] as Row) || left - right,
    )
  }
  const values: DataGridValue[] = new Array(count)
  let numbers = true
  for (let index = 0; index < count; index++) {
    const value = column.value(rows[index] as Row)
    values[index] = value
    if (numbers && value != null && typeof value !== 'number') numbers = false
  }
  if (numbers) {
    const keys = new Float64Array(count)
    const empty = new Uint8Array(count)
    for (let index = 0; index < count; index++) {
      const value = values[index] as number | null | undefined
      if (value == null || Number.isNaN(value)) empty[index] = 1
      else keys[index] = value
    }
    return order.sort((left, right) => {
      const a = empty[left] as number
      const b = empty[right] as number
      if (a || b) return a - b || left - right
      return sign * ((keys[left] as number) - (keys[right] as number)) || left - right
    })
  }
  const collator = (sharedCollator ??= new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: 'base',
  }))
  const texts: (string | null)[] = new Array(count)
  for (let index = 0; index < count; index++) {
    const value = values[index]
    texts[index] = value == null || value === '' ? null : String(value)
  }
  return order.sort((left, right) => {
    const a = texts[left] as string | null
    const b = texts[right] as string | null
    if (a === null || b === null) {
      return (a === null ? 1 : 0) - (b === null ? 1 : 0) || left - right
    }
    return sign * collator.compare(a, b) || left - right
  })
}

/** Next state of a header's three-step sort cycle. */
export function nextDataGridSort(current: DataGridSort | null, key: string): DataGridSort | null {
  if (!current || current.key !== key) return { key, direction: 'ascending' }
  return current.direction === 'ascending' ? { key, direction: 'descending' } : null
}

const cssLength = (value: number | string) => (typeof value === 'number' ? value + 'px' : value)
const text = (value: DataGridValue) => (value == null || value === '' ? '—' : String(value))
const focusTargetSelector = 'button, input, a[href], select, textarea, [tabindex]'

/**
 * A virtualized data grid: sticky header, sortable columns, optional row
 * selection, and windowed rows of a fixed height. Only the rows in view (plus
 * `overscan`) are in the DOM; `aria-rowcount` and `aria-rowindex` give
 * assistive technology the full size. Keyboard: arrows, Home/End,
 * Ctrl+Home/End, PageUp/PageDown, and Space to select a row.
 */
export function DataGrid<Row>(props: DataGridProps<Row>): JSX.Element {
  const merged = mergeProps(
    {
      rowHeight: 36,
      height: 400 as number | string,
      overscan: 4,
      selectable: false,
      selectAllLabel: 'Select all rows',
      emptyMessage: 'No rows to display.',
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'class',
    'label',
    'rows',
    'rowKey',
    'columns',
    'rowHeight',
    'height',
    'overscan',
    'sort',
    'defaultSort',
    'onSortChange',
    'selectable',
    'selected',
    'defaultSelected',
    'onSelectionChange',
    'rowLabel',
    'selectAllLabel',
    'emptyMessage',
    'ref',
  ] as const)

  // Columns and the selection column are fixed for the grid's lifetime.
  const columns = untrack(() => local.columns)
  const selectable = untrack(() => local.selectable)
  const offset = selectable ? 1 : 0
  const columnCount = columns.length + offset

  const template = [
    ...(selectable ? ['2.75rem'] : []),
    ...columns.map((column) =>
      column.width !== undefined
        ? cssLength(column.width)
        : 'minmax(' + cssLength(column.minWidth ?? '6rem') + ', 1fr)',
    ),
  ].join(' ')
  const minimumWidth =
    'calc(' +
    [
      ...(selectable ? ['2.75rem'] : []),
      ...columns.map((column) => cssLength(column.width ?? column.minWidth ?? '6rem')),
    ].join(' + ') +
    ')'

  // Props are read through computeds so hot paths (every cell of every
  // recycled row) read a cached value instead of the props proxies.
  const rows = computed(() => local.rows)
  const rowKey = computed(() => local.rowKey)
  const rowHeight = computed(() => local.rowHeight)
  const overscan = computed(() => local.overscan)
  const sortProp = computed(() => local.sort)
  const selectedProp = computed(() => local.selected)
  const rowLabel = computed(() => local.rowLabel)
  const count = computed(() => rows().length)
  const scrollTop = signal(0)
  const viewport = signal(
    untrack(() =>
      Math.max(
        local.rowHeight,
        (typeof local.height === 'number' ? local.height : 400) - local.rowHeight,
      ),
    ),
  )
  const start = computed(
    () => dataGridRange(scrollTop(), viewport(), rowHeight(), count(), overscan()).start,
  )
  const end = computed(
    () => dataGridRange(scrollTop(), viewport(), rowHeight(), count(), overscan()).end,
  )

  // Roving focus: row -1 is the header row.
  const activeRow = signal(-1)
  const activeColumn = signal(0)
  // The focused row stays rendered when it scrolls out of the window, so focus
  // is never lost to a recycled row.
  const pinned = computed(() => {
    const row = activeRow()
    return row >= 0 && row < count() && (row < start() || row >= end()) ? row : -1
  })
  // Rows are recycled: a position that stays in the window keeps its row
  // element, and a position that enters takes over the element of one that
  // left, so scrolling rewrites a few cells instead of building rows.
  const slotOf = new Map<number, DataGridSlot>()
  let nextSlot = 0
  const slots = computed(() => {
    const first = start()
    const last = end()
    const extra = pinned()
    const free: number[] = []
    slotOf.forEach((slot, position) => {
      if ((position < first || position >= last) && position !== extra) {
        free.push(slot.slot)
        slotOf.delete(position)
      }
    })
    const list: DataGridSlot[] = []
    const take = (position: number): void => {
      let slot = slotOf.get(position)
      if (!slot) {
        slot = { slot: free.pop() ?? nextSlot++, position }
        slotOf.set(position, slot)
      }
      list.push(slot)
    }
    if (extra >= 0 && extra < first) take(extra)
    for (let position = first; position < last; position++) take(position)
    if (extra >= last) take(extra)
    return list
  })

  const uncontrolledSort = signal<DataGridSort | null>(untrack(() => local.defaultSort) ?? null)
  const sortState = () => {
    const controlled = sortProp()
    return controlled !== undefined ? controlled : uncontrolledSort()
  }
  const order = computed(() => {
    const sort = sortState()
    if (!sort) return null
    const column = columns.find((candidate) => candidate.key === sort.key)
    if (!column || column.sortable === false) return null
    return sortDataGridIndexes(rows(), column, sort.direction)
  })
  const rowAt = (position: number): Row => {
    const indexes = order()
    return rows()[indexes ? (indexes[position] as number) : position] as Row
  }

  function setSort(next: DataGridSort | null): void {
    if (untrack(sortProp) === undefined) uncontrolledSort.set(next)
    local.onSortChange?.(next)
  }

  const uncontrolledSelection = signal<ReadonlySet<DataGridRowKey>>(
    new Set(untrack(() => local.defaultSelected) ?? []),
  )
  const selection = () => selectedProp() ?? uncontrolledSelection()
  const selectedCount = computed(() => {
    const selected = selection()
    if (selected.size === 0) return 0
    let total = 0
    const key = rowKey()
    for (const row of rows()) if (selected.has(key(row))) total++
    return total
  })
  const allSelected = () => count() > 0 && selectedCount() === count()
  const someSelected = () => selectedCount() > 0 && selectedCount() < count()

  function setSelection(next: ReadonlySet<DataGridRowKey>): void {
    if (untrack(selectedProp) === undefined) uncontrolledSelection.set(next)
    local.onSelectionChange?.(next)
  }

  function toggleRow(position: number): void {
    const row = rowAt(position)
    if (row === undefined) return
    const key = untrack(rowKey)(row)
    const next = new Set(untrack(selection))
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setSelection(next)
  }

  function toggleAll(): void {
    const key = untrack(rowKey)
    setSelection(untrack(allSelected) ? new Set() : new Set(untrack(rows).map((row) => key(row))))
  }

  let root: HTMLDivElement | undefined
  let header: HTMLDivElement | undefined
  let selectAll: HTMLInputElement | undefined

  function findTarget(row: number, column: number): HTMLElement | null {
    const rowElement = root?.querySelector<HTMLElement>('[data-row="' + row + '"]')
    const cell = rowElement?.querySelector<HTMLElement>('[data-column="' + column + '"]')
    if (!cell) return null
    return cell.hasAttribute('tabindex')
      ? cell
      : (cell.querySelector<HTMLElement>(focusTargetSelector) ?? cell)
  }

  function viewportHeight(): number {
    if (!root || !header) return untrack(viewport)
    return Math.max(rowHeight(), root.clientHeight - header.offsetHeight)
  }

  function scrollRowIntoView(row: number): void {
    if (!root || row < 0) return
    const height = rowHeight()
    const top = row * height
    const visible = viewportHeight()
    let next = root.scrollTop
    if (top < next) next = top
    else if (top + height > next + visible) next = top + height - visible
    if (next !== root.scrollTop) root.scrollTop = next
    scrollTop.set(root.scrollTop)
  }

  let focusPending = false

  function focusCell(row: number, column: number): void {
    const lastRow = untrack(count) - 1
    const nextRow = Math.max(-1, Math.min(row, lastRow))
    const nextColumn = Math.max(0, Math.min(column, columnCount - 1))
    const moved = nextRow !== untrack(activeRow) || nextColumn !== untrack(activeColumn)
    // Event handlers run batched, so a newly rendered row may not be in the
    // DOM yet: the tab-stop effect focuses it once the rows are updated.
    focusPending = moved
    batch(() => {
      activeRow.set(nextRow)
      activeColumn.set(nextColumn)
      scrollRowIntoView(nextRow)
    })
    if (!moved) findTarget(nextRow, nextColumn)?.focus({ preventScroll: true })
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey || !root) return
    const row = untrack(activeRow)
    const column = untrack(activeColumn)
    const lastRow = untrack(count) - 1
    const control = event.ctrlKey || event.metaKey
    const rtl = getComputedStyle(root).direction === 'rtl'
    const page = Math.max(1, Math.floor(viewportHeight() / rowHeight()) - 1)
    switch (event.key) {
      case 'ArrowDown':
        focusCell(row + 1, column)
        break
      case 'ArrowUp':
        focusCell(row - 1, column)
        break
      case 'ArrowRight':
        focusCell(row, column + (rtl ? -1 : 1))
        break
      case 'ArrowLeft':
        focusCell(row, column + (rtl ? 1 : -1))
        break
      case 'Home':
        if (control) {
          root.scrollTop = 0
          scrollTop.set(0)
        }
        focusCell(control ? -1 : row, 0)
        break
      case 'End':
        focusCell(control ? lastRow : row, columnCount - 1)
        break
      case 'PageDown':
        focusCell(Math.min(lastRow, row + page), column)
        break
      case 'PageUp':
        focusCell(row < 0 ? -1 : Math.max(0, row - page), column)
        break
      case ' ': {
        // Buttons and checkboxes handle Space themselves.
        const target = event.target as HTMLElement
        if (!selectable || row < 0 || target.getAttribute('role') !== 'gridcell') return
        toggleRow(row)
        break
      }
      default:
        return
    }
    event.preventDefault()
  }

  function onFocusIn(event: FocusEvent): void {
    const target = event.target as HTMLElement
    const cell = target.closest<HTMLElement>('[data-column]')
    const rowElement = cell?.closest<HTMLElement>('[data-row]')
    if (!cell || !rowElement || !root?.contains(rowElement)) return
    batch(() => {
      activeRow.set(Number(rowElement.dataset.row))
      activeColumn.set(Number(cell.dataset.column))
    })
  }

  // One element in the grid is in the Tab order: the active cell's target.
  let tabStop: HTMLElement | null = null
  const mounted = signal(false)
  effect(() => {
    if (!mounted()) return
    // The active row is pinned, so its element only changes with the data.
    rows()
    const row = activeRow()
    const column = activeColumn()
    untrack(() => {
      const target = findTarget(row, column) ?? findTarget(-1, column) ?? findTarget(-1, 0)
      if (tabStop && tabStop !== target) tabStop.tabIndex = -1
      if (target) target.tabIndex = 0
      tabStop = target
      if (focusPending && target) {
        focusPending = false
        target.focus({ preventScroll: true })
      }
    })
  })

  effect(() => {
    const some = someSelected()
    if (selectAll) selectAll.indeterminate = some
  })

  onMount(() => {
    const element = root
    if (!element) return
    const onScroll = () => scrollTop.set(element.scrollTop)
    element.addEventListener('scroll', onScroll, { passive: true })
    const measure = () => viewport.set(viewportHeight())
    measure()
    let observer: ResizeObserver | undefined
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure)
      observer.observe(element)
    }
    if (selectAll) selectAll.indeterminate = untrack(someSelected)
    mounted.set(true)
    onCleanup(() => {
      element.removeEventListener('scroll', onScroll)
      observer?.disconnect()
    })
  })

  const sortOf = (key: string): DataGridSortDirection | undefined => {
    const sort = sortState()
    return sort && sort.key === key ? sort.direction : undefined
  }

  return (
    <div
      // Firefox puts scroll containers in the Tab order; the grid has its own
      // tab stop (the active cell).
      tabIndex={-1}
      {...native}
      class={['benos-data-grid', local.class].filter(Boolean).join(' ')}
      role="grid"
      aria-label={local.label}
      aria-rowcount={count() + 1}
      aria-colcount={columnCount}
      aria-multiselectable={selectable ? 'true' : undefined}
      style={{
        'block-size': cssLength(local.height),
        '--benos-data-grid-columns': template,
        '--benos-data-grid-row-height': rowHeight() + 'px',
      }}
      onKeydown={onKeyDown}
      onFocusin={onFocusIn}
      ref={(element: HTMLDivElement) => {
        root = element
        local.ref?.(element)
      }}
    >
      <div class="benos-data-grid__canvas" style={{ 'min-inline-size': minimumWidth }}>
        <div
          class="benos-data-grid__head"
          role="rowgroup"
          ref={(element: HTMLDivElement) => {
            header = element
          }}
        >
          <div
            class="benos-data-grid__row benos-data-grid__row--head"
            role="row"
            aria-rowindex={1}
            data-row="-1"
          >
            {selectable ? (
              <div
                class="benos-data-grid__header benos-data-grid__select"
                role="columnheader"
                data-column="0"
              >
                <input
                  class="benos-data-grid__checkbox"
                  type="checkbox"
                  tabIndex={-1}
                  aria-label={local.selectAllLabel}
                  checked={allSelected()}
                  disabled={count() === 0}
                  onChange={(event: Event) => {
                    toggleAll()
                    ;(event.currentTarget as HTMLInputElement).checked = untrack(allSelected)
                  }}
                  ref={(element: HTMLInputElement) => {
                    selectAll = element
                  }}
                />
              </div>
            ) : null}
            {columns.map((column, index) =>
              column.sortable === false ? (
                <div
                  class={
                    'benos-data-grid__header' +
                    (column.numeric ? ' benos-data-grid__header--numeric' : '')
                  }
                  role="columnheader"
                  tabIndex={-1}
                  dir="auto"
                  data-column={String(index + offset)}
                >
                  {column.header}
                </div>
              ) : (
                <div
                  class={
                    'benos-data-grid__header' +
                    (column.numeric ? ' benos-data-grid__header--numeric' : '')
                  }
                  role="columnheader"
                  aria-sort={sortOf(column.key) ?? 'none'}
                  data-column={String(index + offset)}
                >
                  <button
                    class="benos-data-grid__sort"
                    type="button"
                    tabIndex={-1}
                    onClick={() => setSort(nextDataGridSort(sortState(), column.key))}
                  >
                    <span dir="auto">{column.header}</span>
                    <span aria-hidden="true" class="benos-data-grid__indicator">
                      {sortOf(column.key) === 'ascending'
                        ? '↑'
                        : sortOf(column.key) === 'descending'
                          ? '↓'
                          : '↕'}
                    </span>
                  </button>
                </div>
              ),
            )}
          </div>
        </div>
        <div
          class="benos-data-grid__body"
          role="rowgroup"
          style={{ 'block-size': Math.max(count(), 1) * rowHeight() + 'px' }}
        >
          <Show
            when={count() > 0}
            fallback={
              <div
                class="benos-data-grid__row benos-data-grid__row--empty"
                role="row"
                aria-rowindex={2}
              >
                <div class="benos-data-grid__empty" role="gridcell" dir="auto">
                  {local.emptyMessage}
                </div>
              </div>
            }
          >
            <For each={slots()} by={(slot) => slot.slot}>
              {(slot) => {
                const at = () => slot().position
                const row = computed(() => rowAt(at()))
                const selected = computed(() => selection().has(rowKey()(row())))
                return (
                  <div
                    class="benos-data-grid__row"
                    role="row"
                    aria-rowindex={at() + 2}
                    aria-selected={selectable ? String(selected()) : undefined}
                    data-row={String(at())}
                    style={{ transform: 'translateY(' + at() * rowHeight() + 'px)' }}
                  >
                    {selectable ? (
                      <div
                        class="benos-data-grid__cell benos-data-grid__select"
                        role="gridcell"
                        data-column="0"
                      >
                        <input
                          class="benos-data-grid__checkbox"
                          type="checkbox"
                          tabIndex={-1}
                          aria-label={
                            rowLabel()
                              ? (rowLabel() as (row: Row) => string)(row())
                              : 'Select ' + text(columns[0]?.value(row()))
                          }
                          checked={selected()}
                          onChange={(event: Event) => {
                            toggleRow(untrack(at))
                            ;(event.currentTarget as HTMLInputElement).checked = untrack(selected)
                          }}
                        />
                      </div>
                    ) : null}
                    {columns.map((column, index) => (
                      <div
                        class={
                          column.numeric
                            ? 'benos-data-grid__cell benos-data-grid__cell--numeric'
                            : 'benos-data-grid__cell'
                        }
                        role="gridcell"
                        tabIndex={-1}
                        dir={column.numeric ? undefined : 'auto'}
                        data-column={String(index + offset)}
                      >
                        {column.cell ? column.cell(row()) : text(column.value(row()))}
                      </div>
                    ))}
                  </div>
                )
              }}
            </For>
          </Show>
        </div>
      </div>
    </div>
  )
}

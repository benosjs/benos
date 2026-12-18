import { computed, createUniqueId, signal } from '@benosjs/core'
import { For, mergeProps, Show, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import { Checkbox } from './checkbox.js'
import { Input } from './input.js'
import { Label } from './label.js'
import { Pagination } from './pagination.js'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './table.js'

export type DataTableSortDirection = 'ascending' | 'descending'

export interface DataTableSort {
  key: string
  direction: DataTableSortDirection
}

export interface DataTableColumn<Row> {
  key: string
  label: string
  /** The value used to filter and sort, and shown when `render` is omitted. */
  value: (row: Row) => string | number | null | undefined
  /** Number columns align to the inline end and sort numerically. */
  type?: 'text' | 'number'
  /** Default `true`. */
  sortable?: boolean
  render?: (row: Row) => Child
}

export interface DataTableBlockCopy {
  filterLabel: string
  filterPlaceholder: string
  selectAll: string
  selectRow: string
  selected: string
  showing: string
  empty: string
  paginationLabel: string
  previous: string
  next: string
  page: string
}

export const dataTableBlockCopy: DataTableBlockCopy = {
  filterLabel: 'Filter rows',
  filterPlaceholder: 'Type to filter…',
  selectAll: 'Select all rows on this page',
  selectRow: 'Select {row}',
  selected: '{count} of {total} selected.',
  showing: 'Showing {from}–{to} of {total}.',
  empty: 'No rows match the filter.',
  paginationLabel: 'Table pages',
  previous: 'Previous',
  next: 'Next',
  page: 'Page {page}',
}

export interface DataTableBlockOwnProps<Row> {
  id?: string
  class?: string
  caption: string
  rows: readonly Row[]
  rowKey: (row: Row) => string
  /** Names the row for its selection checkbox, for example the person's name. */
  rowLabel: (row: Row) => string
  columns: readonly DataTableColumn<Row>[]
  /** Rows per page (default 10). */
  pageSize?: number
  /** Show selection checkboxes (default `true`). */
  selectable?: boolean
  /** Controlled selection: row keys. */
  selected?: readonly string[]
  defaultSelected?: readonly string[]
  onSelectionChange?: (keys: string[]) => void
  defaultSort?: DataTableSort | null
  onSortChange?: (sort: DataTableSort | null) => void
  /** Extra toolbar content, such as bulk actions. */
  toolbar?: Child
  copy?: Partial<DataTableBlockCopy>
  dir?: 'ltr' | 'rtl'
  ref?: (element: HTMLDivElement) => void
}

export type DataTableBlockProps<Row> = Omit<
  JSX.IntrinsicElements['div'],
  keyof DataTableBlockOwnProps<Row> | 'children'
> &
  DataTableBlockOwnProps<Row>

function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/gu, (match, key: string) =>
    key in values ? String(values[key]) : match,
  )
}

/**
 * A table with a text filter, sortable columns, row selection and
 * pagination, built on the `table`, `checkbox`, `input` and `pagination`
 * components. Everything runs on the rows passed in; for very large row
 * counts use a virtualized grid instead.
 */
export function DataTableBlock<Row>(props: DataTableBlockProps<Row>): JSX.Element {
  const merged = mergeProps(
    {
      pageSize: 10,
      selectable: true,
      defaultSelected: [] as readonly string[],
      defaultSort: null as DataTableSort | null,
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'caption',
    'rows',
    'rowKey',
    'rowLabel',
    'columns',
    'pageSize',
    'selectable',
    'selected',
    'defaultSelected',
    'onSelectionChange',
    'defaultSort',
    'onSortChange',
    'toolbar',
    'copy',
    'dir',
    'ref',
  ] as const)
  const id = local.id ?? createUniqueId()
  const text = (key: keyof DataTableBlockCopy, values: Record<string, string | number> = {}) =>
    format(local.copy?.[key] ?? dataTableBlockCopy[key], values)

  const query = signal('')
  const sort = signal<DataTableSort | null>(local.defaultSort)
  const page = signal(1)
  const internalSelection = signal<ReadonlySet<string>>(new Set(local.defaultSelected))
  const selection = computed<ReadonlySet<string>>(() =>
    local.selected === undefined ? internalSelection() : new Set(local.selected),
  )

  const filtered = computed(() => {
    const needle = query().trim().toLocaleLowerCase()
    if (needle === '') return local.rows
    return local.rows.filter((row) =>
      local.columns.some((column) =>
        String(column.value(row) ?? '')
          .toLocaleLowerCase()
          .includes(needle),
      ),
    )
  })
  const sorted = computed(() => {
    const current = sort()
    const column = current && local.columns.find((candidate) => candidate.key === current.key)
    if (!current || !column) return filtered()
    const collator = new Intl.Collator(undefined, {
      numeric: column.type === 'number',
      sensitivity: 'base',
    })
    return [...filtered()].sort((left, right) => {
      const a = column.value(left)
      const b = column.value(right)
      const order =
        a == null
          ? b == null
            ? 0
            : 1
          : b == null
            ? -1
            : typeof a === 'number' && typeof b === 'number'
              ? a - b
              : collator.compare(String(a), String(b))
      return current.direction === 'ascending' ? order : -order
    })
  })
  const pageCount = computed(() => Math.max(1, Math.ceil(sorted().length / local.pageSize)))
  const currentPage = computed(() => Math.min(page(), pageCount()))
  const pageRows = computed(() => {
    const start = (currentPage() - 1) * local.pageSize
    return sorted().slice(start, start + local.pageSize)
  })
  const pageKeys = computed(() => pageRows().map((row) => local.rowKey(row)))
  const allOnPage = () => pageKeys().length > 0 && pageKeys().every((key) => selection().has(key))
  const someOnPage = () => pageKeys().some((key) => selection().has(key))

  const setSelection = (next: Set<string>) => {
    internalSelection.set(next)
    local.onSelectionChange?.([...next])
  }
  const toggleRow = (key: string, on: boolean) => {
    const next = new Set(selection())
    if (on) next.add(key)
    else next.delete(key)
    setSelection(next)
  }
  const togglePage = (on: boolean) => {
    const next = new Set(selection())
    for (const key of pageKeys()) {
      if (on) next.add(key)
      else next.delete(key)
    }
    setSelection(next)
  }
  const toggleSort = (key: string) => {
    const current = sort()
    const next: DataTableSort | null =
      !current || current.key !== key
        ? { key, direction: 'ascending' }
        : current.direction === 'ascending'
          ? { key, direction: 'descending' }
          : null
    sort.set(next)
    page.set(1)
    local.onSortChange?.(next)
  }
  const status = () => {
    const total = sorted().length
    const from = total === 0 ? 0 : (currentPage() - 1) * local.pageSize + 1
    const to = Math.min(total, currentPage() * local.pageSize)
    const showing = text('showing', { from, to, total })
    return local.selectable
      ? text('selected', { count: selection().size, total: local.rows.length }) + ' ' + showing
      : showing
  }
  const columnCount = () => local.columns.length + (local.selectable ? 1 : 0)
  const ref = (element: HTMLDivElement) => local.ref?.(element)

  return (
    <div
      {...native}
      id={id}
      dir={local.dir}
      class={['benos-data-table-block', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      <div class="benos-data-table-block__toolbar">
        <div class="benos-data-table-block__filter">
          <Label for={id + '-filter'}>{text('filterLabel')}</Label>
          <Input
            id={id + '-filter'}
            type="search"
            size="sm"
            placeholder={text('filterPlaceholder')}
            aria-controls={id + '-table'}
            value={query()}
            onInput={(event) => {
              query.set(event.currentTarget.value)
              page.set(1)
            }}
          />
        </div>
        {local.toolbar}
      </div>
      <Table id={id + '-table'} class="benos-data-table-block__table">
        <TableCaption>{local.caption}</TableCaption>
        <TableHeader>
          <TableRow>
            <Show when={local.selectable}>
              <TableHead class="benos-data-table-block__select">
                <Checkbox
                  checked={allOnPage() ? true : someOnPage() ? 'indeterminate' : false}
                  disabled={pageKeys().length === 0}
                  onCheckedChange={(details) => togglePage(details.checked === true)}
                >
                  <span class="benos-data-table-block__sr-only">{text('selectAll')}</span>
                </Checkbox>
              </TableHead>
            </Show>
            {local.columns.map((column) => {
              const direction = () =>
                sort()?.key === column.key ? (sort()?.direction ?? 'none') : 'none'
              return (
                <TableHead
                  numeric={column.type === 'number'}
                  aria-sort={column.sortable === false ? undefined : direction()}
                >
                  {column.sortable === false ? (
                    column.label
                  ) : (
                    <button
                      type="button"
                      tabIndex={0}
                      class="benos-data-table-block__sort"
                      onClick={() => toggleSort(column.key)}
                    >
                      <span dir="auto">{column.label}</span>
                      <span class="benos-data-table-block__sort-icon" aria-hidden="true">
                        {direction() === 'ascending'
                          ? '↑'
                          : direction() === 'descending'
                            ? '↓'
                            : '↕'}
                      </span>
                    </button>
                  )}
                </TableHead>
              )
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          <Show
            when={pageRows().length > 0}
            fallback={
              <TableRow>
                <TableCell colSpan={columnCount()} class="benos-data-table-block__empty">
                  {text('empty')}
                </TableCell>
              </TableRow>
            }
          >
            <For each={pageRows()} by={(row) => local.rowKey(row)}>
              {(row) => {
                const key = local.rowKey(row())
                return (
                  <TableRow selected={selection().has(key)}>
                    <Show when={local.selectable}>
                      <TableCell class="benos-data-table-block__select">
                        <Checkbox
                          checked={selection().has(key)}
                          onCheckedChange={(details) => toggleRow(key, details.checked === true)}
                        >
                          <span class="benos-data-table-block__sr-only">
                            {text('selectRow', { row: local.rowLabel(row()) })}
                          </span>
                        </Checkbox>
                      </TableCell>
                    </Show>
                    {local.columns.map((column) => (
                      <TableCell numeric={column.type === 'number'}>
                        {column.render ? column.render(row()) : (column.value(row()) ?? '—')}
                      </TableCell>
                    ))}
                  </TableRow>
                )
              }}
            </For>
          </Show>
        </TableBody>
      </Table>
      <div class="benos-data-table-block__footer">
        <p class="benos-data-table-block__status" role="status" dir="auto">
          {status()}
        </p>
        <Show when={pageCount() > 1}>
          <Pagination
            class="benos-data-table-block__pagination"
            page={currentPage()}
            pageCount={pageCount()}
            label={text('paginationLabel')}
            previousLabel={text('previous')}
            nextLabel={text('next')}
            pageLabel={(number) => text('page', { page: number })}
            onPageChange={(next) => page.set(next)}
          />
        </Show>
      </div>
    </div>
  )
}

/* global document */
// The same grid built on @tanstack/table-core (rows, sorting, selection) and
// @tanstack/virtual-core (windowing), rendered with vanilla DOM. Markup,
// classes and CSS match the Benos component so both pay the same style,
// layout and paint cost. Rendering is keyed by virtual index and reuses row
// elements: a reused row only rewrites its text when the row under it
// changed.
import {
  constructTable,
  createColumnHelper,
  createSortedRowModel,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
} from '@tanstack/table-core'
import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings'
import {
  Virtualizer,
  elementScroll,
  observeElementOffset,
  observeElementRect,
} from '@tanstack/virtual-core'
import '../../../registry/source/css/data-grid.css'
import './page.css'
import {
  OVERSCAN,
  ROW_HEIGHT,
  VIEWPORT_HEIGHT,
  columns,
  template,
} from './data.js'
import { installHarness } from './harness.js'

const features = tableFeatures({
  coreReactivityFeature: storeReactivityBindings(),
  rowSortingFeature,
  rowSelectionFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
})
const helper = createColumnHelper()
const columnDefs = helper.columns(
  columns.map((column) =>
    helper.accessor(column.key, {
      id: column.key,
      header: column.header,
      // Ascending first, like the Benos grid.
      sortDescFirst: false,
    }),
  ),
)

function element(tag, className, attributes) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (attributes)
    for (const [name, value] of Object.entries(attributes))
      node.setAttribute(name, value)
  return node
}

function mount(host, data) {
  const table = constructTable({
    features,
    columns: columnDefs,
    data,
    getRowId: (row) => String(row.id),
    enableMultiSort: false,
  })

  const grid = element('div', 'benos-data-grid', {
    role: 'grid',
    'aria-label': 'People',
    'aria-rowcount': String(data.length + 1),
    'aria-colcount': String(columns.length + 1),
    'aria-multiselectable': 'true',
  })
  grid.style.setProperty('block-size', VIEWPORT_HEIGHT + 'px')
  grid.style.setProperty('--benos-data-grid-columns', template)
  grid.style.setProperty('--benos-data-grid-row-height', ROW_HEIGHT + 'px')
  const canvas = element('div', 'benos-data-grid__canvas')
  canvas.style.setProperty(
    'min-inline-size',
    'calc(2.75rem + ' +
      columns.map((column) => column.width ?? '6rem').join(' + ') +
      ')',
  )
  const head = element('div', 'benos-data-grid__head', { role: 'rowgroup' })
  const headRow = element(
    'div',
    'benos-data-grid__row benos-data-grid__row--head',
    { role: 'row', 'aria-rowindex': '1', 'data-row': '-1' },
  )
  const body = element('div', 'benos-data-grid__body', { role: 'rowgroup' })
  head.append(headRow)
  canvas.append(head, body)
  grid.append(canvas)

  // Header: select-all checkbox and sort buttons.
  const selectCell = element(
    'div',
    'benos-data-grid__header benos-data-grid__select',
    { role: 'columnheader', 'data-column': '0' },
  )
  const selectAll = element('input', 'benos-data-grid__checkbox', {
    type: 'checkbox',
    tabindex: '-1',
    'aria-label': 'Select all rows',
  })
  selectAll.addEventListener('change', (event) => {
    table.getToggleAllRowsSelectedHandler()(event)
    render()
  })
  selectCell.append(selectAll)
  headRow.append(selectCell)
  const headers = table.getHeaderGroups()[0].headers.map((header, index) => {
    const definition = columns[index]
    const cell = element(
      'div',
      'benos-data-grid__header' +
        (definition.numeric ? ' benos-data-grid__header--numeric' : ''),
      { role: 'columnheader', 'data-column': String(index + 1) },
    )
    const button = element('button', 'benos-data-grid__sort', {
      type: 'button',
      tabindex: '-1',
    })
    const label = element('span', '', { dir: 'auto' })
    label.textContent = String(header.column.columnDef.header)
    const indicator = element('span', 'benos-data-grid__indicator', {
      'aria-hidden': 'true',
    })
    button.append(label, indicator)
    button.addEventListener('click', (event) => {
      header.column.getToggleSortingHandler()?.(event)
      render()
    })
    cell.append(button)
    headRow.append(cell)
    return { cell, indicator, column: header.column }
  })

  // Rows: one template, cloned per row.
  const rowTemplate = element('div', 'benos-data-grid__row', { role: 'row' })
  const checkCell = element(
    'div',
    'benos-data-grid__cell benos-data-grid__select',
    {
      role: 'gridcell',
      'data-column': '0',
    },
  )
  checkCell.append(
    element('input', 'benos-data-grid__checkbox', {
      type: 'checkbox',
      tabindex: '-1',
    }),
  )
  rowTemplate.append(checkCell)
  columns.forEach((column, index) => {
    const cell = element(
      'div',
      column.numeric
        ? 'benos-data-grid__cell benos-data-grid__cell--numeric'
        : 'benos-data-grid__cell',
      { role: 'gridcell', tabindex: '-1', 'data-column': String(index + 1) },
    )
    if (!column.numeric) cell.setAttribute('dir', 'auto')
    rowTemplate.append(cell)
  })

  let rendered = new Map()
  let modelRows = table.getRowModel().rows

  function createRow(index) {
    const node = rowTemplate.cloneNode(true)
    node.setAttribute('aria-rowindex', String(index + 2))
    node.setAttribute('data-row', String(index))
    node.style.transform = 'translateY(' + index * ROW_HEIGHT + 'px)'
    const box = node.firstChild.firstChild
    box.addEventListener('change', (event) => {
      node.__row.getToggleSelectedHandler()(event)
      render()
    })
    node.__box = box
    node.__row = undefined
    return node
  }

  function fillRow(node, row) {
    node.__row = row
    const cells = row.getAllCells()
    let cell = node.firstChild.nextSibling
    for (let index = 0; index < cells.length; index++) {
      const value = cells[index].getValue()
      cell.textContent = value == null || value === '' ? '—' : String(value)
      cell = cell.nextSibling
    }
    node.__box.setAttribute('aria-label', 'Select ' + row.original.id)
  }

  function renderRows() {
    const items = virtualizer.getVirtualItems()
    const next = new Map()
    for (const item of items) {
      const row = modelRows[item.index]
      const node = rendered.get(item.index) ?? createRow(item.index)
      if (node.__row !== row) fillRow(node, row)
      const selected = row.getIsSelected()
      if (node.__selected !== selected) {
        node.__selected = selected
        node.setAttribute('aria-selected', String(selected))
        node.__box.checked = selected
      }
      next.set(item.index, node)
    }
    for (const [index, node] of rendered) if (!next.has(index)) node.remove()
    rendered = next
    // Keep DOM order equal to display order.
    let cursor = body.firstChild
    for (const item of items) {
      const node = next.get(item.index)
      if (node === cursor) cursor = cursor.nextSibling
      else body.insertBefore(node, cursor)
    }
  }

  function renderHeader() {
    for (const { cell, indicator, column } of headers) {
      const sorted = column.getIsSorted()
      cell.setAttribute(
        'aria-sort',
        sorted === 'asc'
          ? 'ascending'
          : sorted === 'desc'
            ? 'descending'
            : 'none',
      )
      indicator.textContent =
        sorted === 'asc' ? '↑' : sorted === 'desc' ? '↓' : '↕'
    }
    selectAll.checked = table.getIsAllRowsSelected()
    selectAll.indeterminate = table.getIsSomeRowsSelected()
  }

  function render() {
    modelRows = table.getRowModel().rows
    renderHeader()
    renderRows()
  }

  host.append(grid)
  const virtualizer = new Virtualizer({
    count: data.length,
    getScrollElement: () => grid,
    estimateSize: () => ROW_HEIGHT,
    overscan: OVERSCAN,
    scrollMargin: head.offsetHeight,
    observeElementRect,
    observeElementOffset,
    scrollToFn: elementScroll,
    onChange: () => renderRows(),
  })
  body.style.setProperty('block-size', virtualizer.getTotalSize() + 'px')
  virtualizer._didMount()
  virtualizer._willUpdate()
  render()
}

installHarness('tanstack', mount)

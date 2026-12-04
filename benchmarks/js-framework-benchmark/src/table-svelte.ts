import { mount } from 'svelte'
import TableSvelte from './TableSvelte.svelte'
import { makeTableRows } from './table-data'
import { makeColumns } from './table-model'
import './table-bench.css'

declare global {
  interface Window {
    __benosTableBench: {
      initial: Promise<number>
      sort: () => Promise<{
        elapsed: number
        count: number
        firstName?: string
      }>
    }
  }
}

const size = Number(new URLSearchParams(location.search).get('rows') ?? 5_000)
const columnCount = Number(
  new URLSearchParams(location.search).get('columns') ?? 3,
)
const rows = makeTableRows(size)
const columns = makeColumns(columnCount)
const started = performance.now()

const host = document.querySelector<HTMLElement>('#main')
if (!host) throw new Error('Table benchmark mount is missing')
mount(TableSvelte, { target: host, props: { rows, columns } })
window.__benosTableBench = {
  initial: new Promise((resolve) => {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => resolve(performance.now() - started)),
    )
  }),
  sort: async () => {
    const button = document.querySelector<HTMLButtonElement>(
      '.benos-sortable-table__sort',
    )
    if (!button) throw new Error('Sortable Name header was not rendered.')
    const start = performance.now()
    button.click()
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await new Promise((resolve) => requestAnimationFrame(resolve))
    return {
      elapsed: performance.now() - start,
      count: document.querySelectorAll('tbody tr').length,
      firstName: document.querySelector('tbody tr td')?.textContent,
    }
  },
}

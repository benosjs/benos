/* global Event, document, performance, requestAnimationFrame, setTimeout, window */
// Runs inside the page. Each adapter mounts a grid into `host`; the harness
// measures both the same way: synchronous work plus a forced style and layout
// pass, and separately the time until two animation frames have passed.
import { ROW_HEIGHT, createRows } from './data.js'

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
const settle = () => new Promise((resolve) => setTimeout(resolve, 30))
const layout = () => document.body.getBoundingClientRect().height

export function installHarness(name, mount) {
  const host = document.querySelector('#app')
  let grid
  const bench = {
    name,
    async mount(count) {
      const rows = createRows(count)
      await settle()
      const start = performance.now()
      mount(host, rows)
      layout()
      const work = performance.now() - start
      await frame()
      await frame()
      const painted = performance.now() - start
      grid = host.querySelector('[role="grid"]')
      return { work, painted, ...bench.snapshot() }
    },
    snapshot() {
      const rows = [...grid.querySelectorAll('[role="row"][aria-rowindex]')]
        .filter((row) => row.getAttribute('aria-rowindex') !== '1')
        .map((row) => ({
          index: Number(row.getAttribute('aria-rowindex')),
          id: row.querySelector('[data-column="1"]')?.textContent,
          top: row.getBoundingClientRect().top,
        }))
        .sort((a, b) => a.index - b.index)
      const gridTop = grid.getBoundingClientRect().top
      return {
        domRows: rows.length,
        rowCount: Number(grid.getAttribute('aria-rowcount')),
        scrollHeight: grid.scrollHeight,
        // First row whose top is at or below the header: what the user sees.
        firstVisible: rows.find((row) => row.top - gridTop >= ROW_HEIGHT - 1)
          ?.id,
        ids: rows.map((row) => row.id),
      }
    },
    /** `steps` scroll positions; each is applied, dispatched and laid out. */
    async scroll(positions) {
      let work = 0
      const start = performance.now()
      for (const top of positions) {
        const begin = performance.now()
        grid.scrollTop = top
        grid.dispatchEvent(new Event('scroll'))
        layout()
        work += performance.now() - begin
        await frame()
      }
      return { work, wall: performance.now() - start, ...bench.snapshot() }
    },
    async sort(header) {
      const button = [...grid.querySelectorAll('[role="columnheader"]')]
        .find((cell) => cell.textContent.trim().startsWith(header))
        ?.querySelector('button')
      if (!button) throw new Error(`No sort button for ${header}`)
      grid.scrollTop = 0
      grid.dispatchEvent(new Event('scroll'))
      await frame()
      await settle()
      const start = performance.now()
      button.click()
      layout()
      const work = performance.now() - start
      await frame()
      await frame()
      const painted = performance.now() - start
      return {
        work,
        painted,
        sort: button.closest('[role="columnheader"]').getAttribute('aria-sort'),
        ...bench.snapshot(),
      }
    },
  }
  window.__gridBench = bench
}

/* global process, URL, Buffer */
// Server render time and HTML size for the same page in Benos and Solid: a
// sortable table under a header and a filter form. The Benos component is
// compiled with the real compiler (the client build's `safe` output, which
// the server renders from the direct skeleton). The Solid component is the
// hand-lowered equivalent of babel-preset-solid's `ssr` output without
// hydration keys, so its HTML cannot be hydrated. The `bound-*` variants are
// SR-10a's hand-lowered Benos string pages (benchmarks/ssr-bounds.mjs).
//
// Protocol (docs/server-speed-plan.md): production builds, interleaved
// rounds with the variant order rotated, two warmups and seven measured
// rounds by default, median [min-max] per render. A round runs each variant
// enough times to take about --target-ms, then records the mean per render.
// Run after `pnpm build`:
//
//   node --expose-gc benchmarks/ssr.mjs [rows] [--rounds 7] [--warmups 2]
//     [--target-ms 200] [--variants benos,solid,bound-v1,bound-v2,bound-v2-fast]
//     [--out results.json]

import { performance } from 'node:perf_hooks'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir, loadavg, cpus } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { transformJsx } from '../packages/compiler/dist/js/index.production.js'
import { renderToString as benosRenderToString } from '../packages/server/dist/js/index.production.js'
import { For as SolidFor, createSignal, createMemo } from 'solid-js'
import {
  renderToString as solidRenderToString,
  ssr,
  escape,
  ssrAttribute,
} from 'solid-js/web'

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? fallback : process.argv[index + 1]
}
const positional = process.argv
  .slice(2)
  .filter(
    (value, index, all) =>
      !value.startsWith('--') && !all[index - 1]?.startsWith('--'),
  )
const rowCount = Number(positional[0] ?? 1000)
const rounds = Number(option('rounds', 7))
const warmups = Number(option('warmups', 2))
const targetMs = Number(option('target-ms', 200))
const selected = option(
  'variants',
  'benos,solid,bound-v1,bound-v2,bound-v2-fast',
).split(',')
const out = option('out', null)

function makeRows(count) {
  const teams = ['Core', 'DOM', 'Compiler', 'Tooling', 'Examples']
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: `Record ${String(index + 1).padStart(5, '0')}`,
    team: teams[index % teams.length],
    value: ((index * 37) % 997) + 3,
  }))
}

const benosSource = `
import { computed, signal } from '@benosjs/core'
import { For, Show } from '@benosjs/dom'
export function App(props) {
  const rows = signal(props.rows)
  const filter = signal('')
  const sort = signal('id')
  const descending = signal(false)
  const visible = computed(() => {
    const query = filter().trim().toLowerCase()
    const key = sort()
    const direction = descending() ? -1 : 1
    return rows()
      .filter((row) => !query || row.name.toLowerCase().includes(query))
      .slice()
      .sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * direction)
  })
  return (
    <main class="records">
      <h1>Records</h1>
      <form class="filters" onSubmit={(event) => event.preventDefault()}>
        <label for="filter">Filter</label>
        <input id="filter" value={filter()} onInput={(event) => filter.set(event.currentTarget.value)} />
        <Show when={filter()} fallback={<p class="hint">Showing all {visible().length} rows</p>}>
          <p class="hint">{visible().length} rows match</p>
        </Show>
      </form>
      <table class="records-table">
        <thead>
          <tr>
            <th aria-sort={sort() === 'id' ? 'ascending' : 'none'}><button type="button" onClick={() => sort.set('id')}>ID</button></th>
            <th aria-sort={sort() === 'name' ? 'ascending' : 'none'}><button type="button" onClick={() => sort.set('name')}>Name</button></th>
            <th>Team</th>
            <th aria-sort={sort() === 'value' ? 'ascending' : 'none'}><button type="button" onClick={() => sort.set('value')}>Value</button></th>
          </tr>
        </thead>
        <tbody>
          <For each={visible()}>
            {(row) => (
              <tr class={row().value > 500 ? 'high' : 'low'}>
                <td>{row().id}</td>
                <td>{row().name}</td>
                <td>{row().team}</td>
                <td>{row().value}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </main>
  )
}
`

// What babel-preset-solid (generate: 'ssr') produces for the same JSX.
function SolidApp(props) {
  const [rows] = createSignal(props.rows)
  const [filter] = createSignal('')
  const [sort] = createSignal('id')
  const [descending] = createSignal(false)
  const visible = createMemo(() => {
    const query = filter().trim().toLowerCase()
    const key = sort()
    const direction = descending() ? -1 : 1
    return rows()
      .filter((row) => !query || row.name.toLowerCase().includes(query))
      .slice()
      .sort(
        (a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * direction,
      )
  })
  return ssr(
    [
      '<main class="records"><h1>Records</h1><form class="filters"><label for="filter">Filter</label><input id="filter"',
      '>',
      '</form><table class="records-table"><thead><tr><th',
      '><button type="button">ID</button></th><th',
      '><button type="button">Name</button></th><th>Team</th><th',
      '><button type="button">Value</button></th></tr></thead><tbody>',
      '</tbody></table></main>',
    ],
    ssrAttribute('value', escape(filter(), true), false),
    filter()
      ? ssr(['<p class="hint">', ' rows match</p>'], escape(visible().length))
      : ssr(
          ['<p class="hint">Showing all ', ' rows</p>'],
          escape(visible().length),
        ),
    ssrAttribute('aria-sort', sort() === 'id' ? 'ascending' : 'none', false),
    ssrAttribute('aria-sort', sort() === 'name' ? 'ascending' : 'none', false),
    ssrAttribute('aria-sort', sort() === 'value' ? 'ascending' : 'none', false),
    SolidFor({
      get each() {
        return visible()
      },
      children: (row) =>
        ssr(
          ['<tr', '><td>', '</td><td>', '</td><td>', '</td><td>', '</td></tr>'],
          ssrAttribute('class', row.value > 500 ? 'high' : 'low', false),
          escape(row.id),
          escape(row.name),
          escape(row.team),
          escape(row.value),
        ),
    }),
  )
}

const directory = await mkdtemp(join(tmpdir(), 'benos-ssr-bench-'))
const compiled = transformJsx(benosSource, {
  filename: 'app.tsx',
  development: false,
  optimization: 'safe',
})
const file = join(directory, 'app.mjs')
const dist = (name) =>
  new URL(`../packages/${name}.production.js`, import.meta.url).href
await writeFile(
  file,
  compiled.code
    .replace(
      /["']@benosjs\/dom\/internal["']/g,
      JSON.stringify(dist('dom/dist/js/internal')),
    )
    .replace(
      /["']@benosjs\/dom["']/g,
      JSON.stringify(dist('dom/dist/js/index')),
    )
    .replace(
      /["']@benosjs\/core["']/g,
      JSON.stringify(dist('core/dist/js/index')),
    ),
)
const { App: BenosApp } = await import(pathToFileURL(file).href)
const { jsx } = await import('../packages/dom/dist/js/index.production.js')

const { createBounds } = await import('./ssr-bounds.mjs')
const core = await import('../packages/core/dist/js/index.production.js')
const bounds = createBounds(core)

const rows = makeRows(rowCount)
const allVariants = {
  benos: async () =>
    (await benosRenderToString(() => jsx(BenosApp, { rows }))).html,
  solid: async () => solidRenderToString(() => SolidApp({ rows })),
  'bound-v1': async () => bounds.v1(rows),
  'bound-v2': async () => bounds.v2(rows),
  'bound-v2-fast': async () => bounds.v2Fast(rows),
}
const variants = selected.map((name) => {
  if (!allVariants[name]) throw new Error(`Unknown variant ${name}`)
  return { name, run: allVariants[name] }
})

// Every variant renders the same rows; bound-v1 is Benos's HTML exactly.
const html = {}
for (const variant of variants) html[variant.name] = await variant.run()
const rowsIn = (page) => (page.match(/<tr/g) ?? []).length - 1
for (const [name, page] of Object.entries(html))
  if (rowsIn(page) !== rowCount)
    throw new Error(`${name} did not render ${rowCount} rows`)
if (html.benos && html['bound-v1'] && html.benos !== html['bound-v1'])
  throw new Error('bound-v1 does not reproduce Benos HTML byte for byte')
if (
  html['bound-v2'] &&
  html['bound-v2-fast'] &&
  html['bound-v2'] !== html['bound-v2-fast']
)
  throw new Error('bound-v2-fast does not reproduce bound-v2 byte for byte')

// HTML bytes by category.
function bytesByCategory(page) {
  const count = (pattern) => (page.match(pattern) ?? []).join('').length
  const root = count(/<!--\/?benos:[^>]*-->/g)
  const payload = count(/<script type="application\/json"[^]*?<\/script>/g)
  const text = count(/<!--\/?b(:[0-9:]+)?-->/g)
  const item = count(/<!--\/?i-->/g)
  const empty = count(/<!---->/g)
  const markers = root + text + item + empty
  return {
    total: Buffer.byteLength(page),
    slotMarkers: text,
    itemMarkers: item,
    emptyMarkers: empty,
    rootMarkers: root,
    payload,
    content: Buffer.byteLength(page) - markers - payload,
  }
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

// Calibrate iterations per round so each variant takes about targetMs.
const iterations = {}
for (const variant of variants) {
  let count = 0
  const start = performance.now()
  while (performance.now() - start < 50 || count < 3) {
    await variant.run()
    count++
  }
  const perRender = (performance.now() - start) / count
  iterations[variant.name] = Math.max(3, Math.round(targetMs / perRender))
}

const loadBefore = loadavg()
const times = Object.fromEntries(variants.map((variant) => [variant.name, []]))
for (let round = 0; round < warmups + rounds; round++) {
  const shift = round % variants.length
  const order = [...variants.slice(shift), ...variants.slice(0, shift)]
  for (const variant of order) {
    globalThis.gc?.()
    const count = iterations[variant.name]
    const start = performance.now()
    for (let index = 0; index < count; index++) await variant.run()
    const perRender = (performance.now() - start) / count
    if (round >= warmups) times[variant.name].push(perRender)
  }
}
const loadAfter = loadavg()

const reference = times.solid ? median(times.solid) : null
const results = variants.map(({ name }) => {
  const values = times[name]
  return {
    variant: name,
    medianMs: median(values),
    minMs: Math.min(...values),
    maxMs: Math.max(...values),
    perSolid: reference ? median(values) / reference : null,
    rendersPerRound: iterations[name],
    roundsMs: values,
    html: bytesByCategory(html[name]),
  }
})

const versionOf = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')).version
let commit = null
try {
  commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
    encoding: 'utf8',
  }).trim()
} catch {
  // not a checkout
}
const environment = {
  date: new Date().toISOString(),
  runtime: `${process.release?.name ?? 'node'} ${process.version}`,
  cpu: cpus()[0]?.model,
  commit,
  benos: versionOf('../packages/server/package.json'),
  solid: versionOf('../node_modules/solid-js/package.json'),
  rows: rowCount,
  warmups,
  rounds,
  targetMs,
  exposeGc: typeof globalThis.gc === 'function',
  loadAverage: { before: loadBefore, after: loadAfter },
}

process.stdout.write(
  `Server render, ${rowCount} rows, ${environment.runtime}, ${warmups} warmups + ${rounds} rounds, load ${loadBefore[0].toFixed(2)} -> ${loadAfter[0].toFixed(2)}${environment.exposeGc ? '' : ' (run with --expose-gc)'}\n`,
)
for (const result of results)
  process.stdout.write(
    `${result.variant.padEnd(13)} ${result.medianMs.toFixed(3)} ms [${result.minMs.toFixed(3)}-${result.maxMs.toFixed(3)}]${result.perSolid ? ` ${result.perSolid.toFixed(2)}x Solid` : ''}; HTML ${result.html.total} B (slot ${result.html.slotMarkers}, item ${result.html.itemMarkers}, empty ${result.html.emptyMarkers}, root ${result.html.rootMarkers}, content ${result.html.content})\n`,
  )
if (out)
  await writeFile(out, JSON.stringify({ environment, results }, null, 2) + '\n')
await rm(directory, { recursive: true, force: true })

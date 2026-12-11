/* global process, URL, gc, console */
// Server render time of the bench:ssr page for two builds of @benosjs/server,
// interleaved: the current build and a saved one. Run after `pnpm build`:
//
//   node --expose-gc benchmarks/ssr-ab.mjs <base-server-dist> [rows]
//
// <base-server-dist> is a copy of packages/server/dist from the base commit.
// Both builds render the same compiled page against the same core and DOM.
// Two warmup rounds, then seven rounds with the order alternating; each
// variant's time is the mean of a calibrated batch. Prints medians [min–max].

import { performance } from 'node:perf_hooks'
import { readFileSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { loadavg, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { transformJsx } from '../packages/compiler/dist/js/index.production.js'

const [baseDir, rowArg] = process.argv.slice(2)
if (!baseDir) throw new Error('usage: ssr-ab.mjs <base-server-dist> [rows]')
const rowCount = Number(rowArg ?? 1000)
const bench = readFileSync(new URL('./ssr.mjs', import.meta.url), 'utf8')
const benosSource = bench.match(/const benosSource = `([\s\S]*?)`\n/)[1]
const makeRows = new Function(
  `${bench.match(/function makeRows[\s\S]*?\n}\n/)[0]}; return makeRows`,
)()
const dist = (name) =>
  new URL(`../packages/${name}.production.js`, import.meta.url).href
const directory = await mkdtemp(join(tmpdir(), 'benos-ssr-ab-'))
const file = join(directory, 'app.mjs')
await writeFile(
  file,
  transformJsx(benosSource, { filename: 'app.tsx', optimization: 'safe' })
    .code.replace(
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
const { App } = await import(pathToFileURL(file).href)
const { jsx } = await import(dist('dom/dist/js/index'))
const builds = {
  base: await import(
    pathToFileURL(resolve(baseDir, 'js/index.production.js')).href
  ),
  current: await import(dist('server/dist/js/index')),
}
const rows = makeRows(rowCount)
const render = (name) => builds[name].renderToString(() => jsx(App, { rows }))
const html = {}
for (const name in builds) html[name] = (await render(name)).html
const same = html.base === html.current
if (!same && !process.env.SSR_AB_ALLOW_DIFFERENT_HTML)
  throw new Error(
    'the two builds render different HTML (set SSR_AB_ALLOW_DIFFERENT_HTML=1 to compare anyway)',
  )

async function batch(name, count) {
  const start = performance.now()
  for (let i = 0; i < count; i++) await render(name)
  return (performance.now() - start) / count
}
const counts = {}
for (const name in builds) {
  let count = 1
  while ((await batch(name, count)) * count < 200) count *= 2
  counts[name] = Math.max(3, count)
}
const results = { base: [], current: [] }
const load = loadavg()[0]
for (let round = 0; round < 9; round++) {
  const order = round % 2 ? ['current', 'base'] : ['base', 'current']
  for (const name of order) {
    gc()
    const ms = await batch(name, counts[name])
    if (round >= 2) results[name].push(ms)
  }
}
const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1]
const show = (list) =>
  `${median(list).toFixed(3)} ms [${Math.min(...list).toFixed(3)}–${Math.max(...list).toFixed(3)}]`
console.log(
  `${rowCount} rows, load ${load.toFixed(2)} → ${loadavg()[0].toFixed(2)}, HTML ${same ? `identical (${html.base.length} B)` : `${html.base.length} B → ${html.current.length} B`}`,
)
console.log(`base    ${show(results.base)}`)
console.log(
  `current ${show(results.current)}  ÷ base ${(median(results.current) / median(results.base)).toFixed(3)}`,
)
await rm(directory, { recursive: true })

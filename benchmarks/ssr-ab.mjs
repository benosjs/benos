/* global process, URL, gc, console */
// Server render time of the bench:ssr page for two builds, interleaved: the
// current build and a saved one. Run after `pnpm build`:
//
//   node --expose-gc benchmarks/ssr-ab.mjs <base> [rows]
//
// <base> is either a copy of packages/server/dist from the base commit (only
// the server differs; both render the page compiled by the current compiler
// against the current core and DOM), or a directory holding copies of the
// base commit's `compiler`, `core`, `dom`, and `server` dist folders (the whole
// stack differs: each build compiles the page with its own compiler and
// renders it with its own runtime). Two warmup rounds, then seven rounds with
// the order alternating; each variant's time is the mean of a calibrated
// batch. Prints medians [min–max].

import { performance } from 'node:perf_hooks'
import { existsSync, readFileSync } from 'node:fs'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { loadavg } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const [baseDir, rowArg] = process.argv.slice(2)
if (!baseDir) throw new Error('usage: ssr-ab.mjs <base> [rows]')
const rowCount = Number(rowArg ?? 1000)
const bench = readFileSync(new URL('./ssr.mjs', import.meta.url), 'utf8')
const benosSource = bench.match(/const benosSource = `([\s\S]*?)`\n/)[1]
const makeRows = new Function(
  `${bench.match(/function makeRows[\s\S]*?\n}\n/)[0]}; return makeRows`,
)()
const packages = new URL('../packages/', import.meta.url)
// Inside the repository, so the compiler copies resolve Babel from its
// node_modules.
const directory = await mkdtemp(
  join(fileURLToPath(new URL('.', import.meta.url)), '.ssr-ab-'),
)
const wholeStack = existsSync(join(baseDir, 'server', 'js'))

// A private copy of each build's dist folders, with every `@benosjs/*`
// specifier pointing into the copy, so two builds load side by side. Each
// module reads the globals its package registers when it is evaluated, and a
// build's modules are evaluated together, so the copies do not mix.
async function stack(name, roots) {
  const target = join(directory, name)
  for (const [pkg, root] of Object.entries(roots))
    await cp(root, join(target, pkg), { recursive: true })
  const file = (pkg, entry) =>
    pathToFileURL(join(target, pkg, 'js', `${entry}.production.js`)).href
  const ids = {
    '@benosjs/core/internal': file('core', 'internal'),
    '@benosjs/core': file('core', 'index'),
    '@benosjs/dom/internal': file('dom', 'internal'),
    '@benosjs/dom': file('dom', 'index'),
    '@benosjs/server': file('server', 'index'),
  }
  const relink = (code) =>
    code.replace(/(["'])(@benosjs\/[a-z/]+)\1/g, (match, _quote, id) =>
      ids[id] ? JSON.stringify(ids[id]) : match,
    )
  for (const [pkg, entries] of [
    ['core', ['index', 'internal']],
    ['dom', ['index', 'internal']],
    ['server', ['index']],
  ])
    for (const entry of entries) {
      const path = join(target, pkg, 'js', `${entry}.production.js`)
      await writeFile(path, relink(await readFile(path, 'utf8')))
    }
  const { transformJsx } = await import(file('compiler', 'index'))
  const app = join(target, 'app.mjs')
  await writeFile(
    app,
    relink(
      transformJsx(benosSource, { filename: 'app.tsx', optimization: 'safe' })
        .code,
    ),
  )
  const { App } = await import(pathToFileURL(app).href)
  const { jsx } = await import(ids['@benosjs/dom'])
  const { renderToString } = await import(ids['@benosjs/server'])
  return { App, jsx, renderToString }
}

const current = (pkg) => fileURLToPath(new URL(`${pkg}/dist`, packages))
const builds = {
  base: await stack(
    'base',
    wholeStack
      ? {
          compiler: join(baseDir, 'compiler'),
          core: join(baseDir, 'core'),
          dom: join(baseDir, 'dom'),
          server: join(baseDir, 'server'),
        }
      : {
          compiler: current('compiler'),
          core: current('core'),
          dom: current('dom'),
          server: resolve(baseDir),
        },
  ),
  current: await stack('current', {
    compiler: current('compiler'),
    core: current('core'),
    dom: current('dom'),
    server: current('server'),
  }),
}
const rows = makeRows(rowCount)
const render = (name) => {
  const { App, jsx, renderToString } = builds[name]
  return renderToString(() => jsx(App, { rows }))
}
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
  `${rowCount} rows, ${wholeStack ? 'whole stack' : 'server only'}, load ${load.toFixed(2)} → ${loadavg()[0].toFixed(2)}, HTML ${same ? `identical (${html.base.length} B)` : `${html.base.length} B → ${html.current.length} B`}`,
)
console.log(`base    ${show(results.base)}`)
console.log(
  `current ${show(results.current)}  ÷ base ${(median(results.current) / median(results.base)).toFixed(3)}`,
)
await rm(directory, { recursive: true })

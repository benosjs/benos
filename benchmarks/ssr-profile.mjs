/* global process, URL, console, setImmediate */
// Where `renderToString` spends its time and memory on the `bench:ssr` page.
// Builds unminified production copies of core, DOM, async, and server (the
// same `process.env.NODE_ENV = "production"` define as `pnpm build`, without
// minification so function names survive), compiles the page with the real
// compiler, and measures one of:
//
//   cpu       self time by function and category (inspector CPU profiler)
//   alloc     allocated bytes per render by category (sampling heap profiler,
//             objects collected by GC included); also for Solid
//   retained  objects and bytes per row held by a request's tree, from two
//             heap snapshots taken while a streamed request keeps its root
//
//   node benchmarks/ssr-profile.mjs cpu|alloc|retained [rows] [--out file]
//     [--keep]   keep the unminified builds, to read profile line numbers
//
// Run after `pnpm build`. Not a timing benchmark: proportions only.

import { Session } from 'node:inspector/promises'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'vite'
import { transformJsx } from '../packages/compiler/dist/js/index.production.js'

const mode = process.argv[2] ?? 'cpu'
const rowCount = Number(process.argv[3] ?? 5000)
const outIndex = process.argv.indexOf('--out')
const out = outIndex === -1 ? null : process.argv[outIndex + 1]
const repo = resolve(fileURLToPath(new URL('..', import.meta.url)))
const directory = await mkdtemp(join(tmpdir(), 'benos-ssr-profile-'))

// 1. Unminified production builds, one file per entry.
const entries = [
  ['core', 'index'],
  ['core', 'internal'],
  ['dom', 'index'],
  ['dom', 'internal'],
  ['async', 'index'],
  ['server', 'index'],
]
const fileOf = (name, entry) => join(directory, `${name}-${entry}.js`)
for (const [name, entry] of entries)
  await build({
    configFile: false,
    logLevel: 'silent',
    root: join(repo, 'packages', name),
    mode: 'production',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      target: 'es2022',
      outDir: join(directory, 'build', name),
      emptyOutDir: false,
      minify: false,
      lib: {
        entry: join(repo, 'packages', name, 'src', `${entry}.ts`),
        formats: ['es'],
        fileName: () => `${entry}.js`,
      },
      rollupOptions: { external: (id) => id.startsWith('@benosjs/') },
    },
  })
const specifiers = {
  '@benosjs/core/internal': fileOf('core', 'internal'),
  '@benosjs/core': fileOf('core', 'index'),
  '@benosjs/dom/internal': fileOf('dom', 'internal'),
  '@benosjs/dom': fileOf('dom', 'index'),
  '@benosjs/async': fileOf('async', 'index'),
  '@benosjs/server': fileOf('server', 'index'),
}
const relink = (code) =>
  code.replace(/(["'])(@benosjs\/[a-z/]+)\1/g, (match, quote, id) =>
    specifiers[id] ? JSON.stringify(pathToFileURL(specifiers[id]).href) : match,
  )
for (const [name, entry] of entries)
  await writeFile(
    fileOf(name, entry),
    relink(
      await readFile(join(directory, 'build', name, `${entry}.js`), 'utf8'),
    ),
  )

// 2. The bench:ssr page, plus a held variant for the retained snapshot.
const benchSource = await readFile(
  join(repo, 'benchmarks/ssr-sr10a.mjs'),
  'utf8',
)
const appStart =
  benchSource.indexOf('const benosSource = `') + 'const benosSource = `'.length
const appSource = benchSource.slice(
  appStart,
  benchSource.indexOf('\n`\n', appStart),
)
const heldSource = `import { resource, Suspense } from '@benosjs/async'
${appSource}
function Hold(props) {
  const data = resource(() => 1, () => props.gate, {
    ssr: { id: 'hold', key: () => 'k', serialize: (v) => v, deserialize: (v) => v },
  })
  return <Suspense fallback={<i>wait</i>}><b>{data.read()}</b></Suspense>
}
export function Held(props) {
  return <div><App rows={props.rows} /><Hold gate={props.gate} /></div>
}
`
const compile = async (source, file) => {
  const { code } = transformJsx(source, {
    filename: 'app.tsx',
    development: false,
    optimization: 'safe',
  })
  await writeFile(join(directory, file), relink(code))
  return import(pathToFileURL(join(directory, file)).href)
}
const { App } = await compile(appSource, 'app.mjs')
const { Held } = await compile(heldSource, 'held.mjs')
const { renderToString } = await import(
  pathToFileURL(fileOf('server', 'index')).href
)
const { jsx } = await import(pathToFileURL(fileOf('dom', 'index')).href)

function makeRows(count) {
  const teams = ['Core', 'DOM', 'Compiler', 'Tooling', 'Examples']
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: `Record ${String(index + 1).padStart(5, '0')}`,
    team: teams[index % teams.length],
    value: ((index * 37) % 997) + 3,
  }))
}
const rows = makeRows(rowCount)
const render = async () => (await renderToString(() => jsx(App, { rows }))).html

// 3. Categories, by file and function name.
const serverCategories = {
  skeleton: [
    'buildSkeleton',
    'compileSkeleton',
    'nodeAtPath',
    'decodeEntities',
    'element',
    'text',
    'comment',
    'insert',
    'remove',
    'fragment',
    'childrenOf',
    'moveChildren',
    'emptyComment',
  ],
  slots: [
    'createSlot',
    'updateSlot',
    'setSlotRange',
    'disposeMounted',
    'createChildMount',
    'mountValue',
  ],
  bindings: [
    'bind',
    'needsEffect',
    'applyOneProp',
    'applyProps',
    'readProp',
    'isGetter',
    'isEvent',
    'isDangerousUrl',
    'namespaceFor',
    'parentNamespace',
    'rejectDynamicContent',
    'pathOf',
  ],
  templates: [
    'mountDirectTemplate',
    'mountElement',
    'mountComponent',
    'mountTemplate',
    'mountShow',
    'mountSwitch',
    'mountDynamic',
    'mountBoundary',
    'mountPortal',
    'prepareStage',
  ],
  for: ['mountFor'],
  serialize: [
    'serialize',
    'serializeChildren',
    'serializeNodes',
    'escapeText',
    'escapeAttribute',
    'validateStructure',
    'elementPath',
  ],
  request: [
    'renderToString',
    'beginRequest',
    'settle',
    'snapshotEntries',
    'stringifyPayload',
    'payloadScript',
    'checkPayloadSize',
    'setTearingDown',
  ],
}
const byServerName = new Map(
  Object.entries(serverCategories).flatMap(([category, names]) =>
    names.map((name) => [name, category]),
  ),
)
// Anonymous functions take the category of the top-level function that
// encloses them in the unminified server build.
const serverLines = (await readFile(fileOf('server', 'index'), 'utf8')).split(
  '\n',
)
const enclosing = []
serverLines.forEach((line, index) => {
  const match = /^(?:export )?(?:async )?function\*? ?([\w$]+)/.exec(line)
  if (match) enclosing.push([index, match[1]])
})
function enclosingName(lineNumber) {
  let name = ''
  for (const [line, candidate] of enclosing) {
    if (line > lineNumber) break
    name = candidate
  }
  return name.replace(/\$\d+$/, '')
}
function categorize({ functionName, url, lineNumber }) {
  let name = functionName.replace(/\$\d+$/, '')
  if (url.includes('server-index') && !byServerName.has(name))
    name = enclosingName(lineNumber) || name
  if (name === '(garbage collector)') return 'gc'
  if (name === '(program)' || name === '(idle)' || name === '(root)')
    return 'program'
  if (url.includes('server-index')) {
    const category = byServerName.get(name)
    return category
      ? `server:${category}`
      : `server:other(${name || 'anonymous'}:${lineNumber + 1})`
  }
  if (url.includes('core-')) return 'core'
  if (url.includes('dom-')) return 'dom'
  if (url.includes('async-')) return 'async'
  if (url.endsWith('app.mjs') || url.endsWith('held.mjs')) return 'app'
  if (url.includes('solid-js')) return 'solid'
  if (url.startsWith('node:')) return 'program'
  if (!url) return `builtin:${name}`
  return `other:${name}`
}
const functionKey = ({ functionName, url, lineNumber }) =>
  `${functionName || '(anonymous)'} ${url.split('/').pop()}:${lineNumber + 1}`

function table(totals, unit, scale = 1) {
  const sum = [...totals.values()].reduce((a, b) => a + b, 0)
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([key, value]) => ({
      key,
      [unit]: Number((value * scale).toFixed(3)),
      share: Number(((value / sum) * 100).toFixed(1)),
    }))
}

const session = new Session()
session.connect()
let report

if (mode === 'cpu') {
  for (let index = 0; index < 20; index++) await render()
  await session.post('Profiler.enable')
  await session.post('Profiler.setSamplingInterval', { interval: 50 })
  await session.post('Profiler.start')
  let count = 0
  const started = Date.now()
  while (Date.now() - started < 4000) {
    await render()
    count++
  }
  const { profile } = await session.post('Profiler.stop')
  const self = new Map()
  const deltas = profile.timeDeltas
  const sampleTime = new Map()
  profile.samples.forEach((id, index) =>
    sampleTime.set(id, (sampleTime.get(id) ?? 0) + (deltas[index] ?? 0)),
  )
  const byCategory = new Map()
  for (const node of profile.nodes) {
    const time = sampleTime.get(node.id) ?? 0
    if (!time) continue
    const category = categorize(node.callFrame)
    if (category === 'program') continue
    byCategory.set(category, (byCategory.get(category) ?? 0) + time)
    const key = functionKey(node.callFrame)
    self.set(key, (self.get(key) ?? 0) + time)
  }
  const perRender = 1 / 1000 / count
  report = {
    mode,
    rows: rowCount,
    renders: count,
    categoriesMsPerRender: table(byCategory, 'ms', perRender),
    topFunctionsMsPerRender: table(self, 'ms', perRender).slice(0, 40),
  }
} else if (mode === 'alloc') {
  const {
    renderToString: solidRenderToString,
    ssr,
    escape,
    ssrAttribute,
  } = await import('solid-js/web')
  const { For: SolidFor } = await import('solid-js')
  // The hand-lowered Solid row, enough to compare allocation per row.
  const solid = () =>
    solidRenderToString(() =>
      ssr(
        ['<table><tbody>', '</tbody></table>'],
        SolidFor({
          get each() {
            return rows
          },
          children: (row) =>
            ssr(
              [
                '<tr',
                '><td>',
                '</td><td>',
                '</td><td>',
                '</td><td>',
                '</td></tr>',
              ],
              ssrAttribute('class', row.value > 500 ? 'high' : 'low', false),
              escape(row.id),
              escape(row.name),
              escape(row.team),
              escape(row.value),
            ),
        }),
      ),
    )
  const sample = async (run, renders) => {
    for (let index = 0; index < 5; index++) await run()
    globalThis.gc?.()
    await session.post('HeapProfiler.enable')
    await session.post('HeapProfiler.startSampling', {
      samplingInterval: 256,
      includeObjectsCollectedByMajorGC: true,
      includeObjectsCollectedByMinorGC: true,
    })
    for (let index = 0; index < renders; index++) await run()
    const { profile } = await session.post('HeapProfiler.stopSampling')
    const byCategory = new Map()
    const byFunction = new Map()
    const walk = (node) => {
      if (node.selfSize) {
        const category = categorize(node.callFrame)
        byCategory.set(
          category,
          (byCategory.get(category) ?? 0) + node.selfSize,
        )
        const key = functionKey(node.callFrame)
        byFunction.set(key, (byFunction.get(key) ?? 0) + node.selfSize)
      }
      node.children.forEach(walk)
    }
    walk(profile.head)
    const total = [...byCategory.values()].reduce((a, b) => a + b, 0)
    return {
      bytesPerRender: Math.round(total / renders),
      bytesPerRow: Number((total / renders / rowCount).toFixed(1)),
      categoriesBytesPerRender: table(byCategory, 'bytes', 1 / renders),
      topFunctionsBytesPerRender: table(byFunction, 'bytes', 1 / renders).slice(
        0,
        25,
      ),
    }
  }
  report = {
    mode,
    rows: rowCount,
    note: 'Sampled at 256 B, objects collected by GC included. The Solid figure is the table body only.',
    benos: await sample(render, 20),
    solidTableBody: await sample(solid, 200),
  }
} else if (mode === 'retained') {
  const snapshot = async () => {
    globalThis.gc?.()
    const chunks = []
    const onChunk = ({ params }) => chunks.push(params.chunk)
    session.on('HeapProfiler.addHeapSnapshotChunk', onChunk)
    await session.post('HeapProfiler.takeHeapSnapshot', {
      reportProgress: false,
    })
    session.off('HeapProfiler.addHeapSnapshotChunk', onChunk)
    const data = JSON.parse(chunks.join(''))
    const { node_fields: fields, node_types: types } = data.snapshot.meta
    const width = fields.length
    const typeIndex = fields.indexOf('type')
    const nameIndex = fields.indexOf('name')
    const sizeIndex = fields.indexOf('self_size')
    const typeNames = types[typeIndex]
    const counts = new Map()
    for (let index = 0; index < data.nodes.length; index += width) {
      const type = typeNames[data.nodes[index + typeIndex]]
      if (type === 'hidden' || type === 'synthetic') continue
      let name = data.strings[data.nodes[index + nameIndex]]
      if (
        type === 'string' ||
        type === 'concatenated string' ||
        type === 'sliced string'
      )
        name = '(string)'
      else if (type === 'number') name = '(number)'
      else if (type === 'code') name = '(code)'
      const key = `${type}:${name}`
      const entry = counts.get(key) ?? { count: 0, bytes: 0 }
      entry.count++
      entry.bytes += data.nodes[index + sizeIndex]
      counts.set(key, entry)
    }
    return counts
  }
  // The tree is mounted synchronously when renderToString starts; it stays
  // alive, unserialized, while the held resource waits for its gate. The
  // table mounts before the resource launches, so it takes the fast path.
  const held = async (count) => {
    let open
    const gate = new Promise((resolve) => (open = resolve))
    const data = makeRows(count)
    const pending = renderToString(() => jsx(Held, { rows: data, gate }))
    await new Promise((resolve) => setImmediate(resolve))
    const counts = await snapshot()
    open(1)
    const { html } = await pending
    if (
      !html.includes('<b><!--b-->1<!--/b--></b>') ||
      (html.match(/<tr/g) ?? []).length !== count + 1
    )
      throw new Error(
        'The held page did not render as expected: ' + html.slice(-300),
      )
    return counts
  }
  await held(10)
  const small = await held(rowCount / 5)
  const large = await held(rowCount)
  const rowsBetween = rowCount - rowCount / 5
  const perRow = []
  for (const [key, entry] of large) {
    const before = small.get(key) ?? { count: 0, bytes: 0 }
    const count = (entry.count - before.count) / rowsBetween
    const bytes = (entry.bytes - before.bytes) / rowsBetween
    if (Math.abs(count) >= 0.05)
      perRow.push({
        key,
        count: Number(count.toFixed(2)),
        bytes: Number(bytes.toFixed(1)),
      })
  }
  perRow.sort((a, b) => b.bytes - a.bytes)
  const total = perRow.reduce(
    (sum, entry) => ({
      count: sum.count + entry.count,
      bytes: sum.bytes + entry.bytes,
    }),
    { count: 0, bytes: 0 },
  )
  report = {
    mode,
    rows: [rowCount / 5, rowCount],
    note: 'Heap objects held per row by a request whose tree is mounted and not yet serialized.',
    perRowTotal: {
      count: Number(total.count.toFixed(1)),
      bytes: Math.round(total.bytes),
    },
    perRow,
  }
} else throw new Error(`Unknown mode ${mode}`)

session.disconnect()
if (process.argv.includes('--keep')) console.error(`kept ${directory}`)
else await rm(directory, { recursive: true, force: true })
const text = JSON.stringify(report, null, 2)
if (out) await writeFile(out, text + '\n')
console.log(text)

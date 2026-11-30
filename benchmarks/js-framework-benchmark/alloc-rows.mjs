// Retained memory per row for every row adapter, measured the same way for
// each framework: no runtime instrumentation, only V8 heap snapshots.
//
// For each framework and each scenario, on a fresh page: wait for
// __jfbReady, force GC, snapshot; click the scenario's button, wait for the
// rows and two animation frames, force GC, snapshot again. The difference
// between the two snapshots, divided by the row count, is what one row keeps
// alive (its DOM, the framework's bookkeeping, and the row data itself, which
// is the same for every framework).
//
//   node alloc-rows.mjs              # build every adapter, 3 rounds
//   JFB_ROUNDS=1 node alloc-rows.mjs --no-build
//
// Environment: JFB_FRAMEWORKS (comma list), JFB_ROUNDS (default 3),
// JFB_ALLOC_OUTPUT (default results/alloc-rows-latest.json).

/* global requestAnimationFrame */
import { createReadStream, existsSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, normalize, resolve } from 'node:path'
import { chromium } from '@playwright/test'
import {
  benchmarkRoot,
  buildFramework,
  commit,
  load,
  versions,
} from './frameworks.mjs'

const frameworks = process.env.JFB_FRAMEWORKS?.split(',') ?? [
  'benos',
  'solid2',
  'solid',
  'svelte',
  'vue',
  'react',
]
const rounds = Number(process.env.JFB_ROUNDS ?? 3)
const namedLimit = Number(process.env.JFB_ALLOC_NAMED ?? 20)
const outputPath =
  process.env.JFB_ALLOC_OUTPUT ?? 'results/alloc-rows-latest.json'
// Ports 4370-4375: one per adapter, clear of run.mjs and check-adapters.mjs.
const basePort = 4370
if (frameworks.length > 6)
  throw new Error(
    'alloc-rows.mjs serves at most six adapters (ports 4370-4375)',
  )

const scenarios = [
  { id: 'run1k', button: 'run', rows: 1000 },
  { id: 'runlots10k', button: 'runlots', rows: 10000 },
]
const categories = ['closure', 'object', 'array', 'otherJs', 'dom', 'native']
const jsCategories = ['closure', 'object', 'array', 'otherJs']

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
}

function serve(framework, port) {
  const root = resolve(benchmarkRoot, `dist/${framework}`)
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(request.url.split('?')[0]))
    const file = resolve(root, path === '/' ? 'index.html' : `.${path}`)
    if (
      !file.startsWith(root) ||
      !existsSync(file) ||
      !statSync(file).isFile()
    ) {
      response.writeHead(404)
      response.end()
      return
    }
    response.writeHead(200, {
      'content-type': types[extname(file)] ?? 'application/octet-stream',
    })
    createReadStream(file).pipe(response)
  })
  return new Promise((done, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => done(server))
  })
}

// Chromium merges a DOM node and its JS wrapper into one native snapshot
// node named after the markup ("<tr class=\"\">", "<td>", "Text"). Older
// snapshots name a separate wrapper object "HTMLTableRowElement"; count those
// as DOM too.
const domNode =
  /^(<.*|Text|Comment|CDATASection|Document|DocumentFragment|ShadowRoot|Attr|HTML\w*Element|SVG\w*Element)$/

// Snapshot node type -> reported category. JS arrays are 'object' nodes
// named "Array"; 'array' nodes are V8's internal backing stores. Both count
// as arrays, as in alloc-p1.mjs. 'object' also covers V8 contexts (closure
// scopes, "system / Context"), as in alloc-p1.mjs. Strings, numbers, code,
// hidden and shape nodes, and the V8 internals Chromium reports as native
// ("system / PropertyArray", "system / ExternalStringData"), are "other JS".
// 'synthetic' nodes are roots and not counted.
function categoryOf(type, name) {
  if (type === 'closure') return 'closure'
  if (type === 'array' || (type === 'object' && name === 'Array'))
    return 'array'
  if (type === 'object') return domNode.test(name) ? 'dom' : 'object'
  if (type === 'native') {
    if (name.startsWith('system / ')) return 'otherJs'
    return domNode.test(name) ? 'dom' : 'native'
  }
  if (type === 'synthetic') return undefined
  return 'otherJs'
}

async function heapSnapshot(client) {
  const chunks = []
  const onChunk = ({ chunk }) => chunks.push(chunk)
  client.on('HeapProfiler.addHeapSnapshotChunk', onChunk)
  try {
    await client.send('HeapProfiler.takeHeapSnapshot', {
      reportProgress: false,
      captureNumericValue: false,
    })
  } finally {
    client.off('HeapProfiler.addHeapSnapshotChunk', onChunk)
  }
  const snapshot = JSON.parse(chunks.join(''))
  chunks.length = 0
  const fields = snapshot.snapshot.meta.node_fields
  const width = fields.length
  const typeAt = fields.indexOf('type')
  const nameAt = fields.indexOf('name')
  const sizeAt = fields.indexOf('self_size')
  const nodeTypes = snapshot.snapshot.meta.node_types[typeAt]
  const totals = Object.fromEntries(
    categories.map((category) => [category, { count: 0, bytes: 0 }]),
  )
  const named = new Map()
  const { nodes, strings } = snapshot
  for (let index = 0; index < nodes.length; index += width) {
    const type = nodeTypes[nodes[index + typeAt]]
    const name = strings[nodes[index + nameAt]]
    const category = categoryOf(type, name)
    if (!category) continue
    const size = nodes[index + sizeAt]
    totals[category].count++
    totals[category].bytes += size
    // Keep names for objects, closures and native nodes only: string and
    // code nodes are named by their contents.
    const key =
      category === 'otherJs' ? `${type}\u0000(${type})` : `${type}\u0000${name}`
    const entry = named.get(key)
    if (entry) {
      entry.count++
      entry.bytes += size
    } else named.set(key, { count: 1, bytes: size })
  }
  return { totals, named }
}

async function nextFrames(page) {
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  )
}

async function collectGarbage(client) {
  // Twice: the first pass can leave objects that only a second finds dead
  // (weak callbacks, finalizers that drop the last reference).
  await client.send('HeapProfiler.collectGarbage')
  await client.send('HeapProfiler.collectGarbage')
}

async function measure(browser, port, scenario) {
  const page = await browser.newPage()
  try {
    const client = await page.context().newCDPSession(page)
    await client.send('HeapProfiler.enable')
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' })
    await page.waitForFunction(() => window.__jfbReady === true)
    // Exercise the same page helpers once before the first snapshot so their
    // own allocations are in both snapshots.
    await page.waitForFunction(
      () => document.querySelectorAll('tbody tr').length === 0,
    )
    await nextFrames(page)
    await collectGarbage(client)
    const before = await heapSnapshot(client)
    await page.evaluate(
      (id) => document.getElementById(id).click(),
      scenario.button,
    )
    await page.waitForFunction(
      (expected) => document.querySelectorAll('tbody tr').length === expected,
      scenario.rows,
    )
    await nextFrames(page)
    await collectGarbage(client)
    const after = await heapSnapshot(client)
    await client.detach()
    return { before, after }
  } finally {
    await page.close()
  }
}

function perRow({ before, after }, rows) {
  const result = {}
  for (const category of categories)
    result[category] = {
      count:
        (after.totals[category].count - before.totals[category].count) / rows,
      bytes:
        (after.totals[category].bytes - before.totals[category].bytes) / rows,
    }
  result.js = {
    count: jsCategories.reduce((sum, key) => sum + result[key].count, 0),
    bytes: jsCategories.reduce((sum, key) => sum + result[key].bytes, 0),
  }
  // Objects + arrays + closures: the "Retained JS objects" column of the
  // README's alloc-p1.mjs table counts these three.
  result.objectsArraysClosures = {
    count: result.closure.count + result.object.count + result.array.count,
    bytes: result.closure.bytes + result.object.bytes + result.array.bytes,
  }
  return result
}

function largestNamed({ before, after }, rows, limit = namedLimit) {
  const deltas = []
  for (const [key, value] of after.named) {
    const prior = before.named.get(key) ?? { count: 0, bytes: 0 }
    const count = value.count - prior.count
    if (count <= 0) continue
    const [type, name] = key.split('\u0000')
    deltas.push({
      type,
      name,
      countPerRow: count / rows,
      bytesPerRow: (value.bytes - prior.bytes) / rows,
    })
  }
  return deltas
    .sort((left, right) => right.countPerRow - left.countPerRow)
    .slice(0, limit)
}

function marginal(smallPerRow, smallRows, largePerRow, largeRows) {
  return Object.fromEntries(
    Object.keys(largePerRow).map((key) => [
      key,
      Object.fromEntries(
        ['count', 'bytes'].map((measure) => [
          measure,
          (largePerRow[key][measure] * largeRows -
            smallPerRow[key][measure] * smallRows) /
            (largeRows - smallRows),
        ]),
      ),
    ]),
  )
}

function median(values) {
  const sorted = [...values].sort((left, right) => left - right)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

function summarize(samples) {
  const keys = Object.keys(samples[0])
  return Object.fromEntries(
    keys.map((key) => [
      key,
      Object.fromEntries(
        ['count', 'bytes'].map((measure) => {
          const values = samples.map((sample) => sample[key][measure])
          return [
            measure,
            {
              median: median(values),
              min: Math.min(...values),
              max: Math.max(...values),
            },
          ]
        }),
      ),
    ]),
  )
}

const round1 = (value) => Math.round(value * 10) / 10
const format = (value) =>
  round1(value).toLocaleString('en-US', { minimumFractionDigits: 1 })

if (!process.argv.includes('--no-build'))
  for (const framework of frameworks) buildFramework(framework, { quiet: true })

const browser = await chromium.launch({ headless: true })
const report = {
  protocol:
    'Retained heap per row: fresh page, forced GC, V8 heap snapshot before and after creating rows (two animation frames, forced GC). Net self-size deltas by snapshot node type, divided by the row count. No runtime instrumentation.',
  browser: browser.version(),
  node: process.version,
  platform: `${process.platform} ${process.arch}`,
  commit: commit(),
  versions: versions(),
  loadAverage: { start: load() },
  rounds,
  categories: {
    closure: 'closures (V8 "closure" nodes)',
    object:
      'plain JS objects and V8 contexts ("object" nodes other than arrays and DOM)',
    array: 'JS arrays ("object" named Array) and V8 backing stores ("array")',
    otherJs:
      'other JS heap nodes: strings, numbers, code, hidden and shape nodes',
    js: 'all JS: closure + object + array + otherJs',
    objectsArraysClosures:
      'closure + object + array (comparable to the alloc-p1.mjs "Retained JS objects" column)',
    dom: 'DOM nodes with their JS wrappers (Chromium reports them as one native node: <tr>, <td>, Text, ...)',
    native:
      'other Blink objects: layout and style data, event listeners, DOMTokenList, ...',
  },
  scenarios: {},
}

const servers = []
try {
  const ports = {}
  for (const [index, framework] of frameworks.entries()) {
    ports[framework] = basePort + index
    servers.push(await serve(framework, ports[framework]))
  }
  const samples = {}
  const named = {}
  for (const scenario of scenarios) {
    samples[scenario.id] = Object.fromEntries(
      frameworks.map((framework) => [framework, []]),
    )
    named[scenario.id] = {}
  }
  for (let round = 0; round < rounds; round++) {
    // Rotate the order so no framework always runs first or last.
    const order = frameworks.map(
      (_, index) => frameworks[(index + round) % frameworks.length],
    )
    for (const scenario of scenarios)
      for (const framework of order) {
        process.stdout.write(
          `round ${round + 1}/${rounds} ${scenario.id} ${framework}\n`,
        )
        const snapshots = await measure(browser, ports[framework], scenario)
        samples[scenario.id][framework].push(perRow(snapshots, scenario.rows))
        if (round === 0)
          named[scenario.id][framework] = largestNamed(snapshots, scenario.rows)
      }
  }

  for (const scenario of scenarios) {
    report.scenarios[scenario.id] = {
      button: `#${scenario.button}`,
      rows: scenario.rows,
      frameworks: Object.fromEntries(
        frameworks.map((framework) => [
          framework,
          {
            perRow: summarize(samples[scenario.id][framework]),
            samples: samples[scenario.id][framework],
            largestNamedDeltasRound1: named[scenario.id][framework],
          },
        ]),
      ),
    }
  }

  // Per-page constants (code compiled on the first click, caches) are in
  // both scenarios; the difference between them is the cost of 9,000 rows.
  const [small, large] = scenarios
  report.marginalPerRow = {
    description: `(${large.id} delta - ${small.id} delta) / ${large.rows - small.rows}, paired by round`,
    frameworks: Object.fromEntries(
      frameworks.map((framework) => {
        const paired = samples[large.id][framework].map((sample, round) =>
          marginal(
            samples[small.id][framework][round],
            small.rows,
            sample,
            large.rows,
          ),
        )
        return [framework, { perRow: summarize(paired), samples: paired }]
      }),
    ),
  }
} finally {
  await browser.close()
  for (const server of servers) await new Promise((done) => server.close(done))
  report.loadAverage.end = load()
}

writeFileSync(
  resolve(benchmarkRoot, outputPath),
  `${JSON.stringify(report, null, 2)}\n`,
)

function printTable(title, results) {
  process.stdout.write(`\n${title}\n`)
  const header = [
    'Framework',
    'JS objs',
    'JS bytes',
    'Closures',
    'Objects',
    'Arrays',
    'Other JS',
    'DOM nodes',
    'DOM bytes',
    'Other native',
    'Other native bytes',
  ]
  process.stdout.write(`| ${header.join(' | ')} |\n`)
  process.stdout.write(
    `| ${header.map((cell, index) => (index ? '---:' : '---')).join(' | ')} |\n`,
  )
  for (const framework of frameworks) {
    const result = results[framework].perRow
    const cells = [
      framework,
      format(result.js.count.median),
      format(result.js.bytes.median),
      format(result.closure.count.median),
      format(result.object.count.median),
      format(result.array.count.median),
      format(result.otherJs.count.median),
      format(result.dom.count.median),
      format(result.dom.bytes.median),
      format(result.native.count.median),
      format(result.native.bytes.median),
    ]
    process.stdout.write(`| ${cells.join(' | ')} |\n`)
  }
}

for (const scenario of scenarios) {
  const { rows, frameworks: results } = report.scenarios[scenario.id]
  printTable(
    `Retained per row, ${scenario.id} (${rows.toLocaleString('en-US')} rows), median of ${rounds}`,
    results,
  )
}
printTable(
  `Marginal per row, ${report.marginalPerRow.description}, median of ${rounds}`,
  report.marginalPerRow.frameworks,
)
process.stdout.write(`\nSaved ${resolve(benchmarkRoot, outputPath)}\n`)

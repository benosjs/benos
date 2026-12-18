// The development-build cost of the devtools hook on rows and the sortable
// table (docs/architecture/devtools.md, section 1.7). Each variant is the
// benchmark app built against development bundles, with the compiler's
// development output at `optimization: 'none'` (what the Vite dev server
// runs). Variants are interleaved in every round:
//
//   base       the base commit's packages and compiler (BENOS_BASE_DIR)
//   detached   this checkout, no hook on the page
//   installed       the real hook injected before the app (extension present,
//                   panel closed); bindings are recorded from the first connection
//   installed-load  the same, recording bindings from page load
//   connected       the hook and a connected agent (panel open, no panel requests)
//   recording       connected, with the recorder running (DT-8d)
//   recording-stacks  the same, capturing a stack for every write
//   base-connected, base-recording  the base commit's agent and packages at
//                   those levels (the recorder before and after a change)
//
// JFB_VARIANTS (comma-separated names, `base` always included) and JFB_CASES
// (comma-separated case ids) run a subset.
//
//   BENOS_BASE_DIR=<built base checkout> node benchmarks/js-framework-benchmark/devtools-cost.mjs
import {
  createReadStream,
  existsSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'
import { build as esbuild } from 'esbuild'
import { build } from 'vite'

const benchmarkRoot = fileURLToPath(new URL('.', import.meta.url))
const repoRoot = resolve(benchmarkRoot, '../..')
const base = process.env.BENOS_BASE_DIR
if (!base) throw new Error('Set BENOS_BASE_DIR to a built checkout of the base')
const rounds = Number(process.env.JFB_ROUNDS ?? 7)
const warmups = Number(process.env.JFB_WARMUPS ?? 2)
const port = Number(process.env.JFB_PORT ?? 4330)
const outputPath =
  process.env.JFB_OUTPUT ??
  `results/devtools-cost-${new Date().toISOString().slice(0, 10)}.json`

const allVariants = [
  { name: 'base', checkout: base, level: 'none' },
  { name: 'detached', checkout: repoRoot, level: 'none' },
  { name: 'installed', checkout: repoRoot, level: 'installed' },
  { name: 'installed-load', checkout: repoRoot, level: 'installed-load' },
  { name: 'connected', checkout: repoRoot, level: 'connected' },
  { name: 'recording', checkout: repoRoot, level: 'recording' },
  { name: 'recording-stacks', checkout: repoRoot, level: 'recording-stacks' },
  { name: 'base-connected', checkout: base, level: 'connected' },
  { name: 'base-recording', checkout: base, level: 'recording' },
]
const selected = process.env.JFB_VARIANTS?.split(',')
const variants = selected
  ? allVariants.filter(
      (variant) => variant.name === 'base' || selected.includes(variant.name),
    )
  : allVariants.slice(0, 5)
const selectedCases = process.env.JFB_CASES?.split(',')
const operations = [
  { id: '01_run1k', action: 'run', expected: 1000 },
  { id: '02_replace1k', setup: 'run', action: 'run', expected: 1000 },
  { id: '03_update1k', setup: 'run', action: 'update', expected: 1000 },
  { id: '07_create10k', action: 'runlots', expected: 10000 },
  { id: '09_clear1k', setup: 'run', action: 'clear', expected: 0 },
]
const tables = [
  { columns: 3, rows: 10_000 },
  { columns: 5, rows: 5_000 },
]

async function hookScript(level, checkout) {
  if (level === 'none') return null
  const result = await esbuild({
    stdin: {
      contents: `import { Agent, installHook } from './packages/devtools/src/index.ts'
const hook = installHook(${level === 'installed-load' ? "{ bindings: 'load' }" : ''})
${level === 'connected' || level.startsWith('recording') ? 'const agent = new Agent({ hook, send() {} }); agent.connect()' : ''}
${level.startsWith('recording') ? `agent.startRecording({ stacks: ${level === 'recording-stacks'} })` : ''}`,
      resolveDir: checkout,
      loader: 'ts',
    },
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    write: false,
  })
  return result.outputFiles[0].text
}

async function buildVariant(variant, app) {
  const dist = (name, entry) =>
    join(
      variant.checkout,
      'packages',
      name,
      'dist',
      'js',
      `${entry}.development.js`,
    )
  const { default: benos } = await import(
    pathToFileURL(
      join(variant.checkout, 'packages/vite/dist/js/index.production.js'),
    ).href
  )
  const plugin = benos({ optimization: 'none' })
  const script = await hookScript(variant.level, variant.checkout)
  const outDir = join(benchmarkRoot, 'dist', `devtools-${variant.name}-${app}`)
  await build({
    configFile: false,
    root: benchmarkRoot,
    logLevel: 'error',
    plugins: [
      {
        name: 'select-entry',
        transformIndexHtml: {
          order: 'pre',
          handler: (html) =>
            html.replace(
              '/src/main-benos.js',
              app === 'rows' ? '/src/main-benos.tsx' : '/src/table-benos.tsx',
            ),
        },
      },
      {
        // The development output the Vite dev server gives (command 'serve').
        ...plugin,
        configResolved(config) {
          plugin.configResolved?.call(
            this,
            Object.create(config, { command: { value: 'serve' } }),
          )
        },
      },
      ...(script
        ? [
            {
              name: 'devtools-hook',
              transformIndexHtml: () => [
                { tag: 'script', children: script, injectTo: 'head-prepend' },
              ],
            },
          ]
        : []),
    ],
    resolve: {
      alias: [
        {
          find: '@benosjs/core/internal',
          replacement: dist('core', 'internal'),
        },
        { find: '@benosjs/core', replacement: dist('core', 'index') },
        { find: '@benosjs/dom/internal', replacement: dist('dom', 'internal') },
        { find: '@benosjs/dom', replacement: dist('dom', 'index') },
      ],
    },
    build: { outDir, emptyOutDir: true, target: 'es2022', minify: false },
  })
  return outDir
}

function startServer(root, serverPort) {
  const server = createServer((request, response) => {
    const path = decodeURIComponent((request.url ?? '/').split('?')[0])
    const relative = normalize(path).replace(/^([.][.][/\\])+/, '')
    const candidate = resolve(
      root,
      relative === '/' ? 'index.html' : `.${relative}`,
    )
    if (
      !candidate.startsWith(root) ||
      !existsSync(candidate) ||
      !statSync(candidate).isFile()
    ) {
      response.writeHead(404)
      response.end('Not found')
      return
    }
    const type =
      { '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript' }[
        extname(candidate)
      ] ?? 'application/octet-stream'
    response.writeHead(200, { 'content-type': type })
    createReadStream(candidate).pipe(response)
  })
  return new Promise((resolveServer, reject) => {
    server.once('error', reject)
    server.listen(serverPort, '127.0.0.1', () => resolveServer(server))
  })
}

function durationThroughPaint(traceBuffer) {
  const events = JSON.parse(traceBuffer.toString()).traceEvents
  const click = events.find(
    (event) =>
      event.name === 'EventDispatch' && event.args?.data?.type === 'click',
  )
  if (!click) throw new Error('Chrome trace did not contain the click')
  const after = events.filter(
    (event) => event.pid === click.pid && event.ts >= click.ts + click.dur,
  )
  const end =
    after.find(
      (event) => ['Paint', 'PrePaint'].includes(event.name) && event.ph === 'X',
    ) ??
    after.find((event) => event.name === 'Commit' && event.ph === 'X') ??
    after.find((event) => event.name === 'Layout' && event.ph === 'X')
  if (!end)
    throw new Error('Chrome trace did not contain a paint, commit, or layout')
  return (end.ts + (end.dur ?? 0) - click.ts) / 1000
}

async function measureOperation(
  browser,
  serverPort,
  operation,
  round,
  measured,
) {
  const page = await browser.newPage()
  try {
    await page.goto(`http://127.0.0.1:${serverPort}/`, { waitUntil: 'load' })
    await page.waitForFunction(() => window.__jfbReady === true)
    if (operation.setup) {
      await page.evaluate(
        (id) => document.getElementById(id)?.click(),
        operation.setup,
      )
      await page.waitForFunction(
        () => document.querySelectorAll('tbody tr').length === 1000,
      )
    }
    const tracePath = join(
      tmpdir(),
      `benos-devtools-cost-${process.pid}-${round}.json`,
    )
    if (measured)
      await browser.startTracing(page, {
        path: tracePath,
        screenshots: false,
        categories: [
          'devtools.timeline',
          'disabled-by-default-devtools.timeline',
        ],
      })
    await page.evaluate(
      (id) => document.getElementById(id)?.click(),
      operation.action,
    )
    await page.waitForFunction(
      (expected) => document.querySelectorAll('tbody tr').length === expected,
      operation.expected,
    )
    await page.evaluate(() => void document.body.offsetHeight)
    if (!measured) return undefined
    await page.waitForTimeout(40)
    const trace = await browser.stopTracing()
    if (existsSync(tracePath)) unlinkSync(tracePath)
    return durationThroughPaint(trace)
  } finally {
    await page.close()
  }
}

async function measureTable(browser, serverPort, table) {
  const page = await browser.newPage()
  try {
    await page.goto(
      `http://127.0.0.1:${serverPort}/?rows=${table.rows}&columns=${table.columns}`,
    )
    const initial = await page.evaluate(
      async () => await window.__benosTableBench.initial,
    )
    const rows = await page.locator('tbody tr').count()
    if (rows !== table.rows)
      throw new Error(`Rendered ${rows}/${table.rows} rows`)
    return initial
  } finally {
    await page.close()
  }
}

const median = (values) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const summarize = (values) => ({
  medianMs: median(values),
  minMs: Math.min(...values),
  maxMs: Math.max(...values),
  samplesMs: values,
})

const servers = []
const browser = await chromium.launch({ headless: true })
const report = {
  measurement:
    'Development builds, compiler development output at optimization none; rows: Chrome trace click-to-paint; table: in-page initial mount time',
  browser: browser.version(),
  node: process.version,
  platform: `${process.platform} ${process.arch}`,
  base,
  rounds,
  warmups,
  results: {},
}
try {
  const ports = {}
  for (const [index, variant] of variants.entries()) {
    for (const [offset, app] of ['rows', 'table'].entries()) {
      const outDir = await buildVariant(variant, app)
      const serverPort = port + index * 2 + offset
      // Up to seven variants × two apps use ports port … port + 13.
      servers.push(await startServer(outDir, serverPort))
      ports[`${variant.name}-${app}`] = serverPort
    }
    process.stdout.write(`built ${variant.name}\n`)
  }
  const cases = [
    ...operations.map((operation) => ({ id: operation.id, operation })),
    ...tables.map((table) => ({
      id: `table_${table.columns}x${table.rows}`,
      table,
    })),
  ].filter((entry) => !selectedCases || selectedCases.includes(entry.id))
  for (const entry of cases) {
    const samples = Object.fromEntries(
      variants.map((variant) => [variant.name, []]),
    )
    for (let round = 0; round < warmups + rounds; round++) {
      const order = variants.map(
        (_, index) => variants[(index + round) % variants.length],
      )
      for (const variant of order) {
        const measured = round >= warmups
        const value = entry.operation
          ? await measureOperation(
              browser,
              ports[`${variant.name}-rows`],
              entry.operation,
              round,
              measured,
            )
          : await measureTable(
              browser,
              ports[`${variant.name}-table`],
              entry.table,
            )
        if (measured) samples[variant.name].push(value)
      }
    }
    report.results[entry.id] = Object.fromEntries(
      variants.map((variant) => [
        variant.name,
        summarize(samples[variant.name]),
      ]),
    )
    const baseline = report.results[entry.id].base.medianMs
    process.stdout.write(
      `| ${entry.id} | ${variants
        .map((variant) => {
          const result = report.results[entry.id][variant.name]
          const ratio =
            variant.name === 'base'
              ? ''
              : ` ${(result.medianMs / baseline).toFixed(3)}×`
          return `${result.medianMs.toFixed(1)} [${result.minMs.toFixed(1)}–${result.maxMs.toFixed(1)}]${ratio}`
        })
        .join(' | ')} |\n`,
    )
  }
} finally {
  await browser.close()
  for (const server of servers) await new Promise((done) => server.close(done))
}
writeFileSync(
  resolve(benchmarkRoot, outputPath),
  `${JSON.stringify(report, null, 2)}\n`,
)

/* global console, fetch, process, setTimeout, window */
// Benos data-grid against TanStack Table + TanStack Virtual: same rows, same
// columns, same row height and viewport, same browser, interleaved rounds.

import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { cpus, loadavg } from 'node:os'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

const directory = resolve(import.meta.dirname)
const implementations = ['benos', 'tanstack']
const warmups = Number(process.env.DG_WARMUPS ?? 2)
const rounds = Number(process.env.DG_ROUNDS ?? 15)
const port = Number(process.env.DG_PORT ?? 4192)
const rowHeight = 36
const load = () => loadavg().map((value) => Number(value.toFixed(2)))
const loadAtStart = load()

const build = spawnSync(
  'pnpm',
  ['exec', 'vite', 'build', '--config', 'vite.config.mjs'],
  { cwd: directory, encoding: 'utf8' },
)
if (build.status !== 0) {
  process.stderr.write(build.stdout + build.stderr)
  throw new Error('Building the data-grid benchmark failed')
}

const server = spawn(
  'pnpm',
  [
    'exec',
    'vite',
    'preview',
    '--config',
    'vite.config.mjs',
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
    '--strictPort',
  ],
  { cwd: directory, stdio: 'ignore' },
)

async function waitForServer() {
  for (let attempt = 0; attempt < 600; attempt++) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/benos.html`)
      if (response.ok) return
    } catch {
      // Still starting.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 100))
  }
  throw new Error(`Benchmark server on ${port} did not start.`)
}

// 100 small steps of 5 rows, then 50 jumps across the 100k rows.
const smallSteps = Array.from(
  { length: 100 },
  (_, index) => (index + 1) * 5 * rowHeight,
)
const jumps = Array.from(
  { length: 50 },
  (_, index) => (((index + 1) * 7919) % 99_000) * rowHeight,
)

const metrics = [
  'mount 10k (work)',
  'mount 10k (to paint)',
  'mount 100k (work)',
  'mount 100k (to paint)',
  'scroll 100 steps (work)',
  'scroll 50 jumps (work)',
  'sort 100k number (work)',
  'sort 100k number (to paint)',
  'sort 100k text (work)',
  'sort 100k text (to paint)',
]
const samples = Object.fromEntries(
  implementations.map((name) => [
    name,
    Object.fromEntries(metrics.map((metric) => [metric, []])),
  ]),
)
const checks = Object.fromEntries(implementations.map((name) => [name, {}]))

const browser = await chromium.launch(
  process.env.DG_CHANNEL ? { channel: process.env.DG_CHANNEL } : {},
)
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
})
const page = await context.newPage()

async function open(name) {
  await page.goto(`http://127.0.0.1:${port}/${name}.html`)
  await page.waitForFunction(() => Boolean(window.__gridBench))
}

function expectWindow(name, label, snapshot, count) {
  if (snapshot.rowCount !== count + 1)
    throw new Error(`${name} ${label}: aria-rowcount ${snapshot.rowCount}`)
  if (snapshot.domRows < 15 || snapshot.domRows > 40)
    throw new Error(`${name} ${label}: ${snapshot.domRows} rows in the DOM`)
  if (Math.abs(snapshot.scrollHeight - (count + 1) * rowHeight) > 2)
    throw new Error(`${name} ${label}: scrollHeight ${snapshot.scrollHeight}`)
}

try {
  await waitForServer()
  for (let round = -warmups; round < rounds; round++) {
    const order =
      round % 2 === 0 ? implementations : [...implementations].reverse()
    const record = (name, metric, value) => {
      if (round >= 0) samples[name][metric].push(value)
    }
    for (const name of order) {
      await open(name)
      const small = await page.evaluate(() => window.__gridBench.mount(10_000))
      expectWindow(name, 'mount 10k', small, 10_000)
      record(name, 'mount 10k (work)', small.work)
      record(name, 'mount 10k (to paint)', small.painted)

      await open(name)
      const large = await page.evaluate(() => window.__gridBench.mount(100_000))
      expectWindow(name, 'mount 100k', large, 100_000)
      record(name, 'mount 100k (work)', large.work)
      record(name, 'mount 100k (to paint)', large.painted)
      checks[name].mountFirst = large.firstVisible

      const stepped = await page.evaluate(
        (positions) => window.__gridBench.scroll(positions),
        smallSteps,
      )
      expectWindow(name, 'scroll', stepped, 100_000)
      record(name, 'scroll 100 steps (work)', stepped.work)
      checks[name].afterSteps = stepped.firstVisible
      const jumped = await page.evaluate(
        (positions) => window.__gridBench.scroll(positions),
        jumps,
      )
      expectWindow(name, 'jumps', jumped, 100_000)
      record(name, 'scroll 50 jumps (work)', jumped.work)
      checks[name].afterJumps = jumped.firstVisible

      await open(name)
      await page.evaluate(() => window.__gridBench.mount(100_000))
      const byNumber = await page.evaluate(() =>
        window.__gridBench.sort('Score'),
      )
      if (byNumber.sort !== 'ascending')
        throw new Error(`${name} sorted Score ${byNumber.sort}`)
      record(name, 'sort 100k number (work)', byNumber.work)
      record(name, 'sort 100k number (to paint)', byNumber.painted)
      checks[name].sortNumber = byNumber.ids.slice(0, 10)
      const byText = await page.evaluate(() => window.__gridBench.sort('Name'))
      if (byText.sort !== 'ascending')
        throw new Error(`${name} sorted Name ${byText.sort}`)
      record(name, 'sort 100k text (work)', byText.work)
      record(name, 'sort 100k text (to paint)', byText.painted)
      checks[name].sortText = byText.ids.slice(0, 10)

      process.stdout.write(
        `round ${round + warmups + 1}/${rounds + warmups} ${name}: ` +
          `mount 10k ${small.work.toFixed(2)} ms, 100k ${large.work.toFixed(2)} ms, ` +
          `steps ${stepped.work.toFixed(2)} ms, jumps ${jumped.work.toFixed(2)} ms, ` +
          `sort number ${byNumber.work.toFixed(2)} ms, text ${byText.work.toFixed(2)} ms\n`,
      )
    }
  }
} finally {
  await browser.close()
  if (server.exitCode === null && !server.signalCode) {
    server.kill('SIGTERM')
    await once(server, 'exit').catch(() => {})
  }
}

// Both grids must show the same rows after the same operations.
const same = (key) =>
  JSON.stringify(checks.benos[key]) === JSON.stringify(checks.tanstack[key])
const agreement = Object.fromEntries(
  ['mountFirst', 'afterSteps', 'afterJumps', 'sortNumber', 'sortText'].map(
    (key) => [key, same(key)],
  ),
)
for (const key of ['mountFirst', 'afterSteps', 'afterJumps', 'sortNumber'])
  if (!agreement[key])
    throw new Error(
      `Grids disagree on ${key}: ${JSON.stringify(checks.benos[key])} vs ${JSON.stringify(checks.tanstack[key])}`,
    )

function quantile(sorted, q) {
  const position = (sorted.length - 1) * q
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  return (
    (sorted[lower] ?? 0) +
    ((sorted[upper] ?? 0) - (sorted[lower] ?? 0)) * (position - lower)
  )
}

function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const round2 = (value) => Number(value.toFixed(2))
  return {
    medianMs: round2(quantile(sorted, 0.5)),
    p25Ms: round2(quantile(sorted, 0.25)),
    p75Ms: round2(quantile(sorted, 0.75)),
    minMs: round2(sorted[0] ?? 0),
    maxMs: round2(sorted.at(-1) ?? 0),
    samplesMs: values.map(round2),
  }
}

const summary = Object.fromEntries(
  implementations.map((name) => [
    name,
    Object.fromEntries(
      metrics.map((metric) => [metric, summarize(samples[name][metric])]),
    ),
  ]),
)

async function installed(name) {
  try {
    return JSON.parse(
      await readFile(
        resolve(directory, 'node_modules', name, 'package.json'),
        'utf8',
      ),
    ).version
  } catch {
    return undefined
  }
}

function commit() {
  try {
    const head = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: directory,
      encoding: 'utf8',
    }).trim()
    const dirty = execFileSync('git', ['status', '--porcelain'], {
      cwd: directory,
      encoding: 'utf8',
    }).trim()
    return dirty ? `${head} (uncommitted changes)` : head
  } catch {
    return undefined
  }
}

const loadAtEnd = load()
const loaded = Math.max(loadAtStart[0], loadAtEnd[0]) > 3
const output = {
  protocol: {
    browser: `Chromium ${browser.version()} (headless)`,
    warmups,
    rounds,
    interleaving: 'implementation order reverses every round',
    rows: '10,000 and 100,000 generated rows (seeded), 5 data columns plus a checkbox column',
    rowHeight,
    viewport: '960 × 600 px grid, overscan 4',
    work: 'synchronous time of the operation plus a forced style and layout pass',
    toPaint:
      'time until two requestAnimationFrame callbacks after the operation',
    scroll:
      'each step sets scrollTop, dispatches a scroll event and forces layout; one frame between steps (not timed)',
    sort: 'click the header button of an unsorted column (ascending), 100k rows',
    node: process.version,
    cpu: cpus()[0]?.model,
    commit: commit(),
    versions: {
      benos: JSON.parse(
        await readFile(
          resolve(directory, '../../packages/core/package.json'),
          'utf8',
        ),
      ).version,
      '@tanstack/table-core': await installed('@tanstack/table-core'),
      '@tanstack/virtual-core': await installed('@tanstack/virtual-core'),
      vite: await installed('vite'),
    },
    loadAverage: { start: loadAtStart, end: loadAtEnd },
    loadedMachine: loaded,
    agreement,
  },
  summary,
}

const resultsDirectory = resolve(directory, 'results')
await mkdir(resultsDirectory, { recursive: true })
await writeFile(
  resolve(resultsDirectory, process.env.DG_OUTPUT ?? 'data-grid.json'),
  `${JSON.stringify(output, null, 2)}\n`,
)

const lines = [
  `| Workload | Benos median (p25–p75) | TanStack median (p25–p75) | Benos / TanStack |`,
  `| --- | --- | --- | --- |`,
  ...metrics.map((metric) => {
    const benos = summary.benos[metric]
    const tanstack = summary.tanstack[metric]
    const cell = (value) =>
      `${value.medianMs.toFixed(2)} ms (${value.p25Ms.toFixed(2)}–${value.p75Ms.toFixed(2)})`
    return `| ${metric} | ${cell(benos)} | ${cell(tanstack)} | ${(benos.medianMs / tanstack.medianMs).toFixed(2)}× |`
  }),
]
const heading = loaded
  ? `Loaded machine (1-min load average ${loadAtStart[0]} → ${loadAtEnd[0]}).`
  : `1-min load average ${loadAtStart[0]} → ${loadAtEnd[0]}.`
await writeFile(
  resolve(
    resultsDirectory,
    (process.env.DG_OUTPUT ?? 'data-grid.json').replace(/\.json$/, '.md'),
  ),
  `${heading}\n\n${lines.join('\n')}\n`,
)
console.log(heading)
console.log(lines.join('\n'))
console.log('agreement', JSON.stringify(agreement))

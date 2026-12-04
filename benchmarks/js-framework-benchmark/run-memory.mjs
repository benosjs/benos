// Memory cases of js-framework-benchmark (webdriver-ts memory benchmarks
// 21, 22, 23, 25 and 26) for the six row adapters.
//
// Each sample opens a fresh page (its own browser context), runs the
// benchmark's steps, waits for two animation frames, forces a full garbage
// collection through the DevTools protocol (HeapProfiler.collectGarbage),
// waits 40 ms as the official driver does, and reads the main-thread JS heap
// (Performance.getMetrics, JSHeapUsedSize). It also records
// performance.measureUserAgentSpecificMemory(), the metric the current
// official driver reports, which includes DOM memory as well as the JS heap.
//
//   node run-memory.mjs              build every adapter, then measure
//   node run-memory.mjs --no-build   measure the existing dist/ builds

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
const rounds = Number(process.env.JFB_ROUNDS ?? 5)
const warmups = Number(process.env.JFB_WARMUPS ?? 1)
const firstPort = 4360
const lastPort = 4365
const outputPath = process.env.JFB_MEMORY_OUTPUT ?? 'results/memory-latest.json'
const requestedBenchmarks = process.env.JFB_BENCHMARKS?.split(',')
const gcSettleMs = 40
const bytesPerMB = 1024 * 1024

if (frameworks.length > lastPort - firstPort + 1)
  throw new Error(
    `At most ${lastPort - firstPort + 1} adapters fit ports ${firstPort}-${lastPort}`,
  )

const rowCount = (page) =>
  page.evaluate(() => document.querySelectorAll('tbody tr').length)

async function waitForRows(page, expected) {
  await page.waitForFunction(
    (count) => document.querySelectorAll('tbody tr').length === count,
    expected,
  )
}

// The text of row `row` (1-based), cell `cell` (1-based), or null.
function cellText(page, row, cell) {
  return page.evaluate(
    ({ row, cell }) =>
      document
        .querySelector(`tbody>tr:nth-of-type(${row})>td:nth-of-type(${cell})`)
        ?.textContent.trim() ?? null,
    { row, cell },
  )
}

async function expectRows(page, expected, caseId) {
  const rows = await rowCount(page)
  if (rows !== expected)
    throw new Error(`${caseId}: expected ${expected} rows, got ${rows}`)
}

// Steps and checks follow webdriver-ts/src/benchmarksPuppeteer.ts upstream.
// Every case starts on a freshly loaded page whose #run button exists.
const benchmarks = [
  {
    id: '21_ready-memory',
    label: 'ready memory',
    description: 'Memory usage after page load.',
    async run(page) {
      await expectRows(page, 0, this.id)
    },
  },
  {
    id: '22_run-memory',
    label: 'run memory',
    description: 'Memory usage after adding 1,000 rows.',
    async run(page) {
      await page.click('#run')
      await waitForRows(page, 1000)
      if ((await cellText(page, 1, 2)) === null)
        throw new Error(`${this.id}: row 1 has no label`)
    },
  },
  {
    id: '23_update5-memory',
    label: 'update every 10th row for 1k rows (5 cycles)',
    description: 'Memory usage after clicking update every 10th row 5 times',
    async run(page) {
      await page.click('#run')
      await waitForRows(page, 1000)
      for (let cycle = 1; cycle <= 5; cycle++) {
        await page.click('#update')
        // Row 1 is updated every cycle: its label gains one " !!!" each time.
        await page.waitForFunction((suffixes) => {
          const label =
            document
              .querySelector('tbody>tr:nth-of-type(1)>td:nth-of-type(2)')
              ?.textContent.trim() ?? ''
          return (
            label.endsWith(' !!!'.repeat(suffixes)) &&
            !label.endsWith(' !!!'.repeat(suffixes + 1))
          )
        }, cycle)
      }
      await expectRows(page, 1000, this.id)
      const untouched = await cellText(page, 2, 2)
      if (untouched?.includes('!!!'))
        throw new Error(`${this.id}: row 2 was updated`)
    },
  },
  {
    id: '25_run-clear-memory',
    label: 'creating/clearing 1k rows (5 cycles)',
    description: 'Memory usage after creating and clearing 1000 rows 5 times',
    async run(page) {
      for (let cycle = 0; cycle < 5; cycle++) {
        await page.click('#run')
        await waitForRows(page, 1000)
        // Ids keep counting across runs, so row 1000 of cycle n has id 1000n.
        const lastId = await cellText(page, 1000, 1)
        if (lastId !== String(1000 * (cycle + 1)))
          throw new Error(
            `${this.id}: row 1000 has id ${lastId} in cycle ${cycle + 1}`,
          )
        await page.click('#clear')
        await waitForRows(page, 0)
      }
    },
  },
  {
    id: '26_run-10k-memory',
    label: 'run memory 10k',
    description: 'Memory usage after adding 10,000 rows.',
    async run(page) {
      await page.click('#runlots')
      await waitForRows(page, 10000)
      if ((await cellText(page, 10000, 2)) === null)
        throw new Error(`${this.id}: row 10000 has no label`)
    },
  },
]
const selectedBenchmarks = requestedBenchmarks
  ? benchmarks.filter((benchmark) => requestedBenchmarks.includes(benchmark.id))
  : benchmarks

function median(values) {
  const sorted = [...values].sort((left, right) => left - right)
  return sorted[Math.floor(sorted.length / 2)]
}

function summary(values) {
  if (values.some((value) => value === null))
    return { medianMB: null, minMB: null, maxMB: null, samplesMB: values }
  return {
    medianMB: median(values),
    minMB: Math.min(...values),
    maxMB: Math.max(...values),
    samplesMB: values,
  }
}

const types = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
}

// Static server for dist/<framework>. The cross-origin isolation headers make
// performance.measureUserAgentSpecificMemory() available; every asset is
// same-origin, so they do not change what the page loads.
function startServer(framework, port) {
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
      response.end('Not found')
      return
    }
    response.writeHead(200, {
      'content-type': types[extname(file)] ?? 'application/octet-stream',
      'cross-origin-opener-policy': 'same-origin',
      'cross-origin-embedder-policy': 'require-corp',
    })
    createReadStream(file).pipe(response)
  })
  return new Promise((done, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => done(server))
  })
}

async function sample(browser, port, benchmark) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  try {
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' })
    await page.waitForFunction(() => window.__jfbReady === true)
    await page.waitForSelector('#run')
    await benchmark.run(page)
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        ),
    )
    const client = await page.context().newCDPSession(page)
    await client.send('Performance.enable')
    await client.send('HeapProfiler.collectGarbage')
    await page.waitForTimeout(gcSettleMs)
    const { metrics } = await client.send('Performance.getMetrics')
    const heap = metrics.find((metric) => metric.name === 'JSHeapUsedSize')
    if (!heap) throw new Error('Performance.getMetrics has no JSHeapUsedSize')
    // Same reading as the current official driver; null when the page is not
    // cross-origin isolated or the API is unavailable.
    const userAgentBytes = await page.evaluate(async () => {
      try {
        return (await performance.measureUserAgentSpecificMemory()).bytes
      } catch {
        return null
      }
    })
    await client.detach()
    return {
      jsHeapMB: heap.value / bytesPerMB,
      userAgentMB: userAgentBytes === null ? null : userAgentBytes / bytesPerMB,
    }
  } finally {
    await page.close()
  }
}

async function runBenchmarkInterleaved(browser, servers, benchmark) {
  const heap = Object.fromEntries(frameworks.map((name) => [name, []]))
  const userAgent = Object.fromEntries(frameworks.map((name) => [name, []]))
  for (let round = 0; round < warmups + rounds; round++) {
    // Rotate the order so no adapter always runs first or last in a round.
    const order = frameworks.map(
      (_, index) => frameworks[(index + round) % frameworks.length],
    )
    for (const framework of order) {
      const result = await sample(browser, servers[framework].port, benchmark)
      if (round < warmups) continue
      heap[framework].push(result.jsHeapMB)
      userAgent[framework].push(result.userAgentMB)
    }
  }
  return Object.fromEntries(
    frameworks.map((framework) => [
      framework,
      {
        label: benchmark.label,
        ...summary(heap[framework]),
        userAgentSpecificMemory: summary(userAgent[framework]),
      },
    ]),
  )
}

// Full Chromium in new headless mode, as the official driver runs Chrome with
// --headless=new. Playwright's default headless shell lacks
// measureUserAgentSpecificMemory(). ForceEagerMeasureMemory makes measureUserAgentSpecificMemory() resolve
// right away instead of at the next scheduled garbage collection.
const browser = await chromium.launch({
  headless: true,
  channel: 'chromium',
  args: [
    '--js-flags=--expose-gc',
    '--enable-blink-features=ForceEagerMeasureMemory',
  ],
})
const report = {
  protocol:
    'js-framework-benchmark memory cases 21, 22, 23, 25, 26 (webdriver-ts)',
  browser: await browser.version(),
  node: process.version,
  platform: `${process.platform} ${process.arch}`,
  commit: commit(),
  versions: versions(),
  loadAverage: { start: load() },
  measurement:
    'Main-thread JS heap used (CDP Performance.getMetrics JSHeapUsedSize) after the steps, two animation frames, CDP HeapProfiler.collectGarbage and a 40 ms wait; MB = bytes / 1024 / 1024. userAgentSpecificMemory is performance.measureUserAgentSpecificMemory().bytes read right after, on a cross-origin isolated page.',
  rounds,
  warmups,
  benchmarks: selectedBenchmarks.map(({ id, label, description }) => ({
    id,
    label,
    description,
  })),
  frameworks: {},
}

try {
  if (!process.argv.includes('--no-build'))
    for (const framework of frameworks) buildFramework(framework)
  const servers = {}
  for (const [index, framework] of frameworks.entries())
    servers[framework] = {
      port: firstPort + index,
      server: await startServer(framework, firstPort + index),
    }
  for (const framework of frameworks) report.frameworks[framework] = {}
  try {
    for (const benchmark of selectedBenchmarks) {
      process.stdout.write(`interleaved ${benchmark.id} ${benchmark.label}\n`)
      const results = await runBenchmarkInterleaved(browser, servers, benchmark)
      for (const framework of frameworks)
        report.frameworks[framework][benchmark.id] = results[framework]
    }
  } finally {
    for (const framework of frameworks)
      await new Promise((done) => servers[framework].server.close(done))
  }
} finally {
  await browser.close()
  report.loadAverage.end = load()
}

writeFileSync(
  resolve(benchmarkRoot, outputPath),
  `${JSON.stringify(report, null, 2)}\n`,
)
for (const benchmark of selectedBenchmarks) {
  process.stdout.write(`${benchmark.id}\n`)
  for (const framework of frameworks) {
    const result = report.frameworks[framework][benchmark.id]
    const userAgent = result.userAgentSpecificMemory.medianMB
    process.stdout.write(
      `  ${framework.padEnd(7)} JS heap ${result.medianMB.toFixed(3)} MB` +
        `  (min ${result.minMB.toFixed(3)}, max ${result.maxMB.toFixed(3)})` +
        `  UA-specific ${userAgent === null ? '-' : userAgent.toFixed(3)} MB\n`,
    )
  }
}

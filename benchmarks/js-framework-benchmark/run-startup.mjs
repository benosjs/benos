// Startup cases of js-framework-benchmark (webdriver-ts 30_startup, reported
// as 31-34) for the six row adapters, measured with Lighthouse.
//
// Each sample starts a fresh Chromium (Playwright's build, new headless mode,
// empty profile) with a remote-debugging port and runs Lighthouse's
// performance category against the adapter with Lighthouse's default
// settings, as the official driver does.
//
//   node run-startup.mjs              build every adapter, then measure
//   node run-startup.mjs --no-build   measure the existing dist/ builds

/* global fetch */
import { spawn } from 'node:child_process'
import {
  createReadStream,
  existsSync,
  mkdtempSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from '@playwright/test'
import lighthouse from 'lighthouse'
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
const rounds = Number(process.env.JFB_STARTUP_ROUNDS ?? 3)
// Ports 4366-4369 are reserved for this runner; it uses the first two.
const serverPort = 4366
const debuggingPort = 4367
const outputPath =
  process.env.JFB_STARTUP_OUTPUT ?? 'results/startup-latest.json'

// Lighthouse audits behind the official startup results
// (webdriver-ts/src/benchmarksLighthouse.ts). Upstream once reported
// total-byte-weight as 34_startup-totalbytes; its current 34 is a second
// copy of the interactive audit, so it is not repeated here.
const metrics = [
  {
    id: '31_startup-ci',
    label: 'consistently interactive',
    audit: 'interactive',
    unit: 'ms',
  },
  {
    id: '32_startup-bt',
    label: 'script bootup time',
    audit: 'bootup-time',
    unit: 'ms',
  },
  {
    id: '33_startup-mainthreadcost',
    label: 'main thread work cost',
    audit: 'mainthread-work-breakdown',
    unit: 'ms',
  },
  {
    id: '34_startup-totalbytes',
    label: 'total kilobyte weight',
    audit: 'total-byte-weight',
    unit: 'KiB',
    scale: 1 / 1024,
  },
]

function median(values) {
  const sorted = [...values].sort((left, right) => left - right)
  return sorted[Math.floor(sorted.length / 2)]
}

const types = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
}

// One static server; each sample points it at the adapter under test. Every
// sample also gets a fresh browser profile, so nothing is cached across
// adapters that share the origin.
const current = { framework: undefined }
function startServer(port) {
  const server = createServer((request, response) => {
    const root = resolve(benchmarkRoot, `dist/${current.framework}`)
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
    })
    createReadStream(file).pipe(response)
  })
  return new Promise((done, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => done(server))
  })
}

async function launchChromium(profile) {
  // Flags follow the official Lighthouse runner's chromeFlags.
  const child = spawn(
    chromium.executablePath(),
    [
      '--headless=new',
      `--remote-debugging-port=${debuggingPort}`,
      `--user-data-dir=${profile}`,
      '--window-size=1200,800',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-sync',
      '--disable-extensions',
      'about:blank',
    ],
    { stdio: 'ignore' },
  )
  const exited = new Promise((done) => child.once('exit', done))
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) break
    try {
      const response = await fetch(
        `http://127.0.0.1:${debuggingPort}/json/version`,
      )
      if (response.ok) {
        const { Browser } = await response.json()
        return { child, exited, version: Browser }
      }
    } catch {
      // Not listening yet.
    }
    await delay(100)
  }
  child.kill('SIGKILL')
  throw new Error('Chromium did not open its remote-debugging port')
}

async function sample(framework) {
  current.framework = framework
  const profile = mkdtempSync(join(tmpdir(), 'benos-jfb-startup-'))
  const browser = await launchChromium(profile)
  try {
    const result = await lighthouse(
      `http://127.0.0.1:${serverPort}/`,
      {
        port: debuggingPort,
        hostname: '127.0.0.1',
        onlyCategories: ['performance'],
        logLevel: 'error',
        output: 'json',
      },
      undefined,
    )
    const lhr = result?.lhr
    if (!lhr) throw new Error(`${framework}: Lighthouse returned no result`)
    if (lhr.runtimeError)
      throw new Error(`${framework}: ${lhr.runtimeError.message}`)
    // The adapter must actually have loaded: its entry script and stylesheet
    // came back with 200.
    const requests = lhr.audits['network-requests']?.details?.items ?? []
    const loaded = (extension) =>
      requests.some(
        (item) =>
          item.url.includes('/assets/') &&
          item.url.endsWith(extension) &&
          item.statusCode === 200,
      )
    if (!loaded('.js') || !loaded('.css'))
      throw new Error(`${framework}: the adapter's assets did not load`)
    const values = {}
    for (const metric of metrics) {
      const value = lhr.audits[metric.audit]?.numericValue
      if (!Number.isFinite(value))
        throw new Error(`${framework}: audit ${metric.audit} has no value`)
      values[metric.id] = value * (metric.scale ?? 1)
    }
    return {
      values,
      browser: browser.version,
      lighthouse: lhr.lighthouseVersion,
      settings: {
        formFactor: lhr.configSettings.formFactor,
        throttlingMethod: lhr.configSettings.throttlingMethod,
        throttling: lhr.configSettings.throttling,
        screenEmulation: lhr.configSettings.screenEmulation,
      },
      warnings: lhr.runWarnings,
    }
  } finally {
    browser.child.kill('SIGTERM')
    await browser.exited
    rmSync(profile, { recursive: true, force: true })
  }
}

const report = {
  protocol:
    'js-framework-benchmark startup cases 31-34 (webdriver-ts Lighthouse)',
  browser: undefined,
  lighthouse: undefined,
  lighthouseSettings: undefined,
  node: process.version,
  platform: `${process.platform} ${process.arch}`,
  commit: commit(),
  versions: versions(),
  loadAverage: { start: load() },
  measurement:
    "Lighthouse navigation, performance category, default settings, one fresh Chromium per sample; each value is the audit's numericValue (total-byte-weight divided by 1024).",
  rounds,
  metrics: metrics.map(({ id, label, audit, unit }) => ({
    id,
    label,
    audit,
    unit,
  })),
  frameworks: {},
}

const samples = Object.fromEntries(
  frameworks.map((framework) => [
    framework,
    Object.fromEntries(metrics.map((metric) => [metric.id, []])),
  ]),
)
const warnings = []
if (!process.argv.includes('--no-build'))
  for (const framework of frameworks) buildFramework(framework)
const server = await startServer(serverPort)
try {
  for (let round = 0; round < rounds; round++) {
    // Rotate the order so no adapter always runs first or last in a round.
    const order = frameworks.map(
      (_, index) => frameworks[(index + round) % frameworks.length],
    )
    for (const framework of order) {
      process.stdout.write(`round ${round + 1}/${rounds} ${framework}\n`)
      const result = await sample(framework)
      report.browser ??= result.browser
      report.lighthouse ??= result.lighthouse
      report.lighthouseSettings ??= result.settings
      for (const metric of metrics)
        samples[framework][metric.id].push(result.values[metric.id])
      for (const warning of result.warnings ?? [])
        warnings.push({ framework, round, warning })
    }
  }
} finally {
  await new Promise((done) => server.close(done))
  report.loadAverage.end = load()
}

for (const framework of frameworks) {
  report.frameworks[framework] = {}
  for (const metric of metrics) {
    const values = samples[framework][metric.id]
    report.frameworks[framework][metric.id] = {
      label: metric.label,
      unit: metric.unit,
      median: median(values),
      min: Math.min(...values),
      max: Math.max(...values),
      samples: values,
    }
  }
}
if (warnings.length) report.warnings = warnings

writeFileSync(
  resolve(benchmarkRoot, outputPath),
  `${JSON.stringify(report, null, 2)}\n`,
)
for (const metric of metrics) {
  process.stdout.write(`${metric.id} ${metric.label} (${metric.unit})\n`)
  for (const framework of frameworks) {
    const result = report.frameworks[framework][metric.id]
    process.stdout.write(
      `  ${framework.padEnd(7)} ${result.median.toFixed(1)}` +
        `  (min ${result.min.toFixed(1)}, max ${result.max.toFixed(1)})\n`,
    )
  }
}

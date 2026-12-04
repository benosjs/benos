/* global console, setTimeout, clearTimeout, MutationObserver */
// Streaming and hydration, Benos against Solid 2, React 19, Vue 3 and
// Svelte 5. Every framework renders the same page (stream/shared/data.js):
// a heading, a counter button and 100 rows at once, then a Suspense/Loading
// boundary whose 50 rows need data that takes 300 ms on the server. Each
// page is built with its framework's own compiler in production mode
// (stream/vite.config.mjs, solid2/stream/vite.config.mjs) and served by its
// own node:http process (stream/serve.mjs) on ports 4350-4354.
//
// In interleaved rounds, the framework order rotated each round, it measures
//   (a) from Node: first body byte, all 100 shell rows received, all 50 data
//       rows received, and the complete response;
//   (b) in Chromium: the navigation's first byte, when the 100 shell rows and
//       when the 50 data rows are in the document and rendered (not inside a
//       <template> or a hidden element), when hydration has completed (the
//       counter button works), and the JavaScript transferred.
// and validates every page: 100 + 50 visible rows, no fallback left, the
// server's nodes (button, last shell row, last data row) still in place after
// hydration, the counter increments by one per click, no client-side reload
// of the data, no reported hydration mismatch and no console error.
//
//   node benchmarks/js-framework-benchmark/stream/run-stream.mjs
//
// STREAM_ROUNDS (7), STREAM_WARMUPS (1), STREAM_FRAMEWORKS (all, comma
// separated), STREAM_OUTPUT (JSON path, default stream/dist/results.json)
// and STREAM_SKIP_BUILD=1 are optional. Timings on a loaded machine mean
// little; the validation does not depend on them.

import { Buffer } from 'node:buffer'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { cpus, loadavg } from 'node:os'
import { dirname, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { gzipSync } from 'node:zlib'
import { chromium } from '@playwright/test'
import {
  build,
  frameworks as allFrameworks,
  labels,
  location,
  streamRoot,
  versions,
} from './frameworks.mjs'

const SHELL_ROWS = 100
const DATA_ROWS = 50
const DATA_DELAY_MS = 300
const BASE_PORT = 4350

const frameworks = process.env.STREAM_FRAMEWORKS
  ? process.env.STREAM_FRAMEWORKS.split(',').map((name) => name.trim())
  : allFrameworks
for (const name of frameworks)
  if (!allFrameworks.includes(name)) throw new Error(`Unknown ${name}`)
const rounds = Number(process.env.STREAM_ROUNDS ?? 7)
const warmups = Number(process.env.STREAM_WARMUPS ?? 1)
const outputPath = resolve(
  process.env.STREAM_OUTPUT ?? resolve(streamRoot, 'dist/results.json'),
)
// A fixed port per framework, whichever subset runs.
const portOf = (name) => BASE_PORT + allFrameworks.indexOf(name)
for (const name of frameworks) {
  const port = portOf(name)
  if (port < 4350 || port > 4359) throw new Error(`Port ${port} is not ours`)
}

/** What each page is, beyond its label: how close it is to the others. */
const notes = {
  benos:
    'Out-of-order: shell first, the boundary as a <template> patch. Client entry: async module in <head>; hydrate claims the shell and the patch as they land. The <Suspense> element is hoisted into a const (see stream/benos/app.jsx) to avoid a @benosjs/server 0.7.3 fast-path issue that otherwise stops the boundary from streaming.',
  solid2:
    'Out-of-order: shell first, the boundary and its serialized value later. Client entry: async module written right after the shell (onCompleteShell); Solid’s hydration script in <head> records events and replays them after hydration.',
  react:
    'Out-of-order: shell first, the boundary as a hidden segment moved by React’s inline script. Client entry: bootstrapModules (async, right after the shell). React has no data transfer for use() without server components, so the boundary carries its rows in an inline script that resolves the client’s promise. React replays discrete events on a root that is still hydrating, and its reveal script throttles boundary reveals (about 300 ms after the previous one), which can delay the data rows slightly.',
  vue: 'In-order stream: the shell up to the boundary goes out at once, the boundary’s rows (and everything after them) after the async setup resolves; the Suspense fallback is never sent. Hydration needs the whole document, so the client entry is a deferred module and runs when the stream ends. Rows reach the client through useSSRContext and an inline script, as plain Vue has no data transfer.',
  svelte:
    'NOT STREAMED. svelte/server render() is synchronous in 5.59 (async SSR is experimental and awaited whole), so the server awaits the data, renders, and sends the page in one piece: the first byte waits for the data. Rows reach hydrate() as a prop through an inline script; the client entry is a deferred module.',
}

function stats(values) {
  const samples = values.filter((value) => typeof value === 'number')
  if (!samples.length) return { median: null, min: null, max: null, samples }
  const sorted = [...samples].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  const median =
    sorted.length % 2
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2
  const round = (value) => Math.round(value * 100) / 100
  return {
    median: round(median),
    min: round(sorted[0]),
    max: round(sorted.at(-1)),
    samples: samples.map(round),
  }
}

const load = () => loadavg().map((value) => Number(value.toFixed(2)))

// ---------------------------------------------------------------- servers

function startServer(name) {
  const port = portOf(name)
  const child = spawn(
    process.execPath,
    [resolve(streamRoot, 'serve.mjs'), name, String(port)],
    {
      env: { ...process.env, NODE_ENV: 'production' },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
  let log = ''
  child.stderr.on('data', (chunk) => {
    log += chunk
    process.stderr.write(`[${name} server] ${chunk}`)
  })
  return new Promise((resolveReady, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${name} server did not start\n${log}`)),
      30_000,
    )
    child.stdout.on('data', (chunk) => {
      if (String(chunk).includes('ready')) {
        clearTimeout(timer)
        resolveReady({ name, port, child })
      }
    })
    child.on('exit', (code) => {
      clearTimeout(timer)
      reject(new Error(`${name} server exited with ${code}\n${log}`))
    })
  })
}

// ------------------------------------------------------ (a) server-side

const count = (text, needle) => text.split(needle).length - 1

/** One GET over a fresh connection, timed from Node. */
function fetchPage(port) {
  return new Promise((resolveFetch, reject) => {
    const started = performance.now()
    const result = {
      firstByte: null,
      shellReceived: null,
      dataReceived: null,
      complete: null,
      bytes: 0,
    }
    let text = ''
    const request = httpRequest(
      { host: '127.0.0.1', port, path: '/', agent: false },
      (response) => {
        response.setEncoding('utf8')
        response.on('data', (chunk) => {
          const now = performance.now() - started
          result.firstByte ??= now
          text += chunk
          result.bytes += Buffer.byteLength(chunk)
          if (
            result.shellReceived === null &&
            count(text, 'class="shell-row"') >= SHELL_ROWS
          )
            result.shellReceived = now
          if (
            result.dataReceived === null &&
            count(text, 'class="data-row"') >= DATA_ROWS
          )
            result.dataReceived = now
        })
        response.on('end', () => {
          result.complete = performance.now() - started
          if (response.statusCode !== 200)
            reject(new Error(`Status ${response.statusCode}`))
          else resolveFetch({ ...result, html: text })
        })
        response.on('error', reject)
      },
    )
    request.on('error', reject)
    request.end()
  })
}

// ------------------------------------------------------- (b) in Chromium

/**
 * Runs in the page before any of its scripts. A MutationObserver stamps the
 * first moment all shell rows, then all data rows, are in the document and
 * rendered (a row inside a <template> is not in the document; one inside a
 * hidden element has no client rects). Hydration is framework-neutral: the
 * counter button is clicked every 4 ms (from a timer, as soon as it exists)
 * until its text changes, and the observer stamps that change. A click that
 * lands before hydration does nothing, except where the framework itself
 * replays early events (Solid 2's hydration script, React's root); then the
 * text changes as soon as the replayed click is handled, which is also when
 * the button works.
 */
function pageProbe({ shellRows, dataRows }) {
  const marks = { shell: null, data: null, hydrated: null, clicks: 0 }
  // The nodes the server sent, kept to check that hydration claimed them
  // rather than rendering new ones.
  const nodes = { button: null, shell: null, data: null }
  window.__stream = marks
  window.__streamNodes = nodes
  const visible = (selector, wanted) => {
    const rows = document.querySelectorAll(selector)
    if (rows.length < wanted) return false
    let shown = 0
    for (const row of rows) if (row.getClientRects().length) shown++
    return shown >= wanted
  }
  const check = () => {
    const now = performance.now()
    if (marks.shell === null && visible('.shell-row', shellRows)) {
      marks.shell = now
      nodes.shell = document.querySelectorAll('.shell-row')[shellRows - 1]
    }
    if (marks.data === null && visible('.data-row', dataRows)) {
      marks.data = now
      nodes.data = [...document.querySelectorAll('.data-row')].find(
        (row) => row.textContent.trim() === `Data row ${dataRows}`,
      )
    }
    const button = document.getElementById('counter')
    nodes.button ??= button
    if (marks.hydrated === null && button && button.textContent.trim() !== '0')
      marks.hydrated = now
    if (marks.shell !== null && marks.data !== null && marks.hydrated !== null)
      observer.disconnect()
  }
  const observer = new MutationObserver(check)
  observer.observe(document, {
    childList: true,
    subtree: true,
    characterData: true,
  })
  const poll = () => {
    if (marks.hydrated !== null) return
    const button = document.getElementById('counter')
    if (button) {
      marks.clicks++
      button.click()
    }
    setTimeout(poll, 4)
  }
  poll()
}

async function measureBrowser(browser, port) {
  const context = await browser.newContext()
  await context.addInitScript(pageProbe, {
    shellRows: SHELL_ROWS,
    dataRows: DATA_ROWS,
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning')
      errors.push(`console.${message.type()}: ${message.text()}`)
  })
  const responses = []
  page.on('response', (response) => responses.push(response))
  try {
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' })
    await page.waitForFunction(
      () =>
        window.__stream.shell !== null &&
        window.__stream.data !== null &&
        window.__stream.hydrated !== null,
      null,
      { timeout: 15_000 },
    )
    const timings = await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0]
      return {
        responseStart: navigation.responseStart,
        responseEnd: navigation.responseEnd,
        domContentLoaded: navigation.domContentLoadedEventEnd,
        shellVisible: window.__stream.shell,
        dataVisible: window.__stream.data,
        hydrated: window.__stream.hydrated,
        clicks: window.__stream.clicks,
      }
    })

    // Validation of the settled page, once a client-side load of the data,
    // had hydration started one, would have completed.
    await page.waitForTimeout(DATA_DELAY_MS + 100)
    const failures = []
    const state = await page.evaluate(() => {
      const shown = (selector) =>
        [...document.querySelectorAll(selector)].filter(
          (row) => row.getClientRects().length,
        ).length
      return {
        shell: shown('.shell-row'),
        shellTotal: document.querySelectorAll('.shell-row').length,
        data: shown('.data-row'),
        dataTotal: document.querySelectorAll('.data-row').length,
        firstData: document.querySelector('.data-row')?.textContent.trim(),
        lastData: [...document.querySelectorAll('.data-row')]
          .at(-1)
          ?.textContent.trim(),
        fallback: Boolean(document.getElementById('loading')),
        templates: document.querySelectorAll('#app template').length,
        claimed: {
          button:
            window.__streamNodes.button === document.getElementById('counter'),
          shell:
            window.__streamNodes.shell ===
            document.querySelectorAll('.shell-row')[99],
          data:
            window.__streamNodes.data ===
            document.querySelectorAll('.data-row')[49],
        },
        clientLoads: window.__streamClientLoads ?? 0,
        clientLoadCalls: window.__streamClientLoadCalls ?? 0,
        mismatches: (window.__streamMismatches ?? []).map(String),
      }
    })
    if (state.shell !== SHELL_ROWS || state.shellTotal !== SHELL_ROWS)
      failures.push(`shell rows ${state.shell}/${state.shellTotal}`)
    if (state.data !== DATA_ROWS || state.dataTotal !== DATA_ROWS)
      failures.push(`data rows ${state.data}/${state.dataTotal}`)
    if (state.firstData !== 'Data row 1' || state.lastData !== 'Data row 50')
      failures.push(`data labels ${state.firstData}..${state.lastData}`)
    for (const [part, same] of Object.entries(state.claimed))
      if (!same) failures.push(`the server's ${part} node was replaced`)
    if (state.fallback) failures.push('fallback still in the document')
    if (state.templates) failures.push(`${state.templates} <template> left`)
    if (state.clientLoads)
      failures.push(`the client loaded the data ${state.clientLoads} time(s)`)
    if (state.mismatches.length)
      failures.push(`hydration mismatches: ${state.mismatches.join('; ')}`)
    const counter = page.locator('#counter')
    const before = Number((await counter.textContent()).trim())
    await counter.click()
    try {
      await page.waitForFunction(
        (expected) =>
          document.getElementById('counter').textContent.trim() ===
          String(expected),
        before + 1,
        { timeout: 2_000 },
      )
    } catch {
      failures.push(
        `counter did not go from ${before} to ${before + 1} (now ${(await counter.textContent()).trim()})`,
      )
    }
    failures.push(...errors)

    // Bytes over the wire: the document and every script, as received
    // (the scripts are served gzip'd).
    let jsTransferred = 0
    let htmlTransferred = 0
    for (const response of responses) {
      const sizes = await response.request().sizes()
      const type = response.request().resourceType()
      if (type === 'script') jsTransferred += sizes.responseBodySize
      if (type === 'document') htmlTransferred += sizes.responseBodySize
    }
    return {
      ...timings,
      clientLoadCalls: state.clientLoadCalls,
      jsTransferred,
      htmlTransferred,
      failures,
    }
  } catch (error) {
    return { failures: [`${error.message}`, ...errors] }
  } finally {
    await context.close()
  }
}

// ------------------------------------------------------------------ main

function bundleSizes(name) {
  const directory = resolve(location(name).dist, 'client/assets')
  const files = readdirSync(directory)
    .filter((file) => file.endsWith('.js'))
    .map((file) => {
      const body = readFileSync(resolve(directory, file))
      return {
        file,
        bytes: body.length,
        gzip: gzipSync(body, { level: 9 }).length,
      }
    })
  return {
    files,
    bytes: files.reduce((sum, file) => sum + file.bytes, 0),
    gzip: files.reduce((sum, file) => sum + file.gzip, 0),
  }
}

if (process.env.STREAM_SKIP_BUILD !== '1')
  for (const name of frameworks) {
    console.log(`Building ${name}…`)
    build(name)
  }

const loadStart = load()
const servers = []
const stop = () => {
  for (const { child } of servers) child.kill()
}
process.on('SIGINT', () => {
  stop()
  process.exit(130)
})

const samples = Object.fromEntries(
  frameworks.map((name) => [name, { server: [], browser: [] }]),
)
const failures = Object.fromEntries(frameworks.map((name) => [name, []]))
let browser
let chromiumVersion
try {
  for (const name of frameworks) servers.push(await startServer(name))
  browser = await chromium.launch()
  chromiumVersion = browser.version()
  const total = warmups + rounds
  for (let round = 0; round < total; round++) {
    const warm = round < warmups
    const order = frameworks.map(
      (_, index) => frameworks[(index + round) % frameworks.length],
    )
    console.log(
      `${warm ? 'Warmup' : 'Round'} ${warm ? round + 1 : round - warmups + 1}: ${order.join(', ')}`,
    )
    for (const name of order) {
      const port = portOf(name)
      const server = await fetchPage(port)
      const seen = await measureBrowser(browser, port)
      const problems = [...seen.failures]
      if (server.shellReceived === null) problems.push('server: shell rows')
      if (server.dataReceived === null) problems.push('server: data rows')
      for (const problem of problems)
        if (!failures[name].includes(problem)) failures[name].push(problem)
      if (warm) continue
      delete server.html
      samples[name].server.push(server)
      samples[name].browser.push(seen)
    }
  }
} finally {
  await browser?.close()
  stop()
}
const loadEnd = load()

const pick = (list, key) => list.map((entry) => entry[key])
const results = Object.fromEntries(
  frameworks.map((name) => {
    const { server, browser: seen } = samples[name]
    return [
      name,
      {
        label: labels[name],
        streamed: name !== 'svelte',
        notes: notes[name],
        port: portOf(name),
        valid: failures[name].length === 0,
        failures: failures[name],
        bundle: bundleSizes(name),
        server: {
          firstByte: stats(pick(server, 'firstByte')),
          shellReceived: stats(pick(server, 'shellReceived')),
          dataReceived: stats(pick(server, 'dataReceived')),
          complete: stats(pick(server, 'complete')),
          bytes: stats(pick(server, 'bytes')),
        },
        browser: {
          responseStart: stats(pick(seen, 'responseStart')),
          shellVisible: stats(pick(seen, 'shellVisible')),
          dataVisible: stats(pick(seen, 'dataVisible')),
          hydrated: stats(pick(seen, 'hydrated')),
          responseEnd: stats(pick(seen, 'responseEnd')),
          domContentLoaded: stats(pick(seen, 'domContentLoaded')),
          hydrationClicks: stats(pick(seen, 'clicks')),
          clientLoadCalls: stats(pick(seen, 'clientLoadCalls')),
          jsTransferred: stats(pick(seen, 'jsTransferred')),
          htmlTransferred: stats(pick(seen, 'htmlTransferred')),
        },
      },
    ]
  }),
)

const output = {
  benchmark: 'stream-hydration',
  date: new Date().toISOString(),
  page: {
    shellRows: SHELL_ROWS,
    dataRows: DATA_ROWS,
    dataDelayMs: DATA_DELAY_MS,
  },
  units: {
    time: 'ms (server: from request start; browser: from navigation start)',
    bytes: 'bytes',
  },
  rounds,
  warmups,
  node: process.version,
  chromium: chromiumVersion,
  platform: `${process.platform} ${process.arch}`,
  cpus: cpus().length,
  loadAverage: { start: loadStart, end: loadEnd },
  versions: versions(),
  frameworks: results,
}
mkdirSync(dirname(outputPath), { recursive: true })
writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`)

const cell = (value) => (value === null ? '—' : String(Math.round(value)))
console.log(
  `\nMedians of ${rounds} (ms; load ${loadStart.join(' ')} → ${loadEnd.join(' ')})`,
)
console.log(
  'framework  first byte  shell rcvd  data rcvd  complete | shell vis  data vis  hydrated | JS gzip  valid',
)
for (const name of frameworks) {
  const { server, browser: seen, valid } = results[name]
  console.log(
    [
      name.padEnd(9),
      cell(server.firstByte.median).padStart(10),
      cell(server.shellReceived.median).padStart(11),
      cell(server.dataReceived.median).padStart(10),
      cell(server.complete.median).padStart(9),
      '|',
      cell(seen.shellVisible.median).padStart(9),
      cell(seen.dataVisible.median).padStart(9),
      cell(seen.hydrated.median).padStart(9),
      '|',
      cell(seen.jsTransferred.median).padStart(7),
      valid ? ' yes' : ' NO',
    ].join(' '),
  )
}
console.log(`\nWrote ${outputPath}`)
let failed = false
for (const name of frameworks)
  if (failures[name].length) {
    failed = true
    console.error(`\n${name} failed validation:`)
    for (const problem of failures[name]) console.error(`  - ${problem}`)
  }
if (failed) process.exitCode = 1

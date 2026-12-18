/* global Buffer, console, fetch, performance, process, setTimeout, URL */
// Benos Start against SvelteKit and SolidStart on one list page (1,000 rows
// from a server loader, plus a counter). Each app is a production build on
// its Node server. Per round, in rotated order: time to first byte (median
// of 40 sequential requests), requests per second (3 s at concurrency 16,
// bodies read), and once per app the HTML and the JavaScript the page
// references (scripts and module preloads, gzip). Two warmup rounds, then
// seven measured rounds; the table reports median [min–max].
//
//   install each app: (cd benchmarks/start/<app> && pnpm install --ignore-workspace)
//   node benchmarks/start/bench.mjs --build

import { spawn, spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { cpus, loadavg } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const here = fileURLToPath(new URL('.', import.meta.url))
const apps = [
  {
    name: 'Benos Start',
    dir: 'benos',
    start: ['dist/server/index.js'],
    port: 4250,
    pkg: '@benosjs/start',
  },
  {
    name: 'SvelteKit',
    dir: 'sveltekit',
    start: ['build/index.js'],
    port: 4251,
    pkg: '@sveltejs/kit',
  },
  {
    name: 'SolidStart',
    dir: 'solidstart',
    start: ['.output/server/index.mjs'],
    port: 4252,
    pkg: '@solidjs/start',
  },
]
const WARMUPS = 2
const ROUNDS = Number(process.env.ROUNDS) || 7
const PATH = '/items'

if (process.argv.includes('--build'))
  for (const app of apps) {
    const result = spawnSync('pnpm', ['run', 'build'], {
      cwd: join(here, app.dir),
      stdio: 'inherit',
    })
    if (result.status !== 0) throw new Error(`${app.name} build failed`)
  }

function version(app) {
  if (app.dir === 'benos')
    return JSON.parse(
      readFileSync(join(here, '../../packages/start/package.json'), 'utf8'),
    ).version
  const manifest = JSON.parse(
    readFileSync(join(here, app.dir, 'package.json'), 'utf8'),
  )
  return manifest.dependencies?.[app.pkg] ?? manifest.devDependencies?.[app.pkg]
}

function launch(app) {
  const child = spawn(process.execPath, app.start, {
    cwd: join(here, app.dir),
    env: {
      ...process.env,
      PORT: String(app.port),
      HOST: '127.0.0.1',
      NODE_ENV: 'production',
    },
    stdio: 'ignore',
  })
  return child
}

async function waitFor(url) {
  for (let i = 0; i < 100; i++) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // Not up yet.
    }
    await new Promise((done) => setTimeout(done, 100))
  }
  throw new Error(`${url} did not come up`)
}

async function firstByte(url) {
  const times = []
  for (let i = 0; i < 40; i++) {
    const started = performance.now()
    const response = await fetch(url)
    const reader = response.body.getReader()
    await reader.read()
    times.push(performance.now() - started)
    while (!(await reader.read()).done);
  }
  return median(times)
}

async function throughput(url, seconds = 3, concurrency = 16) {
  let done = 0
  const end = performance.now() + seconds * 1000
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (performance.now() < end) {
        const response = await fetch(url)
        await response.arrayBuffer()
        if (response.ok) done++
      }
    }),
  )
  return done / seconds
}

async function shipped(base) {
  const html = await (await fetch(base + PATH)).text()
  const urls = new Set()
  for (const match of html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g))
    urls.add(match[1])
  for (const match of html.matchAll(
    /<link[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g,
  ))
    urls.add(match[1])
  for (const match of html.matchAll(
    /<link[^>]*href="([^"]+)"[^>]*rel="modulepreload"/g,
  ))
    urls.add(match[1])
  // SvelteKit starts its app with an inline import() of its entries.
  for (const match of html.matchAll(/import\("([^"]+\.js)"\)/g))
    urls.add(match[1])
  let js = 0
  for (const url of urls) {
    const response = await fetch(new URL(url, base + PATH))
    if (response.ok)
      js += gzipSync(new Uint8Array(await response.arrayBuffer())).length
  }
  return {
    html: Buffer.byteLength(html),
    htmlGzip: gzipSync(html).length,
    js,
    files: urls.size,
  }
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

const summary = (values) => ({
  median: median(values),
  min: Math.min(...values),
  max: Math.max(...values),
})

const machine = {
  cpus: cpus().length,
  model: cpus()[0]?.model,
  node: process.version,
  loadAverage: loadavg()[0],
}
console.log(
  `Load average ${machine.loadAverage.toFixed(2)} on ${machine.cpus} cores (${machine.model})`,
)

const children = apps.map(launch)
try {
  for (const app of apps) await waitFor(`http://127.0.0.1:${app.port}${PATH}`)
  const results = Object.fromEntries(
    apps.map((app) => [app.name, { ttfb: [], rps: [] }]),
  )
  for (let round = 0; round < WARMUPS + ROUNDS; round++) {
    const order = apps.map((_, index) => apps[(index + round) % apps.length])
    for (const app of order) {
      const url = `http://127.0.0.1:${app.port}${PATH}`
      const ttfb = await firstByte(url)
      const rps = await throughput(url)
      if (round >= WARMUPS) {
        results[app.name].ttfb.push(ttfb)
        results[app.name].rps.push(rps)
      }
    }
    console.log(`${round < WARMUPS ? 'warmup' : 'round'} ${round + 1} done`)
  }
  const rows = []
  for (const app of apps) {
    const size = await shipped(`http://127.0.0.1:${app.port}`)
    rows.push({
      framework: app.name,
      version: version(app),
      ttfbMs: summary(results[app.name].ttfb),
      requestsPerSecond: summary(results[app.name].rps),
      ...size,
    })
  }
  const out = {
    date: new Date().toISOString().slice(0, 10),
    page: `${PATH}: 1,000 rows from a server loader and a counter`,
    rounds: ROUNDS,
    warmups: WARMUPS,
    machine,
    rows,
  }
  const file = join(here, '../results', `start-${out.date}.json`)
  writeFileSync(file, JSON.stringify(out, null, 2) + '\n')
  const range = (s, digits) =>
    `${s.median.toFixed(digits)} [${s.min.toFixed(digits)}–${s.max.toFixed(digits)}]`
  console.log(
    '\n| Framework | Version | First byte (ms) | Requests/s | HTML (gzip) | JS shipped (gzip) |',
  )
  console.log('| --- | --- | --- | --- | --- | --- |')
  for (const row of rows)
    console.log(
      `| ${row.framework} | ${row.version} | ${range(row.ttfbMs, 2)} | ${range(row.requestsPerSecond, 0)} | ${row.htmlGzip} B | ${row.js} B (${row.files} files) |`,
    )
  console.log(`\nWritten to ${file}`)
} finally {
  for (const child of children) child.kill()
}

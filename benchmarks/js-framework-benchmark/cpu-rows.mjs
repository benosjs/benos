// Where creating rows spends its time: a CPU profile (Chromium's sampling
// profiler through the DevTools protocol) of an unminified production build,
// over repeated create/clear cycles, aggregated as self time per function.
// Not a timing benchmark: proportions only.
//
//   node cpu-rows.mjs [adapter] [button] [cycles]
//
// adapter: a row adapter (default `benos`), built here without minification
// into dist/<adapter>-profile; button: `run` (default), `runlots`, `add`, ...
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, normalize, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { chromium } from '@playwright/test'
import { benchmarkRoot, buildLocation } from './frameworks.mjs'

const adapter = process.argv[2] ?? 'benos'
const button = process.argv[3] ?? 'run'
const cycles = Number(process.argv[4] ?? 30)
const output = `${adapter}-profile`
const { cwd, config } = buildLocation(adapter)
const build = spawnSync(
  'pnpm',
  ['exec', 'vite', 'build', '--config', config, '--minify', 'false'],
  {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      JFB_FRAMEWORK: `${adapter}@profile`,
      JFB_SOURCE: '1',
    },
  },
)
if (build.status !== 0) throw new Error(build.stderr + build.stdout)
const root = resolve(benchmarkRoot, `dist/${adapter}@profile`)
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
}
const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(request.url.split('?')[0]))
  const file = resolve(root, path === '/' ? 'index.html' : `.${path}`)
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404)
    response.end()
    return
  }
  response.writeHead(200, {
    'content-type': types[extname(file)] ?? 'text/plain',
  })
  createReadStream(file).pipe(response)
})
await new Promise((done) => server.listen(4390, '127.0.0.1', done))
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:4390/')
  await page.waitForFunction(() => window.__jfbReady === true)
  const session = await page.context().newCDPSession(page)
  await session.send('Profiler.enable')
  await session.send('Profiler.setSamplingInterval', { interval: 50 })
  const cycle = (id) =>
    page.evaluate((id) => {
      document.getElementById(id).click()
      document.getElementById('clear').click()
    }, id)
  for (let i = 0; i < 5; i++) await cycle(button)
  await session.send('Profiler.start')
  for (let i = 0; i < cycles; i++) await cycle(button)
  const { profile } = await session.send('Profiler.stop')
  const byId = new Map(profile.nodes.map((node) => [node.id, node]))
  const self = new Map()
  const dt = profile.timeDeltas
  profile.samples.forEach((id, index) => {
    const node = byId.get(id)
    const frame = node.callFrame
    const key = `${frame.functionName || '(anonymous)'} ${frame.url.split('/').pop()}:${frame.lineNumber + 1}`
    self.set(key, (self.get(key) ?? 0) + (dt[index] ?? 0) / 1000)
  })
  const total = [...self.values()].reduce((a, b) => a + b, 0)
  const rows = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40)
  console.log(
    `${adapter} ${button} x${cycles} (with clear): ${(total / cycles).toFixed(2)} ms sampled per cycle`,
  )
  for (const [key, ms] of rows)
    console.log(
      `${(ms / cycles).toFixed(3).padStart(8)} ms ${((100 * ms) / total).toFixed(1).padStart(5)}%  ${key}`,
    )
} finally {
  await browser.close()
  server.close()
}

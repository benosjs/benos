// Checks that every row-benchmark adapter renders the same table after each
// operation: the same row count, the same cell text, and the same selected
// row. Run after `node run.mjs` (or a build of each adapter) so dist/ exists:
//
//   node check-adapters.mjs

/* global requestAnimationFrame */
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, normalize, resolve } from 'node:path'
import { chromium } from '@playwright/test'
import { benchmarkRoot, buildFramework } from './frameworks.mjs'

const frameworks = process.env.JFB_FRAMEWORKS?.split(',') ?? [
  'benos',
  'solid2',
  'solid',
  'svelte',
  'vue',
  'react',
]
const steps = [
  'run',
  'update',
  'select',
  'swaprows',
  'remove',
  'add',
  'clear',
  'runlots',
]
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
  return new Promise((done) =>
    server.listen(port, '127.0.0.1', () => done(server)),
  )
}

async function snapshot(page) {
  return page.evaluate(() => {
    const rows = [...document.querySelectorAll('tbody tr')]
    return {
      count: rows.length,
      text: rows
        .map((row) =>
          [...row.cells].map((cell) => cell.textContent.trim()).join('|'),
        )
        .join('\n'),
      selected: [...document.querySelectorAll('tbody tr.selected')].map((row) =>
        row.cells[0].textContent.trim(),
      ),
    }
  })
}

if (!process.argv.includes('--no-build'))
  for (const framework of frameworks) buildFramework(framework, { quiet: true })

const browser = await chromium.launch()
const results = {}
const servers = []
try {
  for (const [index, framework] of frameworks.entries()) {
    const port = 4330 + index
    servers.push(await serve(framework, port))
    const page = await browser.newPage()
    await page.goto(`http://127.0.0.1:${port}/`)
    await page.waitForFunction(() => window.__jfbReady === true)
    results[framework] = []
    for (const step of steps) {
      await page.evaluate((id) => {
        if (id === 'select')
          document.querySelector('tbody tr:nth-child(501) a')?.click()
        else if (id === 'remove')
          document.querySelector('tbody [data-remove]')?.click()
        else document.getElementById(id)?.click()
      }, step)
      await page.evaluate(
        () =>
          new Promise((done) =>
            requestAnimationFrame(() => requestAnimationFrame(done)),
          ),
      )
      const state = await snapshot(page)
      results[framework].push({
        step,
        count: state.count,
        hash: createHash('sha256')
          .update(state.text)
          .digest('hex')
          .slice(0, 12),
        selected: state.selected.join(','),
      })
    }
    await page.close()
  }
} finally {
  await browser.close()
  for (const server of servers) server.close()
}

const reference = results[frameworks[0]]
let failures = 0
for (const framework of frameworks) {
  results[framework].forEach((state, index) => {
    const expected = reference[index]
    const same =
      state.count === expected.count &&
      state.hash === expected.hash &&
      state.selected === expected.selected
    if (!same) failures++
    process.stdout.write(
      `${same ? 'ok  ' : 'DIFF'} ${framework.padEnd(7)} ${state.step.padEnd(9)} rows ${String(state.count).padStart(5)} text ${state.hash} selected ${state.selected || '-'}\n`,
    )
  })
}
if (failures) {
  process.stderr.write(`${failures} step(s) differ from ${frameworks[0]}\n`)
  process.exit(1)
}
process.stdout.write(
  `All ${frameworks.length} adapters render the same rows after every step.\n`,
)

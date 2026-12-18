/* global URL, chrome, window, setTimeout, clearTimeout */
// Uses the Benos devtools extension on the dashboard the way a developer
// would, and prints what it shows (docs/devtools-findings.md): it loads the
// unpacked extension in Chromium, opens the dashboard's dev server, connects
// a panel port, records a session of ordinary interactions, then reads the
// recorder's report, the slowest flushes with their chains, and every module
// panel. The output is JSON for the findings document.
//
//   node packages/devtools-extension/scripts/build.mjs --no-zip
//   pnpm --filter @benosjs/dashboard exec vite --host 127.0.0.1 --port 4174
//   node scripts/devtools-session.mjs [--url http://127.0.0.1:4174] [--out file]
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const root = resolve(fileURLToPath(new URL('../', import.meta.url)))
const args = process.argv.slice(2)
const option = (name, fallback) => {
  const index = args.indexOf(name)
  return index === -1 ? fallback : args[index + 1]
}
const base = option('--url', 'http://127.0.0.1:4174')
const out = option('--out', undefined)
const extension = join(root, 'packages/devtools-extension/dist/chrome')
const userData = mkdtempSync(join(tmpdir(), 'benos-devtools-session-'))

const context = await chromium.launchPersistentContext(userData, {
  channel: 'chromium',
  args: [
    `--disable-extensions-except=${extension}`,
    `--load-extension=${extension}`,
  ],
})
const result = {}
try {
  const worker =
    context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
  const extensionId = new URL(worker.url()).host
  const page = await context.newPage()
  await page.goto(`${base}/`)
  await page.getByRole('heading', { name: 'Good morning, Ada' }).waitFor()
  const tabId = await worker.evaluate(
    async (target) =>
      (await chrome.tabs.query({ url: target })).find((tab) => tab.id)?.id,
    `${base}/`,
  )

  // Reload once with bindings recorded from load, as the panel's banner does,
  // so every element is linked to its bindings.
  const panel = await context.newPage()
  await panel.goto(`chrome-extension://${extensionId}/devtools.html`)
  await panel.evaluate((id) => {
    const state = {
      next: 0,
      waiting: new Map(),
      events: [],
      port: chrome.runtime.connect({ name: `benos-panel:${id}` }),
    }
    state.port.onMessage.addListener((message) => {
      if (message.type !== 'envelope') return
      const envelope = message.envelope
      if (envelope.kind === 'event') state.events.push(envelope)
      if (envelope.kind !== 'response') return
      state.waiting.get(envelope.id)?.(envelope)
      state.waiting.delete(envelope.id)
    })
    window.session = {
      request(method, params) {
        const requestId = ++state.next
        return new Promise((resolveRequest, reject) => {
          const timer = setTimeout(
            () => reject(new Error(`${method} timed out`)),
            20_000,
          )
          state.waiting.set(requestId, (envelope) => {
            clearTimeout(timer)
            if (envelope.error) reject(new Error(envelope.error.message))
            else resolveRequest(envelope.result)
          })
          state.port.postMessage({
            type: 'envelope',
            envelope: {
              benos: 'devtools',
              protocol: 1,
              kind: 'request',
              id: requestId,
              method,
              ...(params === undefined ? {} : { params }),
            },
          })
        })
      },
      reload() {
        state.port.postMessage({ type: 'reload', bindingsFromLoad: true })
      },
    }
  }, tabId)
  const request = async (method, params) => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await panel.evaluate(
          ([name, value]) => window.session.request(name, value),
          [method, params],
        )
      } catch (error) {
        // The agent is injected on the first connection and again after a
        // reload; retry until it answers.
        if (attempt > 40) throw error
        await panel.waitForTimeout(250)
      }
    }
  }
  result.hello = await request('hello')
  const loaded = page.waitForEvent('load')
  await panel.evaluate(() => window.session.reload())
  await loaded
  await page.getByRole('heading', { name: 'Good morning, Ada' }).waitFor()
  result.helloAfterReload = await request('hello')

  await request('record.start', { stacks: true })
  const steps = []
  const step = async (name, action) => {
    const started = Date.now()
    await action()
    await page.waitForTimeout(150)
    steps.push({ name, ms: Date.now() - started })
  }
  await step('open Projects', async () => {
    await page.getByRole('link', { name: 'Projects' }).first().click()
    await page.getByRole('link', { name: /Signal runtime/ }).waitFor()
  })
  await step('open a project', async () => {
    await page.getByRole('link', { name: /Signal runtime/ }).click()
    await page.getByText('Project ID: signals', { exact: true }).waitFor()
  })
  await step('edit the project name, then undo it', async () => {
    // A dirty form blocks leaving the page, so the edit is undone.
    const name = page.getByLabel(/name/i).first()
    const original = await name.inputValue()
    await name.pressSequentially(' v2', { delay: 30 })
    await name.fill(original)
  })
  await step('open Records', async () => {
    await page.getByRole('link', { name: 'Records' }).first().click()
    await page.getByRole('heading', { name: 'Sortable records' }).waitFor()
  })
  await step('filter records by "core"', async () => {
    await page.getByLabel('Filter records').pressSequentially('core', {
      delay: 30,
    })
  })
  await step('sort records by name', async () => {
    await page.getByLabel('Sort records').selectOption('name')
  })
  await step('reverse the sort', async () => {
    await page.getByRole('button', { name: 'Descending' }).click()
  })
  await step('clear the filter', async () => {
    await page.getByLabel('Filter records').fill('')
  })
  await step('open Settings and type a name', async () => {
    await page.getByRole('link', { name: 'Settings' }).first().click()
    await page.getByLabel(/name/i).first().fill('Ada L.')
  })
  await step('back to the overview', async () => {
    await page.getByRole('link', { name: 'Overview' }).first().click()
    await page.getByRole('heading', { name: 'Good morning, Ada' }).waitFor()
  })
  result.steps = steps
  await request('record.stop')

  const report = await request('record.report')
  const page1 = await request('record.flushes', { offset: 0, limit: 100_000 })
  result.report = {
    ...report,
    computations: report.computations.slice(0, 15),
  }
  result.flushCount = page1.total
  const flushes = page1.flushes
  const slowest = [...flushes]
    .sort((a, b) => b.duration - a.duration)
    .slice(0, 8)
  result.slowest = []
  for (const flush of slowest) {
    const details = await request('record.flush', { flush: flush.id })
    const firstUpdate = details.updates[0]
    const chain = firstUpdate
      ? await request('record.chain', { flush: flush.id, seq: firstUpdate.seq })
      : null
    result.slowest.push({
      id: flush.id,
      trigger: flush.trigger.text,
      duration: flush.duration,
      overhead: flush.overhead,
      writes: flush.writes,
      runs: flush.runs,
      updates: flush.updates,
      warnings: details.warnings.map((warning) => warning.text),
      topRuns: details.runs
        .sort((a, b) => b.duration - a.duration)
        .slice(0, 5)
        .map((run) => ({
          name: run.node.name,
          loc: run.node.loc,
          ms: run.duration,
        })),
      chain,
    })
  }
  result.triggers = {}
  for (const flush of flushes) {
    const key = flush.trigger.kind
    result.triggers[key] = (result.triggers[key] ?? 0) + 1
  }
  result.warnedFlushes = []
  for (const flush of flushes.filter((entry) => entry.warnings > 0)) {
    const details = await request('record.flush', { flush: flush.id })
    result.warnedFlushes.push({
      id: flush.id,
      trigger: flush.trigger.text,
      duration: flush.duration,
      warnings: details.warnings.map((warning) => warning.text),
      writes: details.writes.map((write) => ({
        name: write.node.name,
        by: write.by?.name,
        frame: write.frame,
      })),
    })
  }
  result.modules = {}
  for (const module of await request('module.list'))
    result.modules[module.name] = await request('module.snapshot', {
      name: module.name,
    })
  result.roots = await request('tree.roots')
  await panel.close()
  await page.close()
} finally {
  await context.close()
  rmSync(userData, { recursive: true, force: true })
}
const text = `${JSON.stringify(result, null, 2)}\n`
if (out) writeFileSync(out, text)
else process.stdout.write(text)

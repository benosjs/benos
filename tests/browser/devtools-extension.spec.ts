import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import {
  chromium,
  expect,
  test,
  type BrowserContext,
  type Page,
  type Worker,
} from '@playwright/test'

// The Benos devtools extension, unpacked, in Chromium (Playwright loads
// extensions only there). DevTools itself cannot be driven, so the panel and
// the sidebar are opened as extension pages with `?tabId=` naming the tab
// they inspect; they reach it through the background exactly as in DevTools.
test.skip(
  ({ browserName }) => browserName !== 'chromium',
  'Playwright loads extensions in Chromium only',
)
test.describe.configure({ mode: 'serial' })

const root = resolve(import.meta.dirname, '../..')
const extension = join(root, 'packages/devtools-extension/dist/chrome')
const origin = 'http://127.0.0.1:4173'
const app = `${origin}/tests/browser/devtools-fixture.html`

let context: BrowserContext
let worker: Worker
let extensionId: string
let userData: string | undefined

test.beforeAll(async () => {
  execFileSync(
    process.execPath,
    [join(root, 'packages/devtools-extension/scripts/build.mjs'), '--no-zip'],
    { cwd: root, stdio: 'inherit' },
  )
  userData = mkdtempSync(join(tmpdir(), 'benos-devtools-extension-'))
  context = await chromium.launchPersistentContext(userData, {
    channel: 'chromium',
    args: [
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
    ],
  })
  worker =
    context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
  extensionId = new URL(worker.url()).host
})

test.afterAll(async () => {
  // In Firefox and WebKit every test is skipped and beforeAll never ran.
  await context?.close()
  if (userData) rmSync(userData, { recursive: true, force: true })
})

async function open(url: string): Promise<{ page: Page; tabId: number }> {
  const page = await context.newPage()
  await page.goto(url)
  const tabId = await worker.evaluate(
    async (target) =>
      (await chrome.tabs.query({ url: target })).find((tab) => tab.id)?.id,
    url.split('#')[0] ?? url,
  )
  if (tabId === undefined) throw new Error(`No tab for ${url}`)
  return { page, tabId }
}

/** Opens an extension page that talks to `tabId` over a raw panel port. */
async function rawPanel(tabId: number): Promise<Page> {
  const page = await context.newPage()
  await page.goto(`chrome-extension://${extensionId}/devtools.html`)
  await page.evaluate((id) => {
    const state = {
      messages: [] as unknown[],
      port: chrome.runtime.connect({ name: `benos-panel:${id}` }),
    }
    state.port.onMessage.addListener((message: never) => {
      state.messages.push(message)
    })
    ;(window as unknown as { panel: typeof state }).panel = state
  }, tabId)
  return page
}

async function messages(panel: Page): Promise<Array<Record<string, unknown>>> {
  return panel.evaluate(
    () =>
      (
        window as unknown as {
          panel: { messages: Array<Record<string, unknown>> }
        }
      ).panel.messages,
  )
}

async function rawRequest(
  panel: Page,
  id: number,
  method: string,
  params?: unknown,
): Promise<unknown> {
  await panel.evaluate(
    ([requestId, name, value]) =>
      (
        window as unknown as { panel: { port: chrome.runtime.Port } }
      ).panel.port.postMessage({
        type: 'envelope',
        envelope: {
          benos: 'devtools',
          protocol: 1,
          kind: 'request',
          id: requestId,
          method: name,
          ...(value === undefined ? {} : { params: value }),
        },
      }),
    [id, method, params] as const,
  )
  await expect
    .poll(async () =>
      (await messages(panel)).some(
        (message) =>
          message.type === 'envelope' &&
          (message.envelope as { kind: string; id: number }).kind ===
            'response' &&
          (message.envelope as { id: number }).id === id,
      ),
    )
    .toBe(true)
  const response = (await messages(panel))
    .map(
      (message) =>
        message.envelope as
          | {
              kind: string
              id: number
              result?: unknown
              error?: { message: string }
            }
          | undefined,
    )
    .find((envelope) => envelope?.kind === 'response' && envelope.id === id)
  if (response?.error) throw new Error(response.error.message)
  return response?.result
}

async function badge(tabId: number): Promise<string> {
  return worker.evaluate(
    (id) =>
      (
        chrome.action as unknown as {
          getBadgeText(details: { tabId: number }): Promise<string>
        }
      ).getBadgeText({ tabId: id }),
    tabId,
  )
}

test('marks a development page, a production page, and a plain page', async () => {
  const dev = await open(app)
  await expect(dev.page.locator('button.increment')).toHaveText('Count: 0')
  await expect.poll(() => badge(dev.tabId)).toBe('dev')
  const production = await open(
    `${origin}/tests/browser/devtools-production-fixture.html`,
  )
  await expect.poll(() => badge(production.tabId)).toBe('prod')
  const plain = await open(
    `${origin}/tests/browser/devtools-plain-fixture.html`,
  )
  await expect.poll(() => badge(plain.tabId)).toBe('')
  for (const { page } of [dev, production, plain]) await page.close()
})

test('injects the agent on the first panel connection and relays requests', async () => {
  const { page, tabId } = await open(app)
  await expect(page.locator('button.increment')).toHaveText('Count: 0')
  expect(
    await page.evaluate(
      () =>
        'agent' in
        (window as unknown as { __BENOS_DEVTOOLS_HOOK__: object })
          .__BENOS_DEVTOOLS_HOOK__,
    ),
  ).toBe(false)
  const panel = await rawPanel(tabId)
  await expect
    .poll(async () =>
      (await messages(panel)).some((message) => message.type === 'agent-ready'),
    )
    .toBe(true)
  const hello = (await rawRequest(panel, 1, 'hello')) as {
    protocol: number
    runtimes: Array<{ benos: string }>
    bindings: { mode: string; since: number | null }
  }
  expect(hello.protocol).toBe(1)
  expect(hello.runtimes).toHaveLength(1)
  // The page loaded before the panel connected: bindings start now.
  expect(hello.bindings.mode).toBe('connect')
  expect(hello.bindings.since).toBeGreaterThan(0)
  const roots = (await rawRequest(panel, 2, 'tree.roots')) as Array<{
    rootKind: string
  }>
  expect(roots.map((root) => root.rootKind)).toContain('render')
  await panel.close()
  await page.close()
})

test('reloads with bindings recorded from load', async () => {
  const { page, tabId } = await open(app)
  await expect(page.locator('button.increment')).toHaveText('Count: 0')
  const panel = await rawPanel(tabId)
  await expect
    .poll(async () =>
      (await messages(panel)).some((message) => message.type === 'agent-ready'),
    )
    .toBe(true)
  const loaded = page.waitForEvent('load')
  await panel.evaluate(() =>
    (
      window as unknown as { panel: { port: chrome.runtime.Port } }
    ).panel.port.postMessage({ type: 'reload', bindingsFromLoad: true }),
  )
  await loaded
  await expect(page.locator('button.increment')).toHaveText('Count: 0')
  const ready = async (): Promise<number> =>
    (await messages(panel)).filter((message) => message.type === 'agent-ready')
      .length
  await expect.poll(ready).toBeGreaterThanOrEqual(2)
  const hello = (await rawRequest(panel, 3, 'hello')) as {
    bindings: { mode: string; since: number | null }
  }
  expect(hello.bindings.since).toBe(0)
  // One load only: the next reload is back to the default.
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem('benos-devtools-bindings'),
    ),
  ).toBeNull()
  await panel.close()
  await page.close()
})

async function panelFor(tabId: number, page = 'panel.html'): Promise<Page> {
  const panel = await context.newPage()
  await panel.goto(`chrome-extension://${extensionId}/${page}?tabId=${tabId}`)
  return panel
}

function treeItem(panel: Page, name: string) {
  return panel
    .getByRole('tree', { name: 'Owner tree' })
    .getByRole('treeitem')
    .filter({ hasText: new RegExp(`^\\W*${name}\\b`) })
    .first()
}

async function selectCounter(panel: Page): Promise<void> {
  const appRow = treeItem(panel, 'App')
  await expect(appRow).toBeVisible()
  if ((await appRow.getAttribute('aria-expanded')) !== 'true')
    await appRow.dblclick()
  await treeItem(panel, 'Counter').click()
  await expect(panel.getByRole('region', { name: 'Signals' })).toContainText(
    'count',
  )
}

test('shows the tree, an owner, and live values; edits a signal', async () => {
  const { page, tabId } = await open(app)
  await expect(page.locator('button.increment')).toHaveText('Count: 0')
  const panel = await panelFor(tabId)
  await selectCounter(panel)
  const signals = panel.getByRole('region', { name: 'Signals' })
  await expect(signals).toContainText('0')
  // A click in the app updates the value shown in the panel.
  await page.locator('button.increment').click()
  await expect(page.locator('button.increment')).toHaveText('Count: 1')
  await expect(signals).toContainText('1')
  // Editing writes only after Apply and the confirming Write.
  await signals.getByRole('button', { name: 'Edit' }).click()
  await signals.getByRole('textbox').fill('5')
  await signals.getByRole('button', { name: 'Apply' }).click()
  await expect(page.locator('button.increment')).toHaveText('Count: 1')
  await signals.getByRole('button', { name: 'Write' }).click()
  await expect(page.locator('button.increment')).toHaveText('Count: 5')
  await expect(page.locator('p.double')).toHaveText('Double: 10')
  await panel.close()
  await page.close()
})

test('picks an element in the page and selects its component', async () => {
  const { page, tabId } = await open(app)
  await expect(page.locator('button.increment')).toHaveText('Count: 0')
  const panel = await panelFor(tabId)
  await expect(treeItem(panel, 'App')).toBeVisible()
  const picker = panel.getByRole('button', {
    name: 'Select an element in the page to inspect it',
  })
  await picker.click()
  await expect(picker).toHaveAttribute('aria-pressed', 'true')
  const button = page.locator('button.increment')
  await button.hover()
  await button.click()
  // The click selected; the app did not see it.
  await expect(button).toHaveText('Count: 0')
  await expect(treeItem(panel, 'Counter')).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(picker).toHaveAttribute('aria-pressed', 'false')
  await button.click()
  await expect(button).toHaveText('Count: 1')
  await panel.close()
  await page.close()
})

test('offers the reload for unmapped elements; the sidebar shows bindings', async () => {
  const { page, tabId } = await open(app)
  await expect(page.locator('button.increment')).toHaveText('Count: 0')
  const panel = await panelFor(tabId)
  const banner = panel.getByRole('note')
  await expect(banner).toContainText('not linked to their bindings')
  const loaded = page.waitForEvent('load')
  await banner
    .getByRole('button', { name: 'Reload and record bindings' })
    .click()
  await loaded
  await expect(page.locator('button.increment')).toHaveText('Count: 0')
  await expect(treeItem(panel, 'App')).toBeVisible()
  await expect(panel.getByRole('note')).toHaveCount(0)

  const sidebar = await panelFor(tabId, 'sidebar.html')
  await page.evaluate(() =>
    (
      window as unknown as {
        __BENOS_DEVTOOLS_HOOK__: { mark(element: unknown): void }
      }
    ).__BENOS_DEVTOOLS_HOOK__.mark(document.querySelector('button.increment')),
  )
  await sidebar.evaluate(() =>
    window.dispatchEvent(new Event('benos-devtools-selection')),
  )
  await expect(
    sidebar.getByRole('region', { name: 'Component' }),
  ).toContainText('Counter')
  const bindings = sidebar.getByRole('region', { name: 'Bindings' })
  await expect(bindings).toContainText('click')
  await expect(bindings).toContainText('count')
  await sidebar.close()
  await panel.close()
  await page.close()
})

test('records a click in the Recorder tab and explains the update', async () => {
  const { page, tabId } = await open(app)
  await expect(page.locator('button.increment')).toHaveText('Count: 0')
  const panel = await panelFor(tabId)
  await expect(treeItem(panel, 'App')).toBeVisible()
  // Record bindings from load, so the update is named by its element.
  const loaded = page.waitForEvent('load')
  await panel
    .getByRole('note')
    .getByRole('button', { name: 'Reload and record bindings' })
    .click()
  await loaded
  await expect(page.locator('button.increment')).toHaveText('Count: 0')
  await expect(treeItem(panel, 'App')).toBeVisible()
  await expect(panel.getByRole('note')).toHaveCount(0)
  await panel.getByRole('tab', { name: 'Recorder' }).click()
  await panel.getByRole('button', { name: 'Start recording' }).click()
  await expect(
    panel.getByRole('button', { name: 'Stop recording' }),
  ).toBeVisible()
  await page.locator('button.increment').click()
  await expect(page.locator('button.increment')).toHaveText('Count: 1')
  const row = panel.locator('.flush-row', { hasText: 'click on <button>' })
  await expect(row).toBeVisible()
  await row.click()
  await expect(panel.locator('.flush-view h2')).toContainText('Flush #')
  await panel
    .locator('.update-row')
    .filter({ hasText: '<button>' })
    .getByRole('button')
    .first()
    .click()
  const why = panel.getByRole('region', { name: 'Why did this update?' })
  await expect(why).toContainText('written count, version 0 → 1')
  await expect(why).toContainText('in click on <button>')
  await panel.getByRole('button', { name: 'Stop recording' }).click()
  await panel.close()
  await page.close()
})

test('profiles a flush, travels through its writes, and finds a leaked root', async () => {
  const { page, tabId } = await open(
    `${origin}/tests/browser/devtools-leak-fixture.html`,
  )
  const button = page.locator('button.increment')
  await expect(button).toHaveText('Count: 0')
  const panel = await panelFor(tabId)
  await expect(treeItem(panel, 'App')).toBeVisible()
  await panel.getByRole('tab', { name: 'Recorder' }).click()
  await panel.getByRole('button', { name: 'Start recording' }).click()
  await expect(
    panel.getByRole('button', { name: 'Stop recording' }),
  ).toBeVisible()
  for (const expected of ['Count: 1', 'Count: 2', 'Count: 3']) {
    await button.click()
    await expect(button).toHaveText(expected)
  }
  // The profiler: a flush's flame chart.
  const row = panel.locator('.flush-row', { hasText: 'click on <button>' })
  await expect(row).toHaveCount(3)
  await row.first().click()
  const chart = panel.getByRole('region', { name: 'Flame chart' })
  await expect(chart.locator('.flame-bar').first()).toBeVisible()
  // Time travel: back to the first write, then to the present.
  await panel.getByRole('button', { name: 'Time travel' }).click()
  const label = panel.locator('.travel-label')
  await expect(label).toContainText('After write 3 of 3')
  await panel.getByRole('button', { name: 'Previous write' }).click()
  await panel.getByRole('button', { name: 'Previous write' }).click()
  await expect(label).toContainText('After write 1 of 3')
  await panel.getByRole('button', { name: 'Put the page here' }).click()
  await panel.getByRole('button', { name: 'Write', exact: true }).click()
  await expect(button).toHaveText('Count: 1')
  await expect(page.locator('p.double')).toHaveText('Double: 2')
  await expect(panel.locator('.travel-notice')).toContainText('after write #')
  await panel
    .locator('.travel-notice')
    .getByRole('button', { name: 'Back to present' })
    .click()
  await expect(button).toHaveText('Count: 3')
  // Leaks: hiding the ticker leaves its root subscribed.
  await panel.getByRole('tab', { name: 'Leaks' }).click()
  const outlived = panel.getByRole('region', {
    name: 'Roots that outlived their owner',
  })
  await expect(outlived).toContainText('Outlived their owner 0')
  await page.locator('button.hide').click()
  await expect(page.locator('p.ticker')).toHaveCount(0)
  await panel.getByRole('button', { name: 'Scan' }).click()
  await expect(outlived).toContainText('createRoot in Ticker')
  await expect(outlived).toContainText('first: effect follow')
  await panel.close()
  await page.close()
})

const dashboard = 'http://127.0.0.1:4174'

test('shows the router, query, forms, and async panels on the dashboard', async () => {
  const { page, tabId } = await open(`${dashboard}/projects/signals`)
  await expect(
    page.getByText('Project ID: signals', { exact: true }),
  ).toBeVisible()
  const panel = await panelFor(tabId)
  await expect(treeItem(panel, 'render')).toBeVisible()

  await panel.getByRole('tab', { name: 'Router' }).click()
  const router = panel.locator('[data-module="router"]')
  await expect(router.locator('.badge').first()).toHaveText('idle')
  await expect(router).toContainText('/projects/signals')

  await panel.getByRole('tab', { name: 'Query' }).click()
  const query = panel.locator('[data-module="query"]')
  await expect(query).toContainText('query cache')
  await expect(query).toContainText('"signals"')

  await panel.getByRole('tab', { name: 'Forms' }).click()
  const forms = panel.locator('[data-module="forms"]')
  await expect(forms.locator('.module-node.depth-0').first()).toContainText(
    'Form',
  )
  await expect(forms).toContainText('owner')

  await panel.getByRole('tab', { name: 'Async' }).click()
  await expect(panel.locator('[data-module="async"]')).toContainText(
    'Suspense boundaries',
  )

  // A navigation in the app updates the open Router panel.
  await panel.getByRole('tab', { name: 'Router' }).click()
  await page.getByRole('link', { name: 'All projects', exact: true }).click()
  await expect(page).toHaveURL(`${dashboard}/projects`)
  await expect(router).not.toContainText('/projects/signals')
  await panel.close()
  await page.close()
})

test('shows a hydrated page in the Server panel', async () => {
  const { page, tabId } = await open(
    `${origin}/tests/browser/hydrate-fixture.html`,
  )
  await page.waitForFunction(() => Boolean(window.__benosHydrate))
  await page.evaluate(() => window.__benosHydrate.serve('basic'))
  await page.evaluate(() => window.__benosHydrate.run('basic'))
  const panel = await panelFor(tabId)
  await panel.getByRole('tab', { name: 'Server' }).click()
  const server = panel.locator('[data-module="hydration"]')
  await expect(server).toContainText('Hydration of <main#server>')
  await expect(server.locator('.badge').first()).toHaveText('hydrated')
  await panel.close()
  await page.close()
})

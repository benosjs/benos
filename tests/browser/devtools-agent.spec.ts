import { expect, test, type Page } from '@playwright/test'

// The in-page agent in every engine, against real layout, without the
// extension (devtools-extension.spec.ts loads the extension in Chromium).
const url = '/tests/browser/devtools-agent-fixture.html'

type Summary = { id: string; name: string }

async function request<T>(
  page: Page,
  method: string,
  params?: unknown,
): Promise<T> {
  return page.evaluate(
    ([name, value]) => window.__devtools.request(name, value),
    [method, params] as const,
  ) as Promise<T>
}

async function ownerNamed(page: Page, name: string): Promise<string> {
  const visit = async (id: string): Promise<string | undefined> => {
    const { children } = await request<{ children: Summary[] }>(
      page,
      'tree.children',
      { owner: id, limit: 1000 },
    )
    for (const child of children) {
      if (child.name === name) return child.id
      const found = await visit(child.id)
      if (found) return found
    }
    return undefined
  }
  for (const root of await request<Summary[]>(page, 'tree.roots')) {
    const found = await visit(root.id)
    if (found) return found
  }
  throw new Error(`No owner named ${name}`)
}

test.beforeEach(async ({ page }) => {
  await page.goto(url)
  await expect(page.locator('button.increment')).toHaveText('Count: 0')
  await page.evaluate(() => window.__devtools.connect())
})

test('lists the owner tree with components and control flow', async ({
  page,
}) => {
  const app = await ownerNamed(page, 'App')
  const { children } = await request<{ children: Summary[] }>(
    page,
    'tree.children',
    {
      owner: app,
    },
  )
  expect(children.map((child) => child.name)).toEqual(['Counter', 'For'])
  const list = await ownerNamed(page, 'For')
  const items = await request<{ total: number }>(page, 'tree.children', {
    owner: list,
  })
  expect(items.total).toBe(3)
})

test('outlines an owner on the page, outside the app', async ({ page }) => {
  const counter = await ownerNamed(page, 'Counter')
  const shown = await request<{ shown: number }>(page, 'highlight', {
    owner: counter,
  })
  expect(shown.shown).toBeGreaterThan(0)
  const placement = await page.evaluate(() => {
    const host = document.querySelector('[data-benos-devtools-overlay]')
    return {
      exists: host !== null,
      inBody: host !== null && document.body.contains(host),
      parent: host?.parentElement?.localName,
    }
  })
  expect(placement).toEqual({ exists: true, inBody: false, parent: 'html' })
  await request(page, 'highlight', {})
})

test('picks an element without the app seeing the click', async ({ page }) => {
  // Bindings recorded from load, so the button's bindings are known.
  await page.goto(`${url}?bindings=load`)
  await expect(page.locator('button.increment')).toHaveText('Count: 0')
  await page.evaluate(() => window.__devtools.connect())
  await request(page, 'pick.start')
  const button = page.locator('button.increment')
  await button.hover()
  await button.click()
  await expect(button).toHaveText('Count: 0')
  const events = await page.evaluate(() => window.__devtools.events())
  const picked = events.find((event) => event.name === 'picked')?.data as {
    owner: string
    element: string
    bindings: Array<{ kind: string }>
  }
  expect(picked.owner).toBe(await ownerNamed(page, 'Counter'))
  expect(picked.element).toBe('<button>')
  expect(picked.bindings.map((binding) => binding.kind).sort()).toEqual([
    'child',
    'event',
  ])
  expect(events.at(-1)?.name).toBe('pick.stopped')
  await button.click()
  await expect(button).toHaveText('Count: 1')
})

test('picks an element created before the connection, with no bindings', async ({
  page,
}) => {
  await request(page, 'pick.start')
  await page.locator('p.double').click()
  const events = await page.evaluate(() => window.__devtools.events())
  const picked = events.find((event) => event.name === 'picked')?.data as {
    owner: string
    bindings: unknown[]
  }
  // Found through the component's DOM range instead.
  expect(picked.owner).toBe(await ownerNamed(page, 'Counter'))
  expect(picked.bindings).toEqual([])
})

test('reports a watched signal after a click', async ({ page }) => {
  const counter = await ownerNamed(page, 'Counter')
  const details = await request<{
    signals: Array<{ id: string; name: string }>
  }>(page, 'owner.details', { owner: counter })
  const count = details.signals.find((node) => node.name === 'count')
  expect(count).toBeDefined()
  await request(page, 'watch', { nodes: [count?.id] })
  await page.locator('button.increment').click()
  await page.evaluate(() => window.__devtools.drain())
  const events = await page.evaluate(() => window.__devtools.events())
  const values = events.filter((event) => event.name === 'values').at(-1)
    ?.data as Record<string, { value: unknown }>
  expect(values[count?.id ?? '']?.value).toEqual({ t: 'number', v: '1' })
})

test('records a click and follows the text update back to the write', async ({
  page,
  browserName,
}) => {
  // Bindings recorded from load, so every DOM update names its element.
  await page.goto(`${url}?bindings=load`)
  await expect(page.locator('button.increment')).toHaveText('Count: 0')
  await page.evaluate(() => window.__devtools.connect())
  await request(page, 'record.start', { stacks: true, highlight: true })
  await page.locator('button.increment').click()
  await expect(page.locator('button.increment')).toHaveText('Count: 1')
  const { flushes } = await request<{
    flushes: Array<{ id: number; trigger: { text: string }; updates: number }>
  }>(page, 'record.flushes')
  const flush = flushes.find((entry) => entry.trigger.text.startsWith('click'))
  expect(flush?.trigger.text).toBe('click on <button>')
  expect(flush?.updates).toBe(2)
  const details = await request<{
    updates: Array<{ seq: number; node: { binding?: { target: string } } }>
    writes: Array<{ frame?: { url: string; fn?: string } }>
  }>(page, 'record.flush', { flush: flush?.id })
  // The write's first frame outside Benos is the fixture's handler. WebKit
  // implements proper tail calls, so the handler's frame (a tail call to
  // `set`) is not on its stack, and the write has no user frame there.
  const frame = details.writes[0]?.frame
  if (browserName !== 'webkit')
    expect(frame?.url).toMatch(/devtools-fixture\.tsx/)
  const update = details.updates.find(
    (entry) => entry.node.binding?.target === '<button>',
  )
  const why = await request<{
    causes: Array<{ kind: string; node: { name: string }; to: number }>
  }>(page, 'record.chain', { flush: flush?.id, seq: update?.seq })
  expect(why.causes[0]).toMatchObject({
    kind: 'write',
    node: { name: 'count' },
    to: 1,
  })
  // Highlight updates flashed the updated elements in the overlay.
  expect(
    await page.evaluate(
      () => document.querySelector('[data-benos-devtools-overlay]') !== null,
    ),
  ).toBe(true)
  // The frame resolves to the original line through Vite's source map.
  if (browserName === 'webkit') return
  const resolved = await request<{ source: string; line: number } | null>(
    page,
    'source.resolve',
    frame,
  )
  expect(resolved?.source).toMatch(/devtools-fixture\.tsx$/)
  expect(resolved?.line).toBe(14)
})

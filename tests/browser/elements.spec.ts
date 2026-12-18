import { expect, test, type Page } from '@playwright/test'

interface CounterElement extends HTMLElement {
  count: number
  label: string
  open: boolean
  config: { step: number }
}

declare global {
  interface Window {
    __benosElements?: {
      stats: { setups: number; cleanups: number }
      defineLate: () => void
    }
  }
}

async function open(page: Page) {
  await page.goto('/tests/browser/elements-fixture.html')
  await page.waitForFunction(() => Boolean(window.__benosElements))
}

const text = (page: Page, selector = '#declared') =>
  page.evaluate(
    (target) =>
      document.querySelector(target)?.shadowRoot?.querySelector('.text')
        ?.textContent,
    selector,
  )

test('upgrades a declared element and parses typed attributes', async ({
  page,
}) => {
  await open(page)
  expect(await text(page)).toBe('Declared 2 closed 1')
  await page.evaluate(() => {
    const element = document.querySelector('#declared') as CounterElement
    element.setAttribute('open', '')
    element.setAttribute('config', '{"step":5}')
    element.setAttribute('count', '3')
  })
  expect(await text(page)).toBe('Declared 3 open 5')
  expect(
    await page.evaluate(() => {
      const element = document.querySelector('#declared') as CounterElement
      return [element.count, element.open, element.config.step]
    }),
  ).toEqual([3, true, 5])
})

test('reflects property writes to attributes', async ({ page }) => {
  await open(page)
  const attributes = await page.evaluate(() => {
    const element = document.querySelector('#declared') as CounterElement
    element.count = 7
    element.open = true
    const first = [element.getAttribute('count'), element.getAttribute('open')]
    element.open = false
    element.label = 'Unreflected'
    return [
      ...first,
      element.hasAttribute('open'),
      element.getAttribute('label'),
    ]
  })
  expect(attributes).toEqual(['7', '', false, 'Declared'])
  expect(await text(page)).toBe('Unreflected 7 closed 1')
})

test('projects light DOM children, applies styles and dispatches host events', async ({
  page,
}) => {
  await open(page)
  const projected = await page.evaluate(() => {
    const slot = document
      .querySelector('#declared')
      ?.shadowRoot?.querySelector('.slot > slot') as HTMLSlotElement | null
    return slot
      ?.assignedNodes({ flatten: true })
      .map((node) => node.textContent?.trim())
      .filter(Boolean)
  })
  expect(projected).toEqual(['light child'])
  const color = await page.evaluate(() => {
    const counter = document
      .querySelector('#declared')
      ?.shadowRoot?.querySelector('.counter')
    return counter ? getComputedStyle(counter).color : null
  })
  expect(color).toBe('rgb(1, 2, 3)')
  await page.evaluate(() => {
    const element = document.querySelector('#declared') as CounterElement
    element.addEventListener('increment', (event) => {
      element.count = (event as CustomEvent<number>).detail
    })
  })
  await page.locator('#declared button').click()
  await page.locator('#declared button').click()
  expect(await text(page)).toBe('Declared 4 closed 1')
})

test('keeps state across a move and disposes after removal', async ({
  page,
}) => {
  await open(page)
  const result = await page.evaluate(async () => {
    const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
    const stats = window.__benosElements?.stats
    if (!stats) throw new Error('Missing fixture')
    const element = document.querySelector('#declared') as CounterElement
    const start = stats.setups
    const section = document.createElement('section')
    document.body.append(section)
    section.append(element)
    await tick()
    const moved = [stats.setups - start, stats.cleanups]
    element.remove()
    await tick()
    const removed = [stats.setups - start, stats.cleanups]
    element.count = 11
    section.append(element)
    const reinserted = [stats.setups - start, stats.cleanups]
    const counters =
      element.shadowRoot?.querySelectorAll('.counter').length ?? 0
    return { moved, removed, reinserted, counters }
  })
  expect(result).toEqual({
    moved: [0, 0],
    removed: [0, 1],
    reinserted: [1, 1],
    counters: 1,
  })
  expect(await text(page, 'section > x-counter')).toBe('Declared 11 closed 1')
})

test('renders into light DOM and delegates events there', async ({ page }) => {
  await open(page)
  await page.evaluate(() => {
    const element = document.createElement('x-light') as HTMLElement & {
      name: string
    }
    element.name = 'Benos'
    document.body.append(element)
  })
  await expect(page.locator('x-light > p.light')).toContainText('Hello Benos')
  await page.locator('x-light button').click()
  await expect(page.locator('x-light button')).toHaveText('clicked')
})

test('upgrades properties set before the definition', async ({ page }) => {
  await open(page)
  const result = await page.evaluate(() => {
    const early = document.createElement('x-late') as HTMLElement & {
      value: number
    }
    early.value = 9
    document.body.append(early)
    window.__benosElements?.defineLate()
    const first = [
      early.querySelector('b')?.textContent,
      early.getAttribute('value'),
    ]
    early.value = 10
    return [...first, early.querySelector('b')?.textContent]
  })
  expect(result).toEqual(['9', '9', '10'])
})

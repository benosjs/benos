import { expect, test, type Page } from '@playwright/test'
import {
  expectNoAxeViolations,
  renderFixture,
  themeDirections,
} from './catalog-helpers.js'
import type { Direction, Theme } from './catalog-helpers.js'

const names = [
  'sidebar',
  'resizable',
  'carousel',
  'menubar',
  'navigation-menu',
  'chart',
  'item',
  'typography',
] as const
type Name = (typeof names)[number]

const refIds: Record<Name, string> = {
  sidebar: 'batch-sidebar',
  resizable: 'batch-resizable',
  carousel: 'batch-carousel',
  menubar: 'batch-menubar',
  'navigation-menu': 'batch-navigation',
  chart: 'batch-chart',
  item: 'batch-item',
  typography: 'batch-prose',
}

function show(
  page: Page,
  name: Name,
  theme: Theme = 'light',
  direction: Direction = 'ltr',
) {
  return renderFixture(
    page,
    '/tests/browser/batch9-fixture.html',
    '__benosBatchNine',
    name,
    theme,
    direction,
  )
}

const events = (page: Page) =>
  page.evaluate(() => window.__benosBatchNine.events())

for (const name of names) {
  test(name + ': axe in light, dark, and RTL', async ({ page }) => {
    for (const [theme, direction] of themeDirections) {
      await show(page, name, theme, direction)
      await expectNoAxeViolations(page)
    }
  })

  test(name + ': callback ref runs once', async ({ page }) => {
    await show(page, name)
    await expect
      .poll(() => page.evaluate(() => window.__benosBatchNine.refId()))
      .toBe(refIds[name])
    expect(await page.evaluate(() => window.__benosBatchNine.refCount())).toBe(
      1,
    )
  })
}

test('sidebar: axe with the rail collapsed and a group closed', async ({
  page,
}) => {
  for (const [theme, direction] of themeDirections) {
    await show(page, 'sidebar', theme, direction)
    await page.getByRole('button', { name: 'Settings' }).click()
    await expect(page.locator('#batch-sidebar-group-1-list')).toBeHidden()
    await expectNoAxeViolations(page)
    await page.getByRole('button', { name: 'Sidebar', exact: true }).click()
    await expect(page.locator('#batch-sidebar')).toHaveAttribute(
      'data-state',
      'collapsed',
    )
    await expectNoAxeViolations(page)
  }
})

test('sidebar: landmark, current page, collapse toggle, and names in the rail', async ({
  page,
}) => {
  await show(page, 'sidebar')
  const nav = page.getByRole('navigation', { name: 'Workspace' })
  await expect(nav.locator('[aria-current="page"]')).toHaveText(/Dashboard/)
  await expect(nav.getByRole('list', { name: 'Overview' })).toBeVisible()
  const toggle = nav.getByRole('button', { name: 'Sidebar' })
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(toggle).toHaveAttribute('aria-controls', 'batch-sidebar-content')
  const wide = (await nav.boundingBox())?.width ?? 0
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect
    .poll(async () => (await nav.boundingBox())?.width ?? 0)
    .toBeLessThan(wide / 2)
  expect(await events(page)).toEqual(['collapsed:true'])
  // Labels are visually hidden but remain the accessible names.
  await expect(nav.getByRole('link', { name: 'Inbox' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Inbox' })).toHaveAttribute(
    'title',
    'Inbox',
  )
  // Collapsible groups stay open in the rail so every icon is reachable.
  await expect(nav.getByRole('link', { name: 'Billing' })).toBeVisible()
  await nav.getByRole('button', { name: 'New report' }).click()
  expect(await events(page)).toEqual(['collapsed:true', 'select:report'])
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
})

test('sidebar: group disclosure and inline-start placement in LTR and RTL', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'sidebar', 'light', direction)
    const group = page.getByRole('button', { name: 'Settings' })
    await expect(group).toHaveAttribute('aria-expanded', 'true')
    await expect(group).toHaveAttribute(
      'aria-controls',
      'batch-sidebar-group-1-list',
    )
    await group.click()
    await expect(group).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByRole('link', { name: 'Billing' })).toBeHidden()
    await group.click()
    await expect(page.getByRole('link', { name: 'Billing' })).toBeVisible()
    const side = await page.locator('#batch-sidebar').boundingBox()
    const main = await page.locator('#batch-main').boundingBox()
    if (direction === 'ltr') expect(side?.x ?? 0).toBeLessThan(main?.x ?? 0)
    else expect(side?.x ?? 0).toBeGreaterThan(main?.x ?? 0)
  }
})

test('resizable: separator semantics', async ({ page }) => {
  await show(page, 'resizable')
  const separators = page.locator('#batch-resizable > [role="separator"]')
  await expect(separators).toHaveCount(2)
  const first = separators.first()
  await expect(first).toHaveAttribute('aria-orientation', 'vertical')
  await expect(first).toHaveAttribute('aria-controls', 'batch-panel-files')
  await expect(first).toHaveAttribute('aria-valuenow', '30')
  await expect(first).toHaveAttribute('aria-valuemin', '10')
  // Files and Editor share 80%; Editor keeps at least 20%.
  await expect(first).toHaveAttribute('aria-valuemax', '60')
  await expect(first).toHaveAttribute('tabindex', '0')
  await expect(first).toHaveAccessibleName('Files')
  await expect(
    page.locator('#batch-resizable-vertical > [role="separator"]'),
  ).toHaveAttribute('aria-orientation', 'horizontal')
})

test('resizable: keyboard in LTR and RTL, Home, End, and Enter', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'resizable', 'light', direction)
    const separator = page.getByRole('separator', { name: 'Files' })
    await separator.focus()
    const grow = direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft'
    const shrink = direction === 'ltr' ? 'ArrowLeft' : 'ArrowRight'
    await page.keyboard.press(grow)
    await expect(separator).toHaveAttribute('aria-valuenow', '35')
    expect(await events(page)).toEqual(['layout:35,45,20'])
    await page.keyboard.press(shrink)
    await page.keyboard.press(shrink)
    await expect(separator).toHaveAttribute('aria-valuenow', '25')
    await page.keyboard.press('End')
    await expect(separator).toHaveAttribute('aria-valuenow', '60')
    await page.keyboard.press('Home')
    await expect(separator).toHaveAttribute('aria-valuenow', '10')
    await page.keyboard.press('End')
    await page.keyboard.press('Enter')
    await expect(separator).toHaveAttribute('aria-valuenow', '10')
    await page.keyboard.press('Enter')
    await expect(separator).toHaveAttribute('aria-valuenow', '60')
    const files = await page.locator('#batch-panel-files').boundingBox()
    const group = await page.locator('#batch-resizable').boundingBox()
    expect((files?.width ?? 0) / (group?.width ?? 1)).toBeGreaterThan(0.55)
    if (direction === 'rtl') {
      // The first panel sits on the right in RTL.
      expect(
        Math.abs(
          (files?.x ?? 0) +
            (files?.width ?? 0) -
            ((group?.x ?? 0) + (group?.width ?? 0)),
        ),
      ).toBeLessThan(2)
    }
  }
  await show(page, 'resizable')
  const vertical = page.getByRole('separator', { name: 'Top' })
  await vertical.focus()
  await page.keyboard.press('ArrowDown')
  await expect(vertical).toHaveAttribute('aria-valuenow', '55')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(vertical).toHaveAttribute('aria-valuenow', '45')
})

test('resizable: pointer drag in LTR and RTL', async ({ page }) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'resizable', 'light', direction)
    const separator = page.getByRole('separator', { name: 'Files' })
    const box = await separator.boundingBox()
    if (!box) throw new Error('separator has no box')
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    const toward = direction === 'ltr' ? 60 : -60
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + toward / 2, y)
    await page.mouse.move(x + toward, y)
    await page.mouse.up()
    await expect(separator).toBeFocused()
    await expect
      .poll(async () => Number(await separator.getAttribute('aria-valuenow')))
      .toBeGreaterThan(36)
  }
})

test('carousel: roles, labels, and hidden slides', async ({ page }) => {
  await show(page, 'carousel')
  const carousel = page.locator('#batch-carousel')
  await expect(carousel).toHaveAttribute('aria-roledescription', 'carousel')
  await expect(page.getByRole('region', { name: 'Featured' })).toBeVisible()
  const slides = carousel.locator('[aria-roledescription="slide"]')
  await expect(slides).toHaveCount(3)
  await expect(slides.nth(0)).toHaveAttribute('role', 'group')
  await expect(slides.nth(0)).toHaveAttribute('aria-label', '1 of 3')
  await expect(slides.nth(0)).not.toHaveAttribute('inert', /.*/)
  await expect(slides.nth(1)).toHaveAttribute('inert', /.*/)
  const previous = page.getByRole('button', { name: 'Previous slide' })
  const next = page.getByRole('button', { name: 'Next slide' })
  await expect(previous).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByRole('button', { name: 'Slide 1' })).toHaveAttribute(
    'aria-current',
    'true',
  )
  await next.click()
  await expect(slides.nth(1)).not.toHaveAttribute('inert', /.*/)
  await next.click()
  await expect(slides.nth(2)).not.toHaveAttribute('inert', /.*/)
  await expect(slides.nth(0)).toHaveAttribute('inert', /.*/)
  await expect(next).toHaveAttribute('aria-disabled', 'true')
  // aria-disabled keeps the button focusable; activating it does nothing.
  await next.click({ force: true })
  await expect(page.getByRole('button', { name: 'Slide 3' })).toHaveAttribute(
    'aria-current',
    'true',
  )
  expect(await events(page)).toEqual(['index:1', 'index:2'])
  await page.getByRole('button', { name: 'Slide 1' }).click()
  await expect(slides.nth(0)).not.toHaveAttribute('inert', /.*/)
  await expect(previous).toHaveAttribute('aria-disabled', 'true')
})

test('carousel: arrow keys and scrolling follow the reading direction', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'carousel', 'light', direction)
    const slides = page.locator(
      '#batch-carousel [aria-roledescription="slide"]',
    )
    await page.getByRole('button', { name: 'Next slide' }).focus()
    const forward = direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft'
    const backward = direction === 'ltr' ? 'ArrowLeft' : 'ArrowRight'
    await page.keyboard.press(forward)
    await expect(slides.nth(1)).not.toHaveAttribute('inert', /.*/)
    await page.keyboard.press(forward)
    await expect(slides.nth(2)).not.toHaveAttribute('inert', /.*/)
    // The active slide scrolls into the viewport.
    await expect
      .poll(async () => {
        const viewport = await page
          .locator('#batch-carousel .benos-carousel__viewport')
          .boundingBox()
        const slide = await slides.nth(2).boundingBox()
        return Math.abs((slide?.x ?? 0) - (viewport?.x ?? 0))
      })
      .toBeLessThan(2)
    await page.keyboard.press(backward)
    await expect(slides.nth(1)).not.toHaveAttribute('inert', /.*/)
    const arrow = page.locator(
      '#batch-carousel .benos-carousel__button--next .benos-carousel__arrow',
    )
    const transform = await arrow.evaluate(
      (element) => getComputedStyle(element).transform,
    )
    expect(transform === 'none').toBe(direction === 'ltr')
  }
})

test('menubar: axe with each menu open in light, dark, and RTL', async ({
  page,
}) => {
  for (const [theme, direction] of themeDirections) {
    await show(page, 'menubar', theme, direction)
    await page.getByRole('menuitem', { name: 'File', exact: true }).click()
    await expect(page.getByRole('menu', { name: 'File' })).toBeVisible()
    await expectNoAxeViolations(page)
    await page.getByRole('menuitem', { name: 'Edit', exact: true }).click()
    await expect(page.getByRole('menu', { name: 'Edit' })).toBeVisible()
    await expectNoAxeViolations(page)
  }
})

test('menubar: roles and roving focus between menubar items', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'menubar', 'light', direction)
    const bar = page.getByRole('menubar', { name: 'Editor' })
    const file = bar.getByRole('menuitem', { name: 'File', exact: true })
    const edit = bar.getByRole('menuitem', { name: 'Edit', exact: true })
    const view = bar.getByRole('menuitem', { name: 'View', exact: true })
    await expect(file).toHaveAttribute('tabindex', '0')
    await expect(edit).toHaveAttribute('tabindex', '-1')
    await expect(file).toHaveAttribute('aria-haspopup', 'menu')
    await expect(file).toHaveAttribute('aria-expanded', 'false')
    await page.locator('#batch-before').focus()
    await page.keyboard.press('Tab')
    await expect(file).toBeFocused()
    const next = direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft'
    const previous = direction === 'ltr' ? 'ArrowLeft' : 'ArrowRight'
    await page.keyboard.press(next)
    await expect(edit).toBeFocused()
    await expect(edit).toHaveAttribute('tabindex', '0')
    await page.keyboard.press(previous)
    await page.keyboard.press(previous)
    await expect(view).toBeFocused()
    await page.keyboard.press('Home')
    await expect(file).toBeFocused()
    await page.keyboard.press('End')
    await expect(view).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.locator('#batch-after')).toBeFocused()
  }
})

test('menubar: open, navigate, switch, select, and close menus', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'menubar', 'light', direction)
    const file = page.getByRole('menuitem', { name: 'File', exact: true })
    const edit = page.getByRole('menuitem', { name: 'Edit', exact: true })
    const fileMenu = page.getByRole('menu', { name: 'File' })
    await file.focus()
    await page.keyboard.press('ArrowDown')
    await expect(fileMenu).toBeVisible()
    await expect(file).toHaveAttribute('aria-expanded', 'true')
    await expect(
      fileMenu.getByRole('menuitem', { name: 'New file' }),
    ).toBeFocused()
    await expect(
      fileMenu.getByRole('menuitem', { name: 'New file' }),
    ).toHaveAttribute('aria-keyshortcuts', 'Ctrl+N')
    await page.keyboard.press('ArrowDown')
    await expect(fileMenu.getByRole('menuitem', { name: 'Open' })).toBeFocused()
    await page.keyboard.press('End')
    await expect(fileMenu.getByRole('menuitem', { name: 'Save' })).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(
      fileMenu.getByRole('menuitem', { name: 'New file' }),
    ).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(fileMenu.getByRole('menuitem', { name: 'Save' })).toBeFocused()
    await page.keyboard.press('p')
    await expect(
      fileMenu.getByRole('menuitem', { name: 'Print' }),
    ).toBeFocused()
    await expect(
      fileMenu.getByRole('menuitem', { name: 'Print' }),
    ).toHaveAttribute('aria-disabled', 'true')
    await page.keyboard.press('Enter')
    await expect(fileMenu).toBeVisible()
    expect(await events(page)).toEqual([])
    // Right arrow (left in RTL) moves to the next menu and opens it.
    await page.keyboard.press(direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft')
    const editMenu = page.getByRole('menu', { name: 'Edit' })
    await expect(editMenu).toBeVisible()
    await expect(fileMenu).toBeHidden()
    await expect(editMenu.getByRole('menuitem', { name: 'Undo' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(editMenu).toBeHidden()
    await expect(edit).toBeFocused()
    await expect(edit).toHaveAttribute('aria-expanded', 'false')
    await page.keyboard.press('ArrowUp')
    await expect(editMenu.getByRole('menuitem', { name: 'Redo' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(editMenu).toBeHidden()
    await expect(edit).toBeFocused()
    expect(await events(page)).toEqual(['select:edit:redo'])
    await page.keyboard.press('Space')
    await expect(editMenu.getByRole('menuitem', { name: 'Undo' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(editMenu).toBeHidden()
    await expect(page.locator('#batch-after')).toBeFocused()
  }
})

test('menubar: pointer opens, hover switches, outside click closes', async ({
  page,
}) => {
  await show(page, 'menubar')
  await page.getByRole('menuitem', { name: 'File', exact: true }).click()
  await expect(page.getByRole('menu', { name: 'File' })).toBeVisible()
  await page.getByRole('menuitem', { name: 'View', exact: true }).hover()
  await expect(page.getByRole('menu', { name: 'View' })).toBeVisible()
  await expect(page.getByRole('menu', { name: 'File' })).toBeHidden()
  await page.getByRole('menuitem', { name: 'Zoom in' }).click()
  await expect(page.getByRole('menu', { name: 'View' })).toBeHidden()
  expect(await events(page)).toEqual(['select:View:zoom'])
  await page.getByRole('menuitem', { name: 'File', exact: true }).click()
  await page.mouse.click(5, 300)
  await expect(page.getByRole('menu', { name: 'File' })).toBeHidden()
})

test('navigation-menu: axe with a panel open in light, dark, and RTL', async ({
  page,
}) => {
  for (const [theme, direction] of themeDirections) {
    await show(page, 'navigation-menu', theme, direction)
    await page.getByRole('button', { name: 'Products' }).click()
    await expect(page.getByRole('link', { name: /Analytics/ })).toBeVisible()
    await expectNoAxeViolations(page)
  }
})

test('navigation-menu: disclosure buttons, one panel at a time, Escape returns focus', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'navigation-menu', 'light', direction)
    const nav = page.getByRole('navigation', { name: 'Site' })
    await expect(nav.getByRole('menu')).toHaveCount(0)
    const products = nav.getByRole('button', { name: 'Products' })
    const resources = nav.getByRole('button', { name: 'Resources' })
    await expect(products).toHaveAttribute('aria-expanded', 'false')
    await expect(products).toHaveAttribute(
      'aria-controls',
      'batch-navigation-panel-0',
    )
    await products.focus()
    await page.keyboard.press('Enter')
    await expect(products).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('#batch-navigation-panel-0')).toBeVisible()
    await expect(nav.getByRole('link', { name: /Automation/ })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await resources.click()
    await expect(products).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('#batch-navigation-panel-0')).toBeHidden()
    await expect(page.locator('#batch-navigation-panel-1')).toBeVisible()
    await nav.getByRole('link', { name: /Guides/ }).focus()
    await page.keyboard.press('Escape')
    await expect(page.locator('#batch-navigation-panel-1')).toBeHidden()
    await expect(resources).toBeFocused()
    await page.keyboard.press('Space')
    await expect(resources).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Space')
    await expect(resources).toHaveAttribute('aria-expanded', 'false')
    const side = direction === 'ltr' ? 'left' : 'right'
    await products.click()
    const panel = await page.locator('#batch-navigation-panel-0').boundingBox()
    const button = await products.boundingBox()
    const edge = (box: typeof panel) =>
      side === 'left' ? (box?.x ?? 0) : (box?.x ?? 0) + (box?.width ?? 0)
    expect(Math.abs(edge(panel) - edge(button))).toBeLessThan(2)
  }
})

test('navigation-menu: closes when focus leaves and on outside click', async ({
  page,
}) => {
  await show(page, 'navigation-menu')
  const products = page.getByRole('button', { name: 'Products' })
  await products.click()
  await page.getByRole('link', { name: /Analytics/ }).focus()
  await page.locator('#batch-after').focus()
  await expect(products).toHaveAttribute('aria-expanded', 'false')
  await products.click()
  await expect(products).toHaveAttribute('aria-expanded', 'true')
  await page.mouse.click(5, 400)
  await expect(products).toHaveAttribute('aria-expanded', 'false')
})

test('chart: axe with the data table shown', async ({ page }) => {
  for (const [theme, direction] of themeDirections) {
    await show(page, 'chart', theme, direction)
    await page.evaluate(() => window.__benosBatchNine.setShowTable(true))
    await expect(
      page.locator('#batch-chart .benos-chart__table-wrap'),
    ).not.toHaveClass(/visually-hidden/)
    await expectNoAxeViolations(page)
  }
})

test('chart: image name and description, data table, and marks', async ({
  page,
}) => {
  await show(page, 'chart')
  const image = page.getByRole('img', { name: 'Revenue and costs' })
  await expect(image).toBeVisible()
  await expect(image).toHaveAccessibleDescription(
    /Bar chart of Revenue, Costs across 4 values of Month/,
  )
  await expect(
    page.getByRole('img', { name: 'Revenue trend' }),
  ).toHaveAccessibleDescription(
    'Revenue grew from 40 in January to 70 in April.',
  )
  const table = page.getByRole('table', { name: 'Revenue and costs' })
  await expect(table.getByRole('columnheader')).toHaveText([
    'Month',
    'Revenue',
    'Costs',
  ])
  await expect(table.getByRole('rowheader')).toHaveText([
    'Jan',
    'Feb',
    'Mar',
    'Apr',
  ])
  await expect(table.getByRole('cell').first()).toHaveText('40')
  const wrap = page.locator('#batch-chart .benos-chart__table-wrap')
  expect((await wrap.boundingBox())?.width ?? 0).toBeLessThanOrEqual(1)
  await page.evaluate(() => window.__benosBatchNine.setShowTable(true))
  await expect
    .poll(async () => (await wrap.boundingBox())?.width ?? 0)
    .toBeGreaterThan(100)
  await expect(page.locator('#batch-chart .benos-chart__bar')).toHaveCount(8)
  await expect(page.locator('#batch-chart-line polyline')).toHaveCount(1)
  await expect(page.locator('#batch-chart-line circle')).toHaveCount(4)
  await expect(page.locator('#batch-chart-area polygon')).toHaveCount(1)
  await expect(page.locator('#batch-chart .benos-chart__legend li')).toHaveText(
    ['Revenue', 'Costs'],
  )
  // Taller values draw taller bars: April revenue (70) beats January (40).
  const heights = await page
    .locator('#batch-chart .benos-chart__bar')
    .evaluateAll((bars) =>
      bars.map((bar) => Number(bar.getAttribute('height'))),
    )
  expect(heights[6] ?? 0).toBeGreaterThan(heights[0] ?? 0)
})

test('chart: x axis mirrors in RTL unless mirror is off', async ({ page }) => {
  const order = (id: string) =>
    page
      .locator(id + ' .benos-chart__tick--x')
      .evaluateAll((ticks) =>
        ticks.map((tick) => tick.getBoundingClientRect().left),
      )
  await show(page, 'chart', 'light', 'ltr')
  const ltr = await order('#batch-chart')
  expect(ltr[0] ?? 0).toBeLessThan(ltr[3] ?? 0)
  await show(page, 'chart', 'light', 'rtl')
  await expect
    .poll(async () => {
      const rtl = await order('#batch-chart')
      return (rtl[0] ?? 0) > (rtl[3] ?? 0)
    })
    .toBe(true)
  const fixed = await order('#batch-chart-area')
  expect(fixed[0] ?? 0).toBeLessThan(fixed[3] ?? 0)
})

test('chart: series colours come from tokens and change in dark mode', async ({
  page,
}) => {
  const fill = () =>
    page
      .locator('#batch-chart .benos-chart__bar')
      .first()
      .evaluate((bar) => getComputedStyle(bar).fill)
  await show(page, 'chart', 'light')
  const light = await fill()
  await show(page, 'chart', 'dark')
  const dark = await fill()
  expect(light).not.toBe(dark)
  expect(light).not.toBe('none')
})

test('item: list semantics, stretched link, and actions outside the link', async ({
  page,
}) => {
  await show(page, 'item')
  const list = page.getByRole('list')
  await expect(list).toHaveCount(1)
  await expect(list.getByRole('listitem')).toHaveCount(2)
  const link = page.getByRole('link', { name: 'Email alerts' })
  await expect(link).toHaveAttribute('href', '#alerts')
  await expect(link.locator('button')).toHaveCount(0)
  await expect(page.locator('#batch-item')).toHaveClass(/benos-item--outline/)
  await expect(page.locator('#batch-item-muted')).toHaveClass(
    /benos-item--muted/,
  )
  // The link covers the item, but the action button stays clickable on top.
  await page.locator('#batch-item-action').click()
  expect(page.url()).not.toContain('#alerts')
  const item = await page.locator('#batch-item').boundingBox()
  await page.mouse.click((item?.x ?? 0) + 10, (item?.y ?? 0) + 10)
  await expect.poll(() => page.url()).toContain('#alerts')
})

test('typography: heading levels, sizes, and logical blockquote border', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'typography', 'light', direction)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Release notes' }),
    ).toBeVisible()
    const small = page.getByRole('heading', { level: 2, name: 'Changes' })
    await expect(small).toHaveClass(/benos-heading--sm/)
    const size = (selector: string) =>
      page
        .locator(selector)
        .evaluate((element) => parseFloat(getComputedStyle(element).fontSize))
    expect(await size('h1')).toBeGreaterThan(await size('#batch-heading-small'))
    await expect(page.locator('#batch-text-inline')).toHaveJSProperty(
      'tagName',
      'SPAN',
    )
    const border = await page.locator('blockquote').evaluate((element) => {
      const style = getComputedStyle(element)
      return { left: style.borderLeftWidth, right: style.borderRightWidth }
    })
    expect(direction === 'ltr' ? border.left : border.right).toBe('3px')
  }
})

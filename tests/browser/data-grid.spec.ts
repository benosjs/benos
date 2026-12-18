import { expect, test, type Page } from '@playwright/test'
import {
  expectNoAxeViolations,
  renderFixture,
  themeDirections,
} from './catalog-helpers.js'
import type { Direction, Theme } from './catalog-helpers.js'

type Name =
  'data-grid' | 'data-grid-large' | 'data-grid-controlled' | 'data-grid-empty'

function show(
  page: Page,
  name: Name,
  theme: Theme = 'light',
  direction: Direction = 'ltr',
) {
  return renderFixture(
    page,
    '/tests/browser/data-grid-fixture.html',
    '__benosDataGrid',
    name,
    theme,
    direction,
  )
}

const events = (page: Page) =>
  page.evaluate(() => window.__benosDataGrid.events())

/** Text of the given column in the rendered body rows, in DOM order. */
const column = (page: Page, gridId: string, index: number) =>
  page
    .locator(
      `#${gridId} .benos-data-grid__body [role="row"] [data-column="${index}"]`,
    )
    .allTextContents()

const focused = (page: Page) =>
  page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null
    const cell = element?.closest<HTMLElement>('[data-column]')
    const row = element?.closest<HTMLElement>('[role="row"]')
    return {
      row: row?.getAttribute('aria-rowindex'),
      column: cell?.dataset.column,
      tag: element?.tagName.toLowerCase(),
    }
  })

for (const name of [
  'data-grid',
  'data-grid-controlled',
  'data-grid-empty',
] as const) {
  test(name + ': axe in light, dark, and RTL', async ({ page }) => {
    for (const [theme, direction] of themeDirections) {
      await show(page, name, theme, direction)
      await expectNoAxeViolations(page)
    }
  })
}

test('data-grid: axe with a scrolled 10k-row grid', async ({ page }) => {
  for (const [theme, direction] of themeDirections) {
    await show(page, 'data-grid-large', theme, direction)
    await page.locator('#grid-large').evaluate((element) => {
      element.scrollTop = 32 * 4000
    })
    await expect(
      page.locator('#grid-large [aria-rowindex="4002"]'),
    ).toBeAttached()
    await expectNoAxeViolations(page)
  }
})

test('data-grid: callback ref runs once', async ({ page }) => {
  await show(page, 'data-grid')
  await expect
    .poll(() => page.evaluate(() => window.__benosDataGrid.refId()))
    .toBe('grid-small')
  expect(await page.evaluate(() => window.__benosDataGrid.refCount())).toBe(1)
})

test('data-grid: grid semantics and sticky header', async ({ page }) => {
  await show(page, 'data-grid')
  const grid = page.getByRole('grid', { name: 'People' })
  await expect(grid).toHaveAttribute('aria-rowcount', '13')
  await expect(grid).toHaveAttribute('aria-colcount', '6')
  await expect(grid).toHaveAttribute('aria-multiselectable', 'true')
  await expect(grid.getByRole('columnheader')).toHaveCount(6)
  const headerRow = grid.locator('.benos-data-grid__row--head')
  await expect(headerRow).toHaveAttribute('aria-rowindex', '1')
  await expect(
    grid.locator('.benos-data-grid__body [role="row"]').first(),
  ).toHaveAttribute('aria-rowindex', '2')
  expect(
    await grid
      .locator('.benos-data-grid__head')
      .evaluate((element) => getComputedStyle(element).position),
  ).toBe('sticky')
  // City is not sortable: plain header, no aria-sort, no button.
  const city = grid.getByRole('columnheader', { name: 'City' })
  await expect(city).not.toHaveAttribute('aria-sort', /.+/)
  await expect(city.getByRole('button')).toHaveCount(0)
  await expect(
    grid.getByRole('columnheader', { name: /Name/ }),
  ).toHaveAttribute('aria-sort', 'none')
  // Custom cell renderer.
  await expect(
    grid.locator('[aria-rowindex="2"] [data-column="5"] strong'),
  ).toHaveText('0')
  await expect(
    grid.locator('[aria-rowindex="7"] [data-column="5"] strong'),
  ).toHaveText('n/a')
  // The header stays in view when the body scrolls.
  await grid.evaluate((element) => {
    element.scrollTop = 120
  })
  const headerBox = await headerRow.boundingBox()
  const gridBox = await grid.boundingBox()
  expect(Math.abs((headerBox?.y ?? 0) - (gridBox?.y ?? 0))).toBeLessThan(3)
})

test('data-grid: sorting by mouse cycles and is stable', async ({ page }) => {
  await show(page, 'data-grid')
  const grid = page.getByRole('grid', { name: 'People' })
  const age = grid.getByRole('columnheader', { name: /Age/ })
  await age.getByRole('button').click()
  await expect(age).toHaveAttribute('aria-sort', 'ascending')
  const ages = (await column(page, 'grid-small', 4)).map(Number)
  expect(ages).toEqual([...ages].sort((a, b) => a - b))
  // Stable: equal ages keep their original (ID) order.
  const ids = (await column(page, 'grid-small', 1)).map(Number)
  for (let index = 1; index < ages.length; index++) {
    if (ages[index] === ages[index - 1])
      expect(ids[index]).toBeGreaterThan(ids[index - 1] as number)
  }
  await age.getByRole('button').click()
  await expect(age).toHaveAttribute('aria-sort', 'descending')
  const descending = (await column(page, 'grid-small', 4)).map(Number)
  expect(descending).toEqual([...descending].sort((a, b) => b - a))
  await age.getByRole('button').click()
  await expect(age).toHaveAttribute('aria-sort', 'none')
  expect((await column(page, 'grid-small', 1)).slice(0, 3)).toEqual([
    '1',
    '2',
    '3',
  ])
  // Empty values sort last in both directions.
  const score = grid.getByRole('columnheader', { name: /Score/ })
  await score.getByRole('button').click()
  await grid.evaluate((element) => {
    element.scrollTop = element.scrollHeight
  })
  await expect(
    grid.locator('[aria-rowindex="13"] [data-column="5"]'),
  ).toHaveText('n/a')
  await score.getByRole('button').click()
  await expect(
    grid.locator('[aria-rowindex="13"] [data-column="5"]'),
  ).toHaveText('n/a')
  expect(await events(page)).toEqual([
    'sort:age:ascending',
    'sort:age:descending',
    'sort:none',
    'sort:score:ascending',
    'sort:score:descending',
  ])
})

test('data-grid: sorting by keyboard with Enter and Space', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'data-grid', 'light', direction)
    await page.keyboard.press('Tab')
    // Tab enters the grid on the select-all checkbox (header, first column).
    expect(await focused(page)).toEqual({ row: '1', column: '0', tag: 'input' })
    await page.keyboard.press(direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft')
    await page.keyboard.press(direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft')
    expect(await focused(page)).toEqual({
      row: '1',
      column: '2',
      tag: 'button',
    })
    const name = page.getByRole('columnheader', { name: /Name/ })
    await page.keyboard.press('Enter')
    await expect(name).toHaveAttribute('aria-sort', 'ascending')
    await page.keyboard.press('Space')
    await expect(name).toHaveAttribute('aria-sort', 'descending')
    expect(await focused(page)).toEqual({
      row: '1',
      column: '2',
      tag: 'button',
    })
    // Only one element of the grid is in the Tab order.
    expect(await page.locator('#grid-small [tabindex="0"]').count()).toBe(1)
  }
})

test('data-grid: row selection, select all and indeterminate', async ({
  page,
}) => {
  await show(page, 'data-grid')
  const grid = page.getByRole('grid', { name: 'People' })
  const all = grid.getByRole('checkbox', { name: 'Select all rows' })
  const first = grid.locator('[aria-rowindex="2"]')
  await first.getByRole('checkbox').click()
  await expect(first).toHaveAttribute('aria-selected', 'true')
  await expect(first.getByRole('checkbox')).toBeChecked()
  expect(await all.evaluate((box: HTMLInputElement) => box.indeterminate)).toBe(
    true,
  )
  await expect(all).not.toBeChecked()
  await all.click()
  await expect(all).toBeChecked()
  expect(await all.evaluate((box: HTMLInputElement) => box.indeterminate)).toBe(
    false,
  )
  await expect(
    grid.locator('.benos-data-grid__body [aria-selected="false"]'),
  ).toHaveCount(0)
  await all.click()
  await expect(all).not.toBeChecked()
  await expect(
    grid.locator('.benos-data-grid__body [aria-selected="true"]'),
  ).toHaveCount(0)
  // Space on a focused cell toggles its row.
  await grid.locator('[aria-rowindex="3"] [data-column="2"]').click()
  await page.keyboard.press('Space')
  await expect(grid.locator('[aria-rowindex="3"]')).toHaveAttribute(
    'aria-selected',
    'true',
  )
  // The checkbox's accessible name comes from the first column.
  await expect(
    grid.locator('[aria-rowindex="3"]').getByRole('checkbox'),
  ).toHaveAccessibleName('Select 2')
  // Selection follows the row, not the position, when sorting.
  await grid
    .getByRole('columnheader', { name: /ID/ })
    .getByRole('button')
    .click()
  await grid
    .getByRole('columnheader', { name: /ID/ })
    .getByRole('button')
    .click()
  await grid.evaluate((element) => {
    element.scrollTop = element.scrollHeight
  })
  await expect(grid.locator('[aria-selected="true"]')).toHaveCount(1)
  await expect(
    grid.locator('[aria-selected="true"] [data-column="1"]'),
  ).toHaveText('2')
  expect(await events(page)).toEqual([
    'selection:1',
    'selection:1,2,3,4,5,6,7,8,9,10,11,12',
    'selection:',
    'selection:2',
    'sort:id:ascending',
    'sort:id:descending',
  ])
})

test('data-grid: controlled sort and selection follow the owner', async ({
  page,
}) => {
  await show(page, 'data-grid-controlled')
  const grid = page.getByRole('grid', { name: 'Controlled people' })
  const age = grid.getByRole('columnheader', { name: /Age/ })
  await expect(age).toHaveAttribute('aria-sort', 'descending')
  await age.getByRole('button').click()
  // The owner ignored the request: the sort is unchanged.
  await expect(age).toHaveAttribute('aria-sort', 'descending')
  await page.evaluate(() =>
    window.__benosDataGrid.setSort({ key: 'name', direction: 'ascending' }),
  )
  await expect(
    grid.getByRole('columnheader', { name: /Name/ }),
  ).toHaveAttribute('aria-sort', 'ascending')
  await expect(age).toHaveAttribute('aria-sort', 'none')
  const selected = grid.locator('.benos-data-grid__body [aria-selected="true"]')
  await expect(selected).toHaveCount(1)
  await expect(selected.locator('[data-column="1"]')).toHaveText('2')
  const box = selected.getByRole('checkbox')
  await box.click()
  await expect(box).toBeChecked()
  await expect(selected).toHaveCount(1)
  expect(await events(page)).toEqual(['sort:none', 'selection:'])
})

test('data-grid: 10k rows render a bounded window with the full row count', async ({
  page,
}) => {
  await show(page, 'data-grid-large')
  const grid = page.getByRole('grid', { name: 'Ten thousand people' })
  await expect(grid).toHaveAttribute('aria-rowcount', '10001')
  const rows = grid.locator('.benos-data-grid__body [role="row"]')
  // 320px tall, 32px rows, overscan 3: about 9 visible + 3 below.
  expect(await rows.count()).toBeLessThanOrEqual(16)
  expect(await rows.count()).toBeGreaterThan(8)
  expect(
    await grid
      .locator('.benos-data-grid__body')
      .evaluate((element) => element.getBoundingClientRect().height),
  ).toBe(320_000)
  // Scrolling reveals the right rows with the right aria-rowindex.
  await grid.evaluate((element) => {
    element.scrollTop = 32 * 5000
  })
  await expect(grid.locator('[aria-rowindex="5002"]')).toBeAttached()
  expect(await rows.count()).toBeLessThanOrEqual(16)
  const visible = await rows.evaluateAll((elements) =>
    elements.map((element) => ({
      index: Number(element.getAttribute('aria-rowindex')),
      id: element.querySelector('[data-column="1"]')?.textContent,
    })),
  )
  for (const row of visible) expect(Number(row.id)).toBe(row.index - 1)
  expect(visible.map((row) => row.index)).toEqual(
    [...visible.map((row) => row.index)].sort((a, b) => a - b),
  )
  // The first data row under the sticky header is row 5001 (aria 5002).
  const header = await grid.locator('.benos-data-grid__head').boundingBox()
  const target = await grid.locator('[aria-rowindex="5002"]').boundingBox()
  expect(
    Math.abs((target?.y ?? 0) - ((header?.y ?? 0) + (header?.height ?? 0))),
  ).toBeLessThan(2)
  // Sorting 10k rows keeps the window and shows the sorted rows.
  await grid
    .getByRole('columnheader', { name: /Age/ })
    .getByRole('button')
    .click()
  await grid
    .getByRole('columnheader', { name: /Age/ })
    .getByRole('button')
    .click()
  await grid.evaluate((element) => {
    element.scrollTop = 0
  })
  await expect(
    grid.locator('[aria-rowindex="2"] [data-column="4"]'),
  ).toHaveText('69')
  expect(await rows.count()).toBeLessThanOrEqual(16)
})

for (const direction of ['ltr', 'rtl'] as const) {
  test(`data-grid: keyboard navigation in ${direction.toUpperCase()}`, async ({
    page,
  }) => {
    await show(page, 'data-grid-large', 'light', direction)
    const grid = page.getByRole('grid', { name: 'Ten thousand people' })
    const next = direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft'
    const previous = direction === 'ltr' ? 'ArrowLeft' : 'ArrowRight'
    await page.keyboard.press('Tab')
    expect(await focused(page)).toEqual({ row: '1', column: '0', tag: 'input' })
    await page.keyboard.press('ArrowDown')
    expect(await focused(page)).toEqual({ row: '2', column: '0', tag: 'input' })
    await page.keyboard.press(next)
    await page.keyboard.press(next)
    expect(await focused(page)).toEqual({ row: '2', column: '2', tag: 'div' })
    await page.keyboard.press(previous)
    expect(await focused(page)).toEqual({ row: '2', column: '1', tag: 'div' })
    await page.keyboard.press('End')
    expect(await focused(page)).toEqual({ row: '2', column: '5', tag: 'div' })
    await page.keyboard.press('Home')
    expect(await focused(page)).toEqual({ row: '2', column: '0', tag: 'input' })
    await page.keyboard.press(next)
    await page.keyboard.press('PageDown')
    const paged = await focused(page)
    expect(Number(paged.row)).toBeGreaterThan(5)
    expect(paged.column).toBe('1')
    // Ctrl+End jumps to the last row, which is rendered and in view.
    await page.keyboard.press('Control+End')
    expect(await focused(page)).toEqual({
      row: '10001',
      column: '5',
      tag: 'div',
    })
    await expect(grid.locator('[aria-rowindex="10001"]')).toBeInViewport()
    await page.keyboard.press('ArrowUp')
    expect(await focused(page)).toEqual({
      row: '10000',
      column: '5',
      tag: 'div',
    })
    // Focus survives scrolling the focused row out of the window.
    await grid.evaluate((element) => {
      element.scrollTop = 0
    })
    await expect(grid.locator('[aria-rowindex="2"]')).toBeAttached()
    expect(await focused(page)).toEqual({
      row: '10000',
      column: '5',
      tag: 'div',
    })
    expect(
      await grid.locator('.benos-data-grid__body [role="row"]').count(),
    ).toBeLessThanOrEqual(17)
    await page.keyboard.press('ArrowDown')
    expect(await focused(page)).toEqual({
      row: '10001',
      column: '5',
      tag: 'div',
    })
    await page.keyboard.press('Control+Home')
    expect(await focused(page)).toEqual({ row: '1', column: '0', tag: 'input' })
    expect(await grid.evaluate((element) => element.scrollTop)).toBe(0)
    // Moving off the ends stays put.
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press(previous)
    expect(await focused(page)).toEqual({ row: '1', column: '0', tag: 'input' })
    // Tab leaves the grid in one step.
    await page.keyboard.press('Tab')
    await expect(page.locator('#after-grid')).toBeFocused()
  })
}

test('data-grid: numeric cells sit on the inline end in RTL', async ({
  page,
}) => {
  await show(page, 'data-grid', 'light', 'rtl')
  const row = page.locator('#grid-small [aria-rowindex="2"]')
  const name = await row.locator('[data-column="2"]').boundingBox()
  const age = await row.locator('[data-column="4"]').boundingBox()
  expect(age?.x ?? 0).toBeLessThan(name?.x ?? 0)
  expect(
    await row
      .locator('[data-column="4"]')
      .evaluate((element) => getComputedStyle(element).textAlign),
  ).toBe('end')
})

test('data-grid: empty state', async ({ page }) => {
  await show(page, 'data-grid-empty')
  const grid = page.getByRole('grid', { name: 'Nobody' })
  await expect(grid.getByRole('gridcell')).toHaveText('No people yet.')
  await expect(
    grid.getByRole('checkbox', { name: 'Select all rows' }),
  ).toBeDisabled()
})

import { expect, test, type Page } from '@playwright/test'
import {
  expectNoAxeViolations,
  renderFixture,
  themeDirections,
} from './catalog-helpers.js'
import type { Direction, Theme } from './catalog-helpers.js'

const names = [
  'table',
  'pagination',
  'scroll-area',
  'empty',
  'calendar',
  'date-picker',
  'command',
] as const
type Name = (typeof names)[number] | 'calendar-dst'

const refIds: Record<(typeof names)[number], string> = {
  table: 'batch-table',
  pagination: 'batch-pagination',
  'scroll-area': 'batch-scroll',
  empty: 'batch-empty',
  calendar: 'batch-calendar',
  'date-picker': 'batch-date-picker',
  command: 'batch-command',
}

function show(
  page: Page,
  name: Name,
  theme: Theme = 'light',
  direction: Direction = 'ltr',
) {
  return renderFixture(
    page,
    '/tests/browser/batch8-fixture.html',
    '__benosBatchEight',
    name,
    theme,
    direction,
  )
}

/** Waits for enter animations so axe measures final colours. */
const settle = (page: Page) =>
  page.waitForFunction(() =>
    document
      .getAnimations()
      .every((animation) => animation.playState !== 'running'),
  )

const events = (page: Page) =>
  page.evaluate(() => window.__benosBatchEight.events())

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
      .poll(() => page.evaluate(() => window.__benosBatchEight.refId()))
      .toBe(refIds[name])
    expect(await page.evaluate(() => window.__benosBatchEight.refCount())).toBe(
      1,
    )
  })
}

test('table: overflowing container is a named, focusable region', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'table', 'light', direction)
    const region = page.getByRole('region', { name: 'Invoices' })
    await expect(region).toHaveAttribute('tabindex', '0')
    await expect(region.getByRole('table', { name: 'Invoices' })).toBeVisible()
    const fit = page.locator('#batch-table-fit')
    await expect(fit.locator('xpath=..')).not.toHaveAttribute('role', /.+/)
    await expect(fit.locator('xpath=..')).not.toHaveAttribute('tabindex', /.+/)
    await expect(
      page.getByRole('columnheader', { name: 'Amount' }),
    ).toHaveAttribute('scope', 'col')
    await expect(page.locator('#batch-row-1')).toHaveAttribute(
      'data-state',
      'selected',
    )
    expect(
      await page
        .locator('#batch-total')
        .evaluate((element) => getComputedStyle(element).textAlign),
    ).toBe('end')
    await region.focus()
    await expect(region).toBeFocused()
    await page.keyboard.press(direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft')
    await expect
      .poll(() => region.evaluate((element) => Math.abs(element.scrollLeft)))
      .toBeGreaterThan(0)
  }
})

test('table: numeric cells sit on the inline end in RTL', async ({ page }) => {
  await show(page, 'table', 'light', 'rtl')
  const fit = page.locator('#batch-table-fit')
  const name = await fit.getByRole('cell', { name: 'Omar' }).boundingBox()
  const age = await fit.getByRole('cell', { name: '31' }).boundingBox()
  expect(age?.x ?? 0).toBeLessThan(name?.x ?? 0)
})

test('pagination: landmark, current page, ellipses and disabled ends', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'pagination', 'light', direction)
    const nav = page.getByRole('navigation', { name: 'Pagination' })
    await expect(nav.locator('[aria-current="page"]')).toHaveText('5')
    await expect(nav.locator('[aria-current="page"]')).toHaveAccessibleName(
      'Page 5',
    )
    await expect(nav.getByRole('button', { name: /^Page \d+$/ })).toHaveText([
      '1',
      '4',
      '5',
      '6',
      '10',
    ])
    await expect(nav.locator('.benos-pagination__ellipsis')).toHaveCount(2)
    await expect(
      nav.locator('.benos-pagination__ellipsis [aria-hidden="true"]').first(),
    ).toHaveText('…')
    await expect(
      nav.locator('.benos-pagination__ellipsis').first(),
    ).toContainText('More pages')
    const next = nav.getByRole('button', { name: 'Next' })
    await next.focus()
    await page.keyboard.press('Enter')
    await expect(nav.locator('[aria-current="page"]')).toHaveText('6')
    await expect(next).toBeFocused()
    await nav.getByRole('button', { name: 'Page 1', exact: true }).click()
    const previous = nav.getByRole('button', { name: 'Previous' })
    await expect(previous).toHaveAttribute('aria-disabled', 'true')
    // Playwright treats aria-disabled as not enabled; click it anyway to
    // check that the component ignores it.
    await previous.click({ force: true })
    await expect(nav.locator('[aria-current="page"]')).toHaveText('1')
    expect(await events(page)).toEqual(['page:6', 'page:1'])
    await nav.getByRole('button', { name: 'Page 10', exact: true }).click()
    await expect(next).toHaveAttribute('aria-disabled', 'true')
  }
})

test('pagination: Tab order follows the visual order', async ({ page }) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'pagination', 'light', direction)
    const nav = page.getByRole('navigation', { name: 'Pagination' })
    await nav.getByRole('button', { name: 'Previous' }).focus()
    await page.keyboard.press('Tab')
    await expect(
      nav.getByRole('button', { name: 'Page 1', exact: true }),
    ).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(
      nav.getByRole('button', { name: 'Page 4', exact: true }),
    ).toBeFocused()
  }
})

test('pagination: arrows point the reading direction in RTL', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'pagination', 'light', direction)
    const nav = page.getByRole('navigation', { name: 'Pagination' })
    const previous = await nav
      .getByRole('button', { name: 'Previous' })
      .boundingBox()
    const next = await nav.getByRole('button', { name: 'Next' }).boundingBox()
    const transform = await nav
      .locator('.benos-pagination__icon--previous')
      .evaluate((element) => getComputedStyle(element).transform)
    if (direction === 'ltr') {
      expect(previous?.x ?? 0).toBeLessThan(next?.x ?? 0)
      expect(transform).toBe('none')
    } else {
      expect(previous?.x ?? 0).toBeGreaterThan(next?.x ?? 0)
      expect(transform).toBe('matrix(-1, 0, 0, 1, 0, 0)')
    }
  }
})

test('pagination: link mode renders hrefs and an inert previous link', async ({
  page,
}) => {
  await show(page, 'pagination')
  const nav = page.getByRole('navigation', { name: 'Results pages' })
  await expect(
    nav.getByRole('link', { name: 'Page 2', exact: true }),
  ).toHaveAttribute('href', '#results-2')
  await expect(nav.locator('[aria-current="page"]')).toHaveText('1')
  const previous = nav.getByRole('link', { name: 'Previous' })
  await expect(previous).toHaveAttribute('aria-disabled', 'true')
  await expect(previous).not.toHaveAttribute('href', /.*/)
  await expect(nav.getByRole('link', { name: 'Next' })).toHaveAttribute(
    'href',
    '#results-2',
  )
  await nav.getByRole('link', { name: 'Page 3', exact: true }).click()
  await expect(nav.locator('[aria-current="page"]')).toHaveText('3')
  await expect(nav.getByRole('link', { name: 'Next' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
})

test('scroll-area: named region scrolls with the keyboard', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'scroll-area', 'light', direction)
    const vertical = page.getByRole('region', { name: 'Release notes' })
    await expect(vertical).toHaveAttribute('tabindex', '0')
    expect(
      await vertical.evaluate((element) => {
        const style = getComputedStyle(element)
        return [style.overflowX, style.overflowY, style.maxHeight]
      }),
    ).toEqual(['hidden', 'auto', '120px'])
    await vertical.focus()
    await page.keyboard.press('PageDown')
    await expect
      .poll(() => vertical.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0)
    const horizontal = page.getByRole('region', { name: 'Wide timeline' })
    await horizontal.focus()
    await expect(horizontal).toBeFocused()
    await page.keyboard.press(direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft')
    await expect
      .poll(() =>
        horizontal.evaluate((element) => Math.abs(element.scrollLeft)),
      )
      .toBeGreaterThan(0)
  }
})

test('empty: heading level, hidden icon and actions', async ({ page }) => {
  await show(page, 'empty')
  const root = page.locator('#batch-empty')
  await expect(root).toHaveAttribute('role', 'none')
  await expect(
    root.getByRole('heading', { level: 2, name: 'No results' }),
  ).toBeVisible()
  await expect(root.locator('.benos-empty__icon')).toHaveAttribute(
    'aria-hidden',
    'true',
  )
  await expect(root.getByRole('button', { name: 'Clear search' })).toBeVisible()
  expect(
    await root.evaluate((element) => getComputedStyle(element).textAlign),
  ).toBe('center')
})

test('calendar: grid semantics, selection, today and disabled days', async ({
  page,
}) => {
  await show(page, 'calendar')
  const calendar = page.locator('#batch-calendar')
  const grid = calendar.getByRole('grid', { name: 'March 2026' })
  await expect(grid).toBeVisible()
  await expect(calendar.getByRole('heading', { level: 2 })).toHaveAttribute(
    'aria-live',
    'polite',
  )
  const headers = grid.getByRole('columnheader')
  await expect(headers).toHaveCount(7)
  await expect(headers.first()).toHaveAttribute('abbr', 'Sunday')
  await expect(grid.locator('td[aria-selected="true"]')).toHaveText('18')
  await expect(grid.locator('[aria-current="date"]')).toHaveAccessibleName(
    'Thursday, March 12, 2026',
  )
  await expect(grid.locator('.benos-calendar__day[tabindex="0"]')).toHaveCount(
    1,
  )
  await expect(grid.locator('.benos-calendar__day[tabindex="0"]')).toHaveText(
    '18',
  )
  const twentieth = grid.getByRole('button', { name: 'Friday, March 20, 2026' })
  await expect(twentieth).toHaveAttribute('aria-disabled', 'true')
  await twentieth.click({ force: true })
  await expect(grid.locator('td[aria-selected="true"]')).toHaveText('18')
  await grid.getByRole('button', { name: 'Monday, March 23, 2026' }).click()
  await expect(grid.locator('td[aria-selected="true"]')).toHaveText('23')
  expect(await events(page)).toEqual(['calendar:2026-03-23'])
  await calendar.getByRole('button', { name: 'Next month' }).click()
  await expect(calendar.getByRole('grid', { name: 'April 2026' })).toBeVisible()
  await expect(
    calendar.getByRole('grid').locator('.benos-calendar__day[tabindex="0"]'),
  ).toHaveAccessibleName('Wednesday, April 1, 2026')
})

for (const direction of ['ltr', 'rtl'] as const) {
  test(`calendar: APG keyboard navigation (${direction})`, async ({ page }) => {
    await show(page, 'calendar', 'light', direction)
    const calendar = page.locator('#batch-calendar')
    const focused = calendar.locator('.benos-calendar__day:focus')
    const expectFocus = (name: string) =>
      expect(focused).toHaveAccessibleName(name)
    await calendar.locator('.benos-calendar__day[tabindex="0"]').focus()
    await expectFocus('Wednesday, March 18, 2026')
    await page.keyboard.press('ArrowRight')
    await expectFocus(
      direction === 'ltr'
        ? 'Thursday, March 19, 2026'
        : 'Tuesday, March 17, 2026',
    )
    await page.keyboard.press('ArrowLeft')
    await expectFocus('Wednesday, March 18, 2026')
    await page.keyboard.press('ArrowDown')
    await expectFocus('Wednesday, March 25, 2026')
    await page.keyboard.press('ArrowUp')
    await expectFocus('Wednesday, March 18, 2026')
    await page.keyboard.press('Home')
    await expectFocus('Sunday, March 15, 2026')
    await page.keyboard.press('End')
    await expectFocus('Saturday, March 21, 2026')
    await expect(
      calendar.locator('.benos-calendar__day[tabindex="0"]'),
    ).toHaveText('21')
    await page.keyboard.press('PageDown')
    await expectFocus('Tuesday, April 21, 2026')
    await expect(
      calendar.getByRole('grid', { name: 'April 2026' }),
    ).toBeVisible()
    await page.keyboard.press('Shift+PageDown')
    await expectFocus('Wednesday, April 21, 2027')
    await page.keyboard.press('Shift+PageUp')
    await page.keyboard.press('PageUp')
    await expectFocus('Saturday, March 21, 2026')
    // Crossing the month start moves the view.
    for (let step = 0; step < 3; step += 1) await page.keyboard.press('ArrowUp')
    await expectFocus('Saturday, February 28, 2026')
    await expect(
      calendar.getByRole('grid', { name: 'February 2026' }),
    ).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(calendar.locator('td[aria-selected="true"]')).toHaveText('28')
    await page.keyboard.press(direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft')
    await expectFocus('Sunday, March 1, 2026')
    await page.keyboard.press(' ')
    expect(await events(page)).toEqual([
      'month:2026-04-01',
      'month:2027-04-01',
      'month:2026-04-01',
      'month:2026-03-01',
      'month:2026-02-01',
      'calendar:2026-02-28',
      'month:2026-03-01',
      'calendar:2026-03-01',
    ])
  })
}

test('calendar: min and max bound navigation', async ({ page }) => {
  await show(page, 'calendar')
  const calendar = page.locator('#batch-calendar-bounded')
  await expect(calendar.getByRole('columnheader').first()).toHaveAttribute(
    'abbr',
    'Monday',
  )
  await expect(
    calendar.getByRole('button', { name: 'Previous month' }),
  ).toHaveAttribute('aria-disabled', 'true')
  await expect(
    calendar.getByRole('button', { name: 'Next month' }),
  ).toHaveAttribute('aria-disabled', 'true')
  await expect(
    calendar.getByRole('button', { name: 'Wednesday, March 4, 2026' }),
  ).toHaveAttribute('aria-disabled', 'true')
  await calendar.locator('.benos-calendar__day[tabindex="0"]').focus()
  await page.keyboard.press('PageDown')
  await expect(
    calendar.locator('.benos-calendar__day:focus'),
  ).toHaveAccessibleName('Wednesday, March 25, 2026')
  await page.keyboard.press('Shift+PageUp')
  await expect(
    calendar.locator('.benos-calendar__day:focus'),
  ).toHaveAccessibleName('Thursday, March 5, 2026')
  await expect(calendar.getByRole('grid', { name: 'March 2026' })).toBeVisible()
})

for (const timezoneId of ['America/Santiago', 'America/New_York']) {
  test.describe(`calendar across DST in ${timezoneId}`, () => {
    test.use({ timezoneId })

    test('every day appears once and arrows step one day', async ({ page }) => {
      await show(page, 'calendar-dst')
      for (const [id, month, days] of [
        ['batch-calendar-sep', 'September', 30],
        ['batch-calendar-nov', 'November', 30],
      ] as const) {
        const calendar = page.locator('#' + id)
        const inside = calendar.locator(
          '.benos-calendar__day:not([data-outside])',
        )
        await expect(inside).toHaveText(
          Array.from({ length: days }, (_, index) => String(index + 1)),
        )
        const dates = await calendar
          .locator('.benos-calendar__day')
          .evaluateAll((elements) =>
            elements.map((element) => element.getAttribute('data-date')),
          )
        expect(new Set(dates).size).toBe(dates.length)
        await calendar
          .getByRole('button', { name: new RegExp(`, ${month} 4, 2026$`) })
          .focus()
        for (const day of [5, 6, 7, 8]) {
          await page.keyboard.press('ArrowRight')
          await expect(
            calendar.locator('.benos-calendar__day:focus'),
          ).toHaveAccessibleName(new RegExp(`, ${month} ${day}, 2026$`))
        }
        await page.keyboard.press('ArrowUp')
        await expect(
          calendar.locator('.benos-calendar__day:focus'),
        ).toHaveAccessibleName(new RegExp(`, ${month} 1, 2026$`))
      }
    })
  })
}

for (const direction of ['ltr', 'rtl'] as const) {
  test(`date-picker: opens, picks with the keyboard, and returns focus (${direction})`, async ({
    page,
  }) => {
    await show(page, 'date-picker', 'light', direction)
    const trigger = page.getByRole('button', { name: 'Due date Pick a date' })
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('label[for]')).toHaveAttribute(
      'for',
      (await trigger.getAttribute('id')) ?? '',
    )
    await trigger.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Due date' })
    await expect(dialog).toBeVisible()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const focused = dialog.locator('.benos-calendar__day:focus')
    await expect(focused).toHaveAccessibleName('Thursday, March 12, 2026')
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()

    await page.keyboard.press('Enter')
    await expect(focused).toHaveAccessibleName('Thursday, March 12, 2026')
    await page.keyboard.press(direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft')
    await expect(focused).toHaveAccessibleName('Friday, March 13, 2026')
    await page.keyboard.press('Enter')
    await expect(dialog).toBeHidden()
    const picked = page.getByRole('button', { name: 'Due date March 13, 2026' })
    await expect(picked).toBeFocused()
    await expect(page.locator('input[type="hidden"][name="due"]')).toHaveValue(
      '2026-03-13',
    )
    expect(await events(page)).toEqual(['picked:2026-03-13'])

    await picked.click()
    await expect(focused).toHaveAccessibleName('Friday, March 13, 2026')
    await expect(dialog.locator('td[aria-selected="true"]')).toHaveText('13')
  })
}

test('date-picker: axe with the calendar open', async ({ page }) => {
  for (const [theme, direction] of themeDirections) {
    await show(page, 'date-picker', theme, direction)
    await page.getByRole('button', { name: /^Due date/ }).click()
    await expect(page.getByRole('dialog', { name: 'Due date' })).toBeVisible()
    await expect(page.locator('.benos-calendar__day:focus')).toHaveCount(1)
    await settle(page)
    await expectNoAxeViolations(page)
  }
})

for (const direction of ['ltr', 'rtl'] as const) {
  test(`command: combobox filters and navigates the listbox (${direction})`, async ({
    page,
  }) => {
    await show(page, 'command', 'light', direction)
    const root = page.locator('#batch-command')
    const input = root.getByRole('combobox', { name: 'Commands' })
    const listbox = root.getByRole('listbox', { name: 'Commands' })
    await expect(input).toHaveAttribute('aria-expanded', 'true')
    await expect(input).toHaveAttribute(
      'aria-controls',
      (await listbox.getAttribute('id')) ?? '',
    )
    await expect(
      listbox.getByRole('group', { name: 'Suggestions' }),
    ).toBeVisible()
    await expect(listbox.getByRole('group', { name: 'Settings' })).toBeVisible()
    const active = async () => {
      const id = await input.getAttribute('aria-activedescendant')
      return id ? page.locator('#' + id).innerText() : null
    }
    await input.focus()
    expect(await active()).toBe('Calendar')
    await expect(
      listbox.getByRole('option', { name: 'Calendar' }),
    ).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowUp')
    expect(await active()).toBe('Calendar')
    await page.keyboard.press('ArrowDown')
    // The disabled Calculator is skipped.
    expect(await active()).toBe('Search emoji')
    await page.keyboard.press('ArrowDown')
    expect(await active()).toMatch(/^Profile/)
    await page.keyboard.press('End')
    expect(await active()).toBe('Report 16.pdf')
    const last = listbox.getByRole('option', { name: 'Report 16.pdf' })
    await expect(last).toBeInViewport()
    await page.keyboard.press('Home')
    expect(await active()).toBe('Calendar')
    await expect(
      listbox.getByRole('option', { name: 'Calendar' }),
    ).toBeInViewport()

    await input.fill('bil')
    await expect(listbox.getByRole('option')).toHaveCount(1)
    expect(await active()).toMatch(/^Billing/)
    await expect(
      listbox.getByRole('group', { name: 'Suggestions' }),
    ).toHaveCount(0)
    await page.keyboard.press('Enter')
    expect(await events(page)).toEqual(['command:billing'])

    await input.fill('schedule')
    expect(await active()).toBe('Calendar')
    await input.fill('zzz')
    await expect(listbox.getByRole('option')).toHaveCount(0)
    await expect(input).not.toHaveAttribute('aria-activedescendant', /.+/)
    await expect(root.getByRole('status')).toHaveText('No results found.')
    await page.keyboard.press('Enter')
    expect(await events(page)).toEqual(['command:billing'])

    await input.fill('')
    await listbox.getByRole('option', { name: 'Settings' }).click()
    expect(await events(page)).toEqual(['command:billing', 'command:settings'])
    await expect(input).toBeFocused()
  })
}

test('command: axe with a filter applied', async ({ page }) => {
  for (const [theme, direction] of themeDirections) {
    await show(page, 'command', theme, direction)
    await page.locator('#batch-command input').fill('se')
    await expect(page.locator('#batch-command [role="option"]')).toHaveCount(2)
    await expectNoAxeViolations(page)
  }
})

for (const direction of ['ltr', 'rtl'] as const) {
  test(`command dialog: trigger, shortcut, Escape and focus return (${direction})`, async ({
    page,
  }) => {
    await show(page, 'command', 'light', direction)
    const trigger = page.getByRole('button', { name: 'Open palette' })
    await trigger.click()
    const dialog = page.getByRole('dialog', { name: 'Command palette' })
    await expect(dialog).toBeVisible()
    const input = dialog.getByRole('combobox', { name: 'Palette commands' })
    await expect(input).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()

    await page.keyboard.press('Control+k')
    await expect(dialog).toBeVisible()
    await expect(input).toBeFocused()
    await page.keyboard.type('prof')
    await page.keyboard.press('Enter')
    await expect(dialog).toBeHidden()
    expect(await events(page)).toEqual(['dialog:profile'])
    await expect(trigger).toBeFocused()

    await page.keyboard.press('Control+k')
    await expect(dialog).toBeVisible()
    await settle(page)
    await expectNoAxeViolations(page)
    await page.keyboard.press('Control+k')
    await expect(dialog).toBeHidden()
  })
}

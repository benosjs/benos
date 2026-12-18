import { expect, test, type Page } from '@playwright/test'
import {
  expectNoAxeViolations,
  renderFixture,
  themeDirections,
} from './catalog-helpers.js'
import type { Direction, Theme } from './catalog-helpers.js'

const names = [
  'alert',
  'avatar',
  'breadcrumb',
  'skeleton',
  'progress',
  'spinner',
  'kbd',
  'aspect-ratio',
] as const
type Name = (typeof names)[number]

const refIds: Record<Name, string> = {
  alert: 'batch-alert',
  avatar: 'batch-avatar',
  breadcrumb: 'batch-breadcrumb',
  skeleton: 'batch-skeleton',
  progress: 'batch-progress',
  spinner: 'batch-spinner',
  kbd: 'batch-kbd',
  'aspect-ratio': 'batch-aspect',
}

function show(
  page: Page,
  name: Name,
  theme: Theme = 'light',
  direction: Direction = 'ltr',
) {
  return renderFixture(
    page,
    '/tests/browser/batch5-fixture.html',
    '__benosBatchFive',
    name,
    theme,
    direction,
  )
}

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
      .poll(() => page.evaluate(() => window.__benosBatchFive.refId()))
      .toBe(refIds[name])
    expect(await page.evaluate(() => window.__benosBatchFive.refCount())).toBe(
      1,
    )
  })
}

test('alert: static callouts are silent, live ones use alert or status', async ({
  page,
}) => {
  await show(page, 'alert')
  await expect(page.locator('#batch-alert')).not.toHaveAttribute('role', /.+/)
  await expect(page.locator('#batch-alert-danger')).toHaveAttribute(
    'role',
    'alert',
  )
  await expect(page.locator('#batch-alert-success')).toHaveAttribute(
    'role',
    'status',
  )
  await expect(page.getByRole('alert')).toContainText('Payment failed')
  await expect(page.locator('#batch-alert .benos-alert__icon')).toHaveAttribute(
    'aria-hidden',
    'true',
  )
})

test('alert: accent border sits on the inline start in RTL', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'alert', 'light', direction)
    const widths = await page.locator('#batch-alert').evaluate((element) => {
      const style = getComputedStyle(element)
      return { left: style.borderLeftWidth, right: style.borderRightWidth }
    })
    expect(direction === 'ltr' ? widths.left : widths.right).toBe('4px')
  }
})

test('avatar: image, failed image, and fallback have names', async ({
  page,
}) => {
  await show(page, 'avatar')
  await expect(page.getByRole('img', { name: 'Amina Saleh' })).toBeVisible()
  await expect(page.locator('#batch-avatar img')).toHaveAttribute(
    'alt',
    'Amina Saleh',
  )
  const broken = page.locator('#batch-avatar-broken')
  await expect(broken.locator('img')).toHaveCount(0)
  await expect(broken.getByRole('img', { name: 'Daniel Haddad' })).toHaveText(
    'DH',
  )
  await expect(page.getByRole('img', { name: 'مريم خوري' })).toHaveText('مخ')
  await expect(page.locator('#batch-avatar-decorative')).toHaveAttribute(
    'aria-hidden',
    'true',
  )
})

test('breadcrumb: landmark, current page, and Tab order in LTR and RTL', async ({
  page,
  browserName,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'breadcrumb', 'light', direction)
    const nav = page.getByRole('navigation', { name: 'Breadcrumb' })
    await expect(nav.getByRole('listitem')).toHaveCount(3)
    await expect(nav.getByRole('link')).toHaveCount(2)
    await expect(nav.locator('[aria-current="page"]')).toHaveText('Settings')
    await expect(nav.locator('.benos-breadcrumb__separator')).toHaveCount(2)
    await nav.getByRole('link', { name: 'Home' }).focus()
    await expect(nav.getByRole('link', { name: 'Home' })).toBeFocused()
    // WebKit skips links during sequential Tab navigation unless the
    // operating system's full keyboard access is on (see docs/ui-plan.md).
    if (browserName === 'webkit') continue
    await page.keyboard.press('Tab')
    await expect(nav.getByRole('link', { name: 'Projects' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.locator('#batch-after')).toBeFocused()
  }
})

test('skeleton: placeholders are hidden and sized', async ({ page }) => {
  await show(page, 'skeleton')
  await expect(page.locator('.benos-skeleton[aria-hidden="true"]')).toHaveCount(
    3,
  )
  const box = await page.locator('#batch-skeleton').boundingBox()
  expect(Math.round(box?.width ?? 0)).toBe(192)
  const circle = await page.locator('.benos-skeleton--circle').boundingBox()
  expect(Math.round(circle?.width ?? 0)).toBe(Math.round(circle?.height ?? -1))
})

test('progress: values, clamping, indeterminate state, and updates', async ({
  page,
}) => {
  await show(page, 'progress')
  const bar = page.getByRole('progressbar', { name: 'Uploading' })
  await expect(bar).toHaveAttribute('aria-valuenow', '40')
  await expect(bar).toHaveAttribute('aria-valuetext', '40%')
  await expect(
    page.locator('#batch-progress .benos-progress__value'),
  ).toHaveText('40%')
  await page.evaluate(() => window.__benosBatchFive.setProgress(75))
  await expect(bar).toHaveAttribute('aria-valuenow', '75')
  await expect
    .poll(() =>
      page
        .locator('#batch-progress .benos-progress__indicator')
        .evaluate(
          (element) =>
            element.getBoundingClientRect().width /
            (element.parentElement?.getBoundingClientRect().width ?? 1),
        ),
    )
    .toBeCloseTo(0.75, 1)
  await expect(
    page.getByRole('progressbar', { name: 'Steps' }),
  ).toHaveAttribute('aria-valuetext', '3 of 5 steps')
  await expect(
    page.getByRole('progressbar', { name: 'Clamped' }),
  ).toHaveAttribute('aria-valuenow', '100')
  const indeterminate = page.getByRole('progressbar', { name: 'Preparing' })
  await expect(indeterminate).not.toHaveAttribute('aria-valuenow', /.*/)
  await page.evaluate(() => window.__benosBatchFive.setProgress(null))
  await expect(bar).not.toHaveAttribute('aria-valuenow', /.*/)
})

test('progress: indicator grows from the inline start in RTL', async ({
  page,
}) => {
  await show(page, 'progress', 'light', 'rtl')
  const edges = await page.locator('#batch-progress').evaluate((root) => {
    const track = (
      root.querySelector('.benos-progress__track') as HTMLElement
    ).getBoundingClientRect()
    const fill = (
      root.querySelector('.benos-progress__indicator') as HTMLElement
    ).getBoundingClientRect()
    return { trackRight: track.right, fillRight: fill.right }
  })
  expect(Math.abs(edges.trackRight - edges.fillRight)).toBeLessThan(1)
})

test('spinner: status with a label, hidden when labelled elsewhere', async ({
  page,
}) => {
  await show(page, 'spinner')
  await expect(page.getByRole('status', { name: 'Loading' })).toBeVisible()
  await expect(page.getByRole('status', { name: 'Saving draft' })).toBeVisible()
  await expect(page.locator('#batch-spinner-hidden')).toHaveAttribute(
    'aria-hidden',
    'true',
  )
  await expect(page.getByRole('button', { name: 'Saving' })).toBeVisible()
})

test('kbd: key combinations keep left-to-right order in RTL', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'kbd', 'light', direction)
    const group = page.locator('#batch-kbd-group')
    await expect(group.locator('kbd')).toHaveText(['Ctrl', 'Shift', 'P'])
    await expect(
      group.locator('.benos-kbd-group__separator[aria-hidden="true"]'),
    ).toHaveCount(2)
    const order = await group
      .locator('kbd')
      .evaluateAll((keys) =>
        keys.map((key) => key.getBoundingClientRect().left),
      )
    expect(order).toEqual([...order].sort((a, b) => a - b))
  }
})

test('aspect-ratio: keeps width over height', async ({ page }) => {
  await show(page, 'aspect-ratio')
  const wide = await page.locator('#batch-aspect').boundingBox()
  expect((wide?.width ?? 0) / (wide?.height ?? 1)).toBeCloseTo(16 / 9, 1)
  const square = await page.locator('#batch-aspect-square').boundingBox()
  expect(Math.round(square?.width ?? 0)).toBe(Math.round(square?.height ?? -1))
  await expect(page.getByRole('img', { name: 'Benos mark' })).toBeVisible()
})

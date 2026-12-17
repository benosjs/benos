import { expect, test, type Locator, type Page } from '@playwright/test'
import {
  expectNoAxeViolations,
  renderFixture,
  settleAnimations,
  themeDirections,
} from './catalog-helpers.js'
import type { Direction, Theme } from './catalog-helpers.js'

const names = [
  'alert-dialog',
  'sheet',
  'drawer',
  'hover-card',
  'context-menu',
  'collapsible',
] as const
type Name = (typeof names)[number]
type Side = 'start' | 'end' | 'top' | 'bottom'

const refIds: Record<Name, string> = {
  'alert-dialog': 'batch-alert-dialog',
  sheet: 'batch-sheet',
  drawer: 'batch-drawer',
  'hover-card': 'batch-hover-card',
  'context-menu': 'batch-context-menu',
  collapsible: 'batch-collapsible',
}

function show(
  page: Page,
  name: Name,
  theme: Theme = 'light',
  direction: Direction = 'ltr',
) {
  return renderFixture(
    page,
    '/tests/browser/batch6-fixture.html',
    '__benosBatchSix',
    name,
    theme,
    direction,
  )
}

function events(page: Page): Promise<string[]> {
  return page.evaluate(() => window.__benosBatchSix.events())
}

async function containsFocus(locator: Locator): Promise<boolean> {
  return locator.evaluate((element) => element.contains(document.activeElement))
}

/** Opens (or expands) the component's overlay so axe also checks that state. */
async function openOverlay(page: Page, name: Name): Promise<void> {
  if (name === 'alert-dialog') {
    await page.getByRole('button', { name: 'Delete project' }).click()
    await expect(page.getByRole('alertdialog')).toBeVisible()
  }
  if (name === 'sheet') {
    await page.getByRole('button', { name: 'Edit profile' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
  }
  if (name === 'drawer') {
    await page.getByRole('button', { name: 'Share' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
  }
  if (name === 'hover-card') {
    await page.getByRole('link', { name: 'Amina Saleh' }).focus()
    await expect(page.locator('.benos-hover-card__content')).toBeVisible()
  }
  if (name === 'context-menu') {
    await page
      .getByRole('group', { name: 'Report file' })
      .click({ button: 'right' })
    await expect(page.getByRole('menu')).toBeVisible()
  }
  if (name === 'collapsible') {
    await page.getByRole('button', { name: 'Advanced settings' }).click()
    await expect(
      page.getByText('These options are rarely needed.'),
    ).toBeVisible()
  }
  await settleAnimations(page)
}

for (const name of names) {
  test(
    name + ': axe in light, dark, and RTL, closed and open',
    async ({ page }) => {
      for (const [theme, direction] of themeDirections) {
        await show(page, name, theme, direction)
        await expectNoAxeViolations(page)
        await openOverlay(page, name)
        await expectNoAxeViolations(page)
      }
    },
  )

  test(name + ': callback ref runs once', async ({ page }) => {
    await show(page, name)
    await expect
      .poll(() => page.evaluate(() => window.__benosBatchSix.refId()))
      .toBe(refIds[name])
    expect(await page.evaluate(() => window.__benosBatchSix.refCount())).toBe(1)
  })
}

for (const name of [
  'alert-dialog',
  'sheet',
  'drawer',
  'hover-card',
  'context-menu',
] as const) {
  test(name + ': portal copies theme and direction', async ({ page }) => {
    for (const [theme, direction] of themeDirections) {
      await show(page, name, theme, direction)
      await openOverlay(page, name)
      const host = page.locator('[data-benos-overlay-host]')
      await expect(host).toHaveCount(1)
      await expect(host).toHaveAttribute('data-theme', theme)
      expect(
        await host.evaluate((element) => getComputedStyle(element).direction),
      ).toBe(direction)
      expect(
        await host.evaluate((element) => Boolean(element.closest('#app'))),
      ).toBe(false)
    }
  })
}

for (const direction of ['ltr', 'rtl'] as const) {
  test(
    'alert-dialog: focus, trap, dismissal and action in ' + direction,
    async ({ page }) => {
      await show(page, 'alert-dialog', 'light', direction)
      const trigger = page.getByRole('button', { name: 'Delete project' })
      await trigger.focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('alertdialog', {
        name: 'Delete this project?',
      })
      await expect(dialog).toBeVisible()
      await expect(dialog).toHaveAttribute('aria-modal', 'true')
      const describedBy = await dialog.getAttribute('aria-describedby')
      expect(describedBy).toBeTruthy()
      await expect(page.locator('[id="' + describedBy + '"]')).toHaveText(
        'This removes the project and its deployments.',
      )
      const cancel = dialog.getByRole('button', { name: 'Cancel' })
      const action = dialog.getByRole('button', { name: 'Delete' })
      await expect(cancel).toBeFocused()

      // Action sits at the inline end: right in LTR, left in RTL.
      const cancelBox = await cancel.boundingBox()
      const actionBox = await action.boundingBox()
      if (!cancelBox || !actionBox)
        throw new Error('Alert dialog buttons are not laid out')
      if (direction === 'ltr') expect(actionBox.x).toBeGreaterThan(cancelBox.x)
      else expect(actionBox.x).toBeLessThan(cancelBox.x)

      await page.keyboard.press('Tab')
      await expect(action).toBeFocused()
      await page.keyboard.press('Tab')
      await expect.poll(() => containsFocus(dialog)).toBe(true)

      // Outside clicks do not dismiss an alert dialog.
      await page.mouse.click(5, 5)
      await expect(dialog).toBeVisible()

      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await expect(trigger).toBeFocused()
      expect(await events(page)).toEqual(['open:true', 'open:false'])

      await trigger.click()
      await expect(dialog).toBeVisible()
      await action.click()
      await expect(dialog).toBeHidden()
      await expect(trigger).toBeFocused()
      expect(await events(page)).toEqual([
        'open:true',
        'open:false',
        'open:true',
        'action',
        'open:false',
      ])
    },
  )
}

test('sheet: logical sides, dismissal, and focus return', async ({ page }) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    for (const side of ['start', 'end', 'top', 'bottom'] as const) {
      await show(page, 'sheet', 'light', direction)
      await page.evaluate(
        (value: Side) => window.__benosBatchSix.setSheetSide(value),
        side,
      )
      const trigger = page.getByRole('button', { name: 'Edit profile' })
      await trigger.click()
      const sheet = page.getByRole('dialog', { name: 'Edit profile' })
      await expect(sheet).toBeVisible()
      await expect(sheet).toHaveAttribute('data-side', side)
      await settleAnimations(page)
      const box = await sheet.evaluate((element) => {
        const rect = element.getBoundingClientRect()
        return {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: innerWidth,
          height: innerHeight,
        }
      })
      const atLeft = (side === 'start') === (direction === 'ltr')
      if (side === 'start' || side === 'end') {
        if (atLeft) expect(box.left).toBeCloseTo(0, 0)
        else expect(box.right).toBeCloseTo(box.width, 0)
        expect(box.top).toBeCloseTo(0, 0)
      } else if (side === 'top') {
        expect(box.top).toBeCloseTo(0, 0)
      } else {
        expect(box.bottom).toBeCloseTo(box.height, 0)
      }
      await expect.poll(() => containsFocus(sheet)).toBe(true)
      await page.keyboard.press('Escape')
      await expect(sheet).toBeHidden()
      await expect(trigger).toBeFocused()
    }
  }
})

test('sheet: close button, backdrop click, and focus trap', async ({
  page,
}) => {
  await show(page, 'sheet')
  const trigger = page.getByRole('button', { name: 'Edit profile' })
  await trigger.click()
  const sheet = page.getByRole('dialog', { name: 'Edit profile' })
  await expect(sheet).toBeVisible()
  await expect(sheet).toHaveAttribute('aria-modal', 'true')
  for (let index = 0; index < 4; index += 1) {
    await page.keyboard.press('Tab')
    await expect.poll(() => containsFocus(sheet)).toBe(true)
  }
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toBeHidden()
  await expect(trigger).toBeFocused()

  await trigger.click()
  await expect(sheet).toBeVisible()
  await settleAnimations(page)
  // The default side is the inline end, so the backdrop is visible at the start.
  await page.mouse.click(10, 300)
  await expect(sheet).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('drawer: bottom panel, scrollable body, close button, and Escape', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'drawer', 'light', direction)
    const trigger = page.getByRole('button', { name: 'Share' })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const drawer = page.getByRole('dialog', { name: 'Share this page' })
    await expect(drawer).toBeVisible()
    await expect.poll(() => containsFocus(drawer)).toBe(true)
    await settleAnimations(page)
    const layout = await drawer.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      const body = element.querySelector('.benos-drawer__body') as HTMLElement
      return {
        bottom: rect.bottom,
        height: rect.height,
        viewport: innerHeight,
        scrollable: body.scrollHeight > body.clientHeight,
        overflow: getComputedStyle(body).overflowY,
      }
    })
    expect(layout.bottom).toBeCloseTo(layout.viewport, 0)
    expect(layout.height).toBeLessThanOrEqual(layout.viewport * 0.85 + 1)
    expect(layout.scrollable).toBe(true)
    expect(layout.overflow).toBe('auto')
    // A scrolling body with no controls must still be reachable by keyboard.
    await expect(drawer.locator('.benos-drawer__body')).toHaveAttribute(
      'tabindex',
      '0',
    )
    await expect(drawer.locator('.benos-drawer__handle')).toHaveAttribute(
      'aria-hidden',
      'true',
    )

    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
    await expect(trigger).toBeFocused()

    await trigger.click()
    await drawer.getByRole('button', { name: 'Close' }).click()
    await expect(drawer).toBeHidden()
    await expect(trigger).toBeFocused()
  }
})

test('drawer: dragging the handle down dismisses, a short drag settles back', async ({
  page,
}) => {
  await show(page, 'drawer')
  const trigger = page.getByRole('button', { name: 'Share' })
  await trigger.click()
  const drawer = page.getByRole('dialog', { name: 'Share this page' })
  await expect(drawer).toBeVisible()
  await settleAnimations(page)
  const handle = drawer.locator('.benos-drawer__handle')
  const box = await handle.boundingBox()
  if (!box) throw new Error('Drawer handle is not laid out')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2

  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 30, { steps: 3 })
  await page.mouse.up()
  await expect(drawer).toBeVisible()
  await expect(drawer).not.toHaveAttribute('style', /translateY/)
  // Let the panel finish settling back so the handle is under the pointer.
  await settleAnimations(page)

  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 200, { steps: 5 })
  await page.mouse.up()
  await expect(drawer).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('hover-card: opens after the hover delay and stays open over the card', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'hover-card', 'light', direction)
    await page.mouse.move(1, 1)
    const link = page.getByRole('link', { name: 'Amina Saleh' })
    const card = page.locator('.benos-hover-card__content')
    await link.hover()
    await page.waitForTimeout(250)
    await expect(card).toHaveCount(0)
    await expect(card).toBeVisible()
    await expect(card).toContainText('Design systems lead.')
    await settleAnimations(page)

    const linkBox = await link.boundingBox()
    const cardBox = await card.boundingBox()
    if (!linkBox || !cardBox) throw new Error('Hover card is not laid out')
    expect(cardBox.y).toBeGreaterThanOrEqual(linkBox.y + linkBox.height)
    if (direction === 'ltr')
      expect(Math.abs(cardBox.x - linkBox.x)).toBeLessThan(2)
    else
      expect(
        Math.abs(cardBox.x + cardBox.width - (linkBox.x + linkBox.width)),
      ).toBeLessThan(2)

    // Moving onto the card keeps it open past the close delay.
    await page.mouse.move(
      cardBox.x + cardBox.width / 2,
      cardBox.y + cardBox.height / 2,
      {
        steps: 4,
      },
    )
    await page.waitForTimeout(500)
    await expect(card).toBeVisible()

    await page.locator('#batch-far').hover()
    await expect(card).toBeHidden()
  }
})

test('hover-card: keyboard focus opens without moving focus, Escape closes', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'hover-card', 'light', direction)
    const link = page.getByRole('link', { name: 'Amina Saleh' })
    const card = page.locator('.benos-hover-card__content')
    await link.focus()
    await expect(card).toBeVisible()
    await expect(link).toBeFocused()
    await expect(card).not.toHaveAttribute('role', /.+/)
    await page.keyboard.press('Escape')
    await expect(card).toBeHidden()
    await expect(link).toBeFocused()

    await page.locator('#batch-after').focus()
    await link.focus()
    await expect(card).toBeVisible()
    await page.locator('#batch-after').focus()
    await expect(card).toBeHidden()
    expect(await events(page)).toEqual([
      'open:true',
      'open:false',
      'open:true',
      'open:false',
    ])
  }
})

for (const direction of ['ltr', 'rtl'] as const) {
  test(
    'context-menu: keyboard opening, navigation, and focus return in ' +
      direction,
    async ({ page }) => {
      await show(page, 'context-menu', 'light', direction)
      const area = page.getByRole('group', { name: 'Report file' })
      await expect(area).toHaveAttribute('tabindex', '0')
      await expect(area).toHaveAccessibleDescription(
        'Press Shift+F10 or the Menu key to open the context menu.',
      )
      await area.focus()
      await page.keyboard.press('Shift+F10')
      const menu = page.getByRole('menu', { name: 'Report file' })
      await expect(menu).toBeVisible()
      await expect(menu).toBeFocused()
      await expect(menu).toHaveAttribute(
        'aria-activedescendant',
        'batch-context-menu/open',
      )

      const areaBox = await area.boundingBox()
      const menuBox = await menu.boundingBox()
      if (!areaBox || !menuBox) throw new Error('Context menu is not laid out')
      if (direction === 'ltr')
        expect(Math.abs(menuBox.x - areaBox.x)).toBeLessThan(2)
      else
        expect(
          Math.abs(menuBox.x + menuBox.width - (areaBox.x + areaBox.width)),
        ).toBeLessThan(2)

      await menu.press('ArrowDown')
      await expect(menu).toHaveAttribute(
        'aria-activedescendant',
        'batch-context-menu/rename',
      )
      await menu.press('End')
      await expect(menu).toHaveAttribute(
        'aria-activedescendant',
        'batch-context-menu/share',
      )
      await menu.press('Home')
      await expect(menu).toHaveAttribute(
        'aria-activedescendant',
        'batch-context-menu/open',
      )
      await menu.press('s')
      await expect(menu).toHaveAttribute(
        'aria-activedescendant',
        'batch-context-menu/share',
      )
      await page.keyboard.press('Escape')
      await expect(menu).toBeHidden()
      await expect(area).toBeFocused()

      await page.keyboard.press('ContextMenu')
      await expect(menu).toBeVisible()
      await menu.press('ArrowDown')
      await menu.press('Enter')
      await expect(menu).toBeHidden()
      await expect(area).toBeFocused()
      expect(await events(page)).toEqual(['select:rename'])
    },
  )
}

test('context-menu: right-click opens at the pointer, disabled items are skipped', async ({
  page,
}) => {
  await show(page, 'context-menu')
  const area = page.getByRole('group', { name: 'Report file' })
  const box = await area.boundingBox()
  if (!box) throw new Error('Context menu area is not laid out')
  await area.click({ button: 'right', position: { x: 40, y: 30 } })
  const menu = page.getByRole('menu', { name: 'Report file' })
  await expect(menu).toBeVisible()
  // The enter animation scales the menu; measure its final box.
  await settleAnimations(page)
  const menuBox = await menu.boundingBox()
  if (!menuBox) throw new Error('Context menu is not laid out')
  expect(Math.abs(menuBox.x - (box.x + 40))).toBeLessThan(3)
  expect(Math.abs(menuBox.y - (box.y + 30))).toBeLessThan(3)
  await expect(menu.getByRole('menuitem', { name: 'Delete' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await menu.press('End')
  await expect(menu).toHaveAttribute(
    'aria-activedescendant',
    'batch-context-menu/share',
  )
  await menu.getByRole('menuitem', { name: 'Open' }).click()
  await expect(menu).toBeHidden()
  expect(await events(page)).toEqual(['select:open'])
})

test('collapsible: disclosure semantics, keyboard, controlled and disabled', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'collapsible', 'light', direction)
    const trigger = page.getByRole('button', { name: 'Advanced settings' })
    const contentId = await trigger.getAttribute('aria-controls')
    if (!contentId) throw new Error('Collapsible trigger has no aria-controls')
    const content = page.locator('[id="' + contentId + '"]')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(content).toBeHidden()
    await expect(content).toHaveAttribute('hidden', '')

    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(content).toBeVisible()
    await expect(content).toHaveText('These options are rarely needed.')
    await page.keyboard.press('Space')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(content).toBeHidden()

    // The chevron sits at the inline end of the trigger.
    const label = await trigger
      .locator('.benos-collapsible__label')
      .boundingBox()
    const chevron = await trigger
      .locator('.benos-collapsible__chevron')
      .boundingBox()
    if (!label || !chevron)
      throw new Error('Collapsible trigger is not laid out')
    if (direction === 'ltr') expect(chevron.x).toBeGreaterThan(label.x)
    else expect(chevron.x).toBeLessThan(label.x)

    await expect(
      page.getByRole('button', { name: 'Open by default' }),
    ).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByText('Visible from the start.')).toBeVisible()

    const controlled = page.getByRole('button', { name: 'Controlled section' })
    await controlled.click()
    await expect(controlled).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByText('Controlled content.')).toBeVisible()
    await page.evaluate(() => window.__benosBatchSix.setControlledOpen(false))
    await expect(controlled).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByText('Controlled content.')).toBeHidden()
    expect(await events(page)).toEqual(['open:true'])

    const disabled = page.getByRole('button', { name: 'Disabled section' })
    await expect(disabled).toBeDisabled()
    await disabled.click({ force: true })
    await expect(disabled).toHaveAttribute('aria-expanded', 'false')
    await expect(page.getByText('Never shown.')).toBeHidden()
  }
})

test('reduced motion turns off overlay animation and chevron transition', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const surfaces: Record<Exclude<Name, 'collapsible'>, string> = {
    'alert-dialog': '.benos-alert-dialog__content',
    sheet: '.benos-sheet__content',
    drawer: '.benos-drawer__content',
    'hover-card': '.benos-hover-card__content',
    'context-menu': '.benos-context-menu__content',
  }
  for (const direction of ['ltr', 'rtl'] as const) {
    for (const [name, selector] of Object.entries(surfaces) as [
      Name,
      string,
    ][]) {
      await show(page, name, 'light', direction)
      await openOverlay(page, name)
      await expect(page.locator(selector)).toHaveCSS('animation-name', 'none')
    }
  }
  await show(page, 'collapsible')
  await expect(
    page.locator('#batch-collapsible .benos-collapsible__chevron'),
  ).toHaveCSS('transition-duration', '0s')
})

test('overlays clean up their portal host on dispose', async ({ page }) => {
  await show(page, 'sheet')
  await openOverlay(page, 'sheet')
  await show(page, 'collapsible')
  await expect(page.locator('[data-benos-overlay-host]')).toHaveCount(0)
})

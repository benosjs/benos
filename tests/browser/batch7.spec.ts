import { expect, test, type Page } from '@playwright/test'
import {
  expectNoAxeViolations,
  renderFixture,
  themeDirections,
} from './catalog-helpers.js'
import type { Direction, Theme } from './catalog-helpers.js'

const names = [
  'slider',
  'toggle',
  'toggle-group',
  'input-otp',
  'native-select',
  'input-group',
  'button-group',
  'combobox',
] as const
type Name = (typeof names)[number]

const refIds: Record<Name, string> = {
  slider: 'batch-slider',
  toggle: 'batch-toggle',
  'toggle-group': 'batch-toggle-group',
  'input-otp': 'batch-otp',
  'native-select': 'batch-native-select',
  'input-group': 'batch-input-group',
  'button-group': 'batch-button-group',
  combobox: 'batch-combobox',
}

function show(
  page: Page,
  name: Name,
  theme: Theme = 'light',
  direction: Direction = 'ltr',
) {
  return renderFixture(
    page,
    '/tests/browser/batch7-fixture.html',
    '__benosBatchSeven',
    name,
    theme,
    direction,
  )
}

const changes = (page: Page) =>
  page.evaluate(() => window.__benosBatchSeven.changes())
const formData = (page: Page) =>
  page.evaluate(() => window.__benosBatchSeven.formData('batch-form'))

/** Extra interaction before axe, so open and pressed states are scanned too. */
const prepareForAxe: Partial<Record<Name, (page: Page) => Promise<void>>> = {
  'toggle-group': async (page) => {
    await page.getByRole('button', { name: 'Bold' }).click()
    await expect(page.getByRole('button', { name: 'Bold' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
  combobox: async (page) => {
    await page.getByRole('combobox', { name: 'City' }).focus()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('listbox', { name: 'City' })).toBeVisible()
  },
  'input-otp': async (page) => {
    await page.getByLabel('Verification code').focus()
    await page.keyboard.type('12')
  },
}

for (const name of names) {
  test(name + ': axe in light, dark, and RTL', async ({ page }) => {
    for (const [theme, direction] of themeDirections) {
      await show(page, name, theme, direction)
      await expectNoAxeViolations(page)
      const prepare = prepareForAxe[name]
      if (prepare) {
        await prepare(page)
        await expectNoAxeViolations(page)
      }
    }
  })

  test(name + ': callback ref runs once', async ({ page }) => {
    await show(page, name)
    await expect
      .poll(() => page.evaluate(() => window.__benosBatchSeven.refId()))
      .toBe(refIds[name])
    expect(await page.evaluate(() => window.__benosBatchSeven.refCount())).toBe(
      1,
    )
  })
}

// ---------------------------------------------------------------- slider

test('slider: labelled range input, value text, and keyboard', async ({
  page,
}) => {
  await show(page, 'slider')
  const slider = page.getByRole('slider', { name: 'Volume' })
  await expect(slider).toHaveAttribute('type', 'range')
  await expect(slider).toHaveValue('25')
  await expect(slider).toHaveAttribute('aria-valuetext', '25%')
  const output = page.locator('#batch-form .benos-slider__value').first()
  await expect(output).toHaveText('25%')
  await slider.focus()
  await page.keyboard.press('ArrowUp')
  await expect(slider).toHaveValue('26')
  await expect(slider).toHaveAttribute('aria-valuetext', '26%')
  await expect(output).toHaveText('26%')
  await page.keyboard.press('End')
  await expect(slider).toHaveValue('100')
  await page.keyboard.press('Home')
  await expect(slider).toHaveValue('0')
  expect(await changes(page)).toEqual([26, 100, 0])

  const steps = page.getByRole('slider', { name: 'Rating' })
  await expect(steps).not.toHaveAttribute('aria-valuetext', /.*/)
  await steps.focus()
  await page.keyboard.press('ArrowUp')
  await expect(steps).toHaveValue('6')
  await expect(page.getByRole('slider', { name: 'Locked' })).toBeDisabled()
})

test('slider: native Left/Right arrow keys in LTR and RTL', async ({
  page,
  browserName,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'slider', 'light', direction)
    const slider = page.getByRole('slider', { name: 'Volume' })
    await slider.focus()
    // Chromium and Firefox follow the visual direction of a mirrored range
    // in RTL. WebKit's native range keeps ArrowRight = increase even though
    // its track is mirrored (recorded in the batch 7 checkpoint).
    const mirrored = direction === 'rtl' && browserName !== 'webkit'
    await page.keyboard.press('ArrowRight')
    await expect(slider).toHaveValue(mirrored ? '24' : '26')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await expect(slider).toHaveValue(mirrored ? '26' : '24')
  }
})

test('slider: fill and thumb start on the inline start in LTR and RTL', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'slider', 'light', direction)
    const geometry = await page
      .locator('#batch-form .benos-slider')
      .first()
      .evaluate((root) => {
        const track = (
          root.querySelector('.benos-slider__track') as HTMLElement
        ).getBoundingClientRect()
        const range = (
          root.querySelector('.benos-slider__range') as HTMLElement
        ).getBoundingClientRect()
        const input = (
          root.querySelector('.benos-slider__input') as HTMLElement
        ).getBoundingClientRect()
        return {
          trackLeft: track.left,
          trackRight: track.right,
          rangeLeft: range.left,
          rangeRight: range.right,
          inputTop: input.top,
          inputHeight: input.height,
        }
      })
    // The fill grows from the inline-start edge of the track.
    if (direction === 'ltr') {
      expect(Math.abs(geometry.rangeLeft - geometry.trackLeft)).toBeLessThan(1)
    } else {
      expect(Math.abs(geometry.rangeRight - geometry.trackRight)).toBeLessThan(
        1,
      )
    }
    // Clicking where the fill ends lands on the thumb: the native range and
    // the fill mirror together.
    const fillEnd =
      direction === 'ltr' ? geometry.rangeRight : geometry.rangeLeft
    await page.mouse.click(
      fillEnd,
      geometry.inputTop + geometry.inputHeight / 2,
    )
    const slider = page.getByRole('slider', { name: 'Volume' })
    const value = Number(await slider.inputValue())
    expect(Math.abs(value - 25)).toBeLessThanOrEqual(1)
    // Clicking the inline-start end of the track sets the minimum.
    const startEdge =
      direction === 'ltr' ? geometry.trackLeft + 2 : geometry.trackRight - 2
    await page.mouse.click(
      startEdge,
      geometry.inputTop + geometry.inputHeight / 2,
    )
    await expect(slider).toHaveValue('0')
  }
})

test('slider: submits and resets with its form', async ({ page }) => {
  await show(page, 'slider')
  expect(await formData(page)).toEqual([
    ['volume', '25'],
    ['rating', '4'],
  ])
  const slider = page.getByRole('slider', { name: 'Volume' })
  await slider.focus()
  await page.keyboard.press('End')
  expect(await formData(page)).toContainEqual(['volume', '100'])
  await page.locator('#batch-reset').click()
  await expect(slider).toHaveValue('25')
  await expect(
    page.locator('#batch-form .benos-slider__value').first(),
  ).toHaveText('25%')
})

// ---------------------------------------------------------------- toggle

test('toggle: aria-pressed follows clicks, Space, and Enter', async ({
  page,
}) => {
  await show(page, 'toggle')
  const bold = page.getByRole('button', { name: 'Bold' })
  await expect(bold).toHaveAttribute('aria-pressed', 'false')
  await bold.click()
  await expect(bold).toHaveAttribute('aria-pressed', 'true')
  await expect(bold).toHaveAttribute('data-state', 'on')
  await bold.focus()
  await page.keyboard.press('Space')
  await expect(bold).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('Enter')
  await expect(bold).toHaveAttribute('aria-pressed', 'true')
  expect(await changes(page)).toEqual([true, false, true])
  await expect(page.getByRole('button', { name: 'Pinned' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('#batch-toggle-outline')).toHaveClass(
    /benos-toggle--outline/,
  )
  const locked = page.getByRole('button', { name: 'Locked' })
  await expect(locked).toBeDisabled()
  await expect(locked).toHaveAttribute('aria-pressed', 'false')
})

// ---------------------------------------------------------------- toggle group

test('toggle-group: single mode presses one item and allows deselect', async ({
  page,
}) => {
  await show(page, 'toggle-group')
  const group = page.getByRole('group', { name: 'Alignment' })
  const start = group.getByRole('button', { name: 'Start' })
  const center = group.getByRole('button', { name: 'Center' })
  await expect(center).toHaveAttribute('aria-pressed', 'true')
  await expect(start).toHaveAttribute('aria-pressed', 'false')
  await start.click()
  await expect(start).toHaveAttribute('aria-pressed', 'true')
  await expect(center).toHaveAttribute('aria-pressed', 'false')
  await start.click()
  await expect(start).toHaveAttribute('aria-pressed', 'false')
  expect(await changes(page)).toEqual([['start'], []])

  const view = page.getByRole('group', { name: 'View' })
  const list = view.getByRole('button', { name: 'List' })
  await list.click()
  await expect(list).toHaveAttribute('aria-pressed', 'true')
  await view.getByRole('button', { name: 'Grid' }).click()
  await expect(list).toHaveAttribute('aria-pressed', 'false')
  await expect(view).toHaveAttribute('data-orientation', 'vertical')
})

test('toggle-group: multiple mode, disabled items, and form values', async ({
  page,
}) => {
  await show(page, 'toggle-group')
  const group = page.getByRole('group', { name: 'Formatting' })
  await group.getByRole('button', { name: 'Bold' }).click()
  await group.getByRole('button', { name: 'Underline' }).click()
  await expect(group.locator('[aria-pressed="true"]')).toHaveCount(2)
  await expect(group.getByRole('button', { name: 'Italic' })).toBeDisabled()
  expect(await formData(page)).toEqual([
    ['align', 'center'],
    ['format', 'bold'],
    ['format', 'underline'],
  ])
  await group.getByRole('button', { name: 'Bold' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(group.getByRole('button', { name: 'Underline' })).toBeFocused()
})

test('toggle-group: roving focus with arrows, Home, End in LTR and RTL', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'toggle-group', 'light', direction)
    const group = page.getByRole('group', { name: 'Alignment' })
    const item = (name: string) => group.getByRole('button', { name })
    await expect(group.locator('[tabindex="0"]')).toHaveCount(1)
    // The pressed item is the group's tab stop.
    await page.locator('#batch-before').focus()
    await page.keyboard.press('Tab')
    await expect(item('Center')).toBeFocused()
    const forward = direction === 'ltr' ? 'ArrowRight' : 'ArrowLeft'
    const backward = direction === 'ltr' ? 'ArrowLeft' : 'ArrowRight'
    await page.keyboard.press(forward)
    await expect(item('End')).toBeFocused()
    await page.keyboard.press(forward)
    await expect(item('Start')).toBeFocused()
    await page.keyboard.press(backward)
    await expect(item('End')).toBeFocused()
    await page.keyboard.press('Home')
    await expect(item('Start')).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(item('Center')).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(item('Start')).toBeFocused()
    await page.keyboard.press('End')
    await expect(item('End')).toBeFocused()
    await expect(item('End')).toHaveAttribute('tabindex', '0')
    await expect(item('Center')).toHaveAttribute('tabindex', '-1')
    await page.keyboard.press('Space')
    await expect(item('End')).toHaveAttribute('aria-pressed', 'true')
    // Without looping, the vertical group stops at its ends.
    const view = page.getByRole('group', { name: 'View' })
    await view.getByRole('button', { name: 'Grid' }).focus()
    await page.keyboard.press('ArrowDown')
    await expect(view.getByRole('button', { name: 'Grid' })).toBeFocused()
  }
})

// ---------------------------------------------------------------- input otp

test('input-otp: one labelled input with one-time-code hints', async ({
  page,
}) => {
  await show(page, 'input-otp')
  const input = page.getByLabel('Verification code')
  await expect(input).toHaveAttribute('id', 'batch-otp')
  await expect(input).toHaveAttribute('autocomplete', 'one-time-code')
  await expect(input).toHaveAttribute('inputmode', 'numeric')
  await expect(input).toHaveAttribute('maxlength', '6')
  await expect(
    page.locator('#batch-form .benos-input-otp__slots').first(),
  ).toHaveAttribute('aria-hidden', 'true')
  await expect(
    page
      .locator('#batch-form .benos-input-otp')
      .first()
      .locator('.benos-input-otp__slot'),
  ).toHaveCount(6)
  const letters = page.getByLabel('Recovery code')
  await expect(letters).toHaveValue('AB')
  await expect(letters).toHaveAttribute('aria-invalid', 'true')
  await expect(letters).toHaveAttribute('inputmode', 'text')
  await expect(page.getByLabel('Locked code')).toBeDisabled()
})

test('input-otp: typing, filtering, Backspace, slots, and completion', async ({
  page,
}) => {
  await show(page, 'input-otp')
  const input = page.getByLabel('Verification code')
  const root = page.locator('.benos-input-otp').first()
  const slots = root.locator('.benos-input-otp__slot')
  await input.focus()
  await page.keyboard.type('1a2 3')
  await expect(input).toHaveValue('123')
  await expect(slots).toHaveText(['1', '2', '3', '', '', ''])
  await expect(slots.nth(3)).toHaveAttribute('data-active', 'true')
  await expect(root.locator('.benos-input-otp__caret')).toHaveCount(1)
  await page.keyboard.press('Backspace')
  await expect(input).toHaveValue('12')
  await expect(slots.nth(2)).toHaveAttribute('data-active', 'true')
  await page.keyboard.type('34567')
  await expect(input).toHaveValue('123456')
  await expect(slots.nth(5)).toHaveText('6')
  expect(await changes(page)).toEqual(['123456'])
  expect(await formData(page)).toContainEqual(['code', '123456'])
  await input.blur()
  await expect(root.locator('[data-active]')).toHaveCount(0)
})

test('input-otp: pasting a full code fills every slot', async ({ page }) => {
  await show(page, 'input-otp')
  const input = page.getByLabel('Verification code')
  await input.focus()
  await input.evaluate((element) => {
    const data = new DataTransfer()
    data.setData('text/plain', ' 987-654 ')
    const event = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
    })
    // Firefox ignores clipboardData in the constructor.
    Object.defineProperty(event, 'clipboardData', { value: data })
    element.dispatchEvent(event)
  })
  await expect(input).toHaveValue('987654')
  await expect(
    page.locator('.benos-input-otp').first().locator('.benos-input-otp__slot'),
  ).toHaveText(['9', '8', '7', '6', '5', '4'])
  expect(await changes(page)).toEqual(['987654'])
  const letters = page.getByLabel('Recovery code')
  await letters.focus()
  await page.keyboard.type('c1')
  await expect(letters).toHaveValue('AB1')
})

test('input-otp: slots stay left to right in RTL', async ({ page }) => {
  await show(page, 'input-otp', 'light', 'rtl')
  const input = page.getByLabel('Verification code')
  await input.focus()
  await page.keyboard.type('12')
  const lefts = await page
    .locator('.benos-input-otp')
    .first()
    .locator('.benos-input-otp__slot')
    .evaluateAll((slots) =>
      slots.map((slot) => slot.getBoundingClientRect().left),
    )
  expect(lefts).toEqual([...lefts].sort((a, b) => a - b))
  await expect(
    page
      .locator('.benos-input-otp')
      .first()
      .locator('.benos-input-otp__slot')
      .first(),
  ).toHaveText('1')
})

// ---------------------------------------------------------------- native select

test('native-select: label, options, groups, value, and form', async ({
  page,
}) => {
  await show(page, 'native-select')
  const select = page.getByLabel('Region')
  await expect(select).toHaveValue('eu')
  await expect(select.locator('optgroup[label="Asia"] option')).toHaveCount(2)
  await expect(select.locator('option[value="sg"]')).toBeDisabled()
  await select.selectOption('jp')
  expect(await changes(page)).toEqual(['jp'])
  expect(await formData(page)).toEqual([
    ['region', 'jp'],
    ['size', 's'],
  ])
  const size = page.getByLabel('Size')
  await expect(size).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByLabel('Locked')).toBeDisabled()
})

test('native-select: chevron sits at the inline end in LTR and RTL', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'native-select', 'light', direction)
    const edges = await page
      .locator('.benos-native-select')
      .first()
      .evaluate((root) => {
        const select = (
          root.querySelector('select') as HTMLElement
        ).getBoundingClientRect()
        const chevron = (
          root.querySelector('.benos-native-select__chevron') as HTMLElement
        ).getBoundingClientRect()
        return {
          toLeft: chevron.left - select.left,
          toRight: select.right - chevron.right,
        }
      })
    if (direction === 'ltr') expect(edges.toRight).toBeLessThan(edges.toLeft)
    else expect(edges.toLeft).toBeLessThan(edges.toRight)
  }
})

// ---------------------------------------------------------------- input group

test('input-group: label, addon descriptions, focus ring, and action', async ({
  page,
}) => {
  await show(page, 'input-group')
  const input = page.getByLabel('Website')
  await expect(input).toHaveAttribute('id', 'batch-input-group')
  await expect(input).toHaveAccessibleDescription('https:// .com')
  const group = page.locator('.benos-input-group').first()
  await input.focus()
  await expect
    .poll(() =>
      group.evaluate((element) => getComputedStyle(element).outlineStyle),
    )
    .toBe('solid')
  await page.getByRole('button', { name: 'Copy' }).click()
  expect(await changes(page)).toEqual(['key-123'])
  await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByLabel('Locked')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Search' })).toBeDisabled()
  // Clicking an addon focuses the input.
  await page.locator('#batch-input-group-start').click()
  await expect(input).toBeFocused()
})

test('input-group: start addon is on the inline start in RTL', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'input-group', 'light', direction)
    const startBox = await page
      .locator('#batch-input-group-start')
      .boundingBox()
    const inputBox = await page.locator('#batch-input-group').boundingBox()
    const endBox = await page.locator('#batch-input-group-end').boundingBox()
    if (!startBox || !inputBox || !endBox) throw new Error('missing boxes')
    if (direction === 'ltr') {
      expect(startBox.x).toBeLessThan(inputBox.x)
      expect(endBox.x).toBeGreaterThan(inputBox.x)
    } else {
      expect(startBox.x).toBeGreaterThan(inputBox.x)
      expect(endBox.x).toBeLessThan(inputBox.x)
    }
  }
})

// ---------------------------------------------------------------- button group

test('button-group: named group with joined, mirrored corners', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'button-group', 'light', direction)
    const group = page.getByRole('group', { name: 'Pagination' })
    await expect(group.getByRole('button')).toHaveCount(3)
    const radii = await group.getByRole('button').evaluateAll((buttons) =>
      buttons.map((button) => {
        const style = getComputedStyle(button)
        return {
          left: parseFloat(style.borderTopLeftRadius),
          right: parseFloat(style.borderTopRightRadius),
        }
      }),
    )
    const [first, middle, last] = radii
    expect(middle).toEqual({ left: 0, right: 0 })
    if (direction === 'ltr') {
      expect(first?.left).toBeGreaterThan(0)
      expect(first?.right).toBe(0)
      expect(last?.right).toBeGreaterThan(0)
      expect(last?.left).toBe(0)
    } else {
      expect(first?.right).toBeGreaterThan(0)
      expect(first?.left).toBe(0)
      expect(last?.left).toBeGreaterThan(0)
      expect(last?.right).toBe(0)
    }
    const vertical = page.getByRole('group', { name: 'Actions' })
    await expect(vertical).toHaveAttribute('data-orientation', 'vertical')
    const top = await vertical
      .getByRole('button')
      .first()
      .evaluate((button) => {
        const style = getComputedStyle(button)
        return [
          parseFloat(style.borderTopLeftRadius),
          parseFloat(style.borderBottomLeftRadius),
        ]
      })
    expect(top[0]).toBeGreaterThan(0)
    expect(top[1]).toBe(0)
  }
})

// ---------------------------------------------------------------- combobox

test('combobox: ARIA wiring and filtering ignores case and accents', async ({
  page,
}) => {
  await show(page, 'combobox')
  const input = page.getByRole('combobox', { name: 'City' })
  await expect(input).toHaveAttribute('aria-expanded', 'false')
  await expect(input).toHaveAttribute('aria-autocomplete', 'list')
  const listId = await input.getAttribute('aria-controls')
  expect(listId).toBeTruthy()
  await expect(page.locator('#' + listId)).toHaveAttribute('role', 'listbox')
  await input.fill('MONTRE')
  await expect(input).toHaveAttribute('aria-expanded', 'true')
  const listbox = page.getByRole('listbox', { name: 'City' })
  await expect(listbox.getByRole('option')).toHaveText(['Montréal'])
  await input.fill('sao')
  await expect(listbox.getByRole('option')).toHaveText(['São Paulo'])
  await input.fill('xyz')
  await expect(page.getByRole('status')).toHaveText('No results.')
  await expect(listbox).toBeHidden()
  await input.fill('')
  await expect(listbox.getByRole('option')).toHaveCount(6)
})

test('combobox: arrow keys, Enter, Escape, Alt+ArrowDown in LTR and RTL', async ({
  page,
}) => {
  for (const direction of ['ltr', 'rtl'] as const) {
    await show(page, 'combobox', 'light', direction)
    const input = page.getByRole('combobox', { name: 'City' })
    const listbox = page.getByRole('listbox', { name: 'City' })
    const active = () => input.getAttribute('aria-activedescendant')
    const option = (name: string) => listbox.getByRole('option', { name })
    await input.focus()
    await page.keyboard.press('Alt+ArrowDown')
    await expect(input).toHaveAttribute('aria-expanded', 'true')
    await expect(input).not.toHaveAttribute('aria-activedescendant', /.+/)
    await page.keyboard.press('Escape')
    await expect(input).toHaveAttribute('aria-expanded', 'false')

    await page.keyboard.press('ArrowDown')
    await expect(listbox).toBeVisible()
    expect(await active()).toBe(await option('Beirut').getAttribute('id'))
    await expect(option('Beirut')).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowDown')
    expect(await active()).toBe(await option('Bogotá').getAttribute('id'))
    await expect(option('Beirut')).toHaveAttribute('aria-selected', 'false')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowUp')
    // Wraps to the last enabled option.
    expect(await active()).toBe(await option('Amsterdam').getAttribute('id'))
    await page.keyboard.press('ArrowUp')
    // Skips the disabled option.
    expect(await active()).toBe(await option('São Paulo').getAttribute('id'))
    await page.keyboard.press('End')
    await expect(input).not.toHaveAttribute('aria-activedescendant', /.+/)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(input).toHaveValue('Beirut')
    await expect(input).toHaveAttribute('aria-expanded', 'false')
    expect(await formData(page)).toEqual([['city', 'beirut']])

    // Escape closes first, then clears.
    await input.fill('bog')
    await expect(listbox.getByRole('option')).toHaveText(['Bogotá'])
    await page.keyboard.press('Escape')
    await expect(input).toHaveAttribute('aria-expanded', 'false')
    await expect(input).toHaveValue('bog')
    await page.keyboard.press('Escape')
    await expect(input).toHaveValue('')
    expect(await changes(page)).toEqual(['beirut', null])
    expect(await formData(page)).toEqual([['city', '']])
  }
})

test('combobox: pointer selection keeps focus, skips disabled options', async ({
  page,
}) => {
  await show(page, 'combobox')
  const input = page.getByRole('combobox', { name: 'City' })
  await page.getByRole('button', { name: 'Show options' }).click()
  await expect(input).toBeFocused()
  const listbox = page.getByRole('listbox', { name: 'City' })
  await expect(listbox.getByRole('option')).toHaveCount(6)
  // Playwright refuses to click aria-disabled elements without force.
  await listbox.getByRole('option', { name: 'Zürich' }).click({ force: true })
  await expect(listbox).toBeVisible()
  await expect(listbox.getByRole('option', { name: 'Zürich' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await listbox.getByRole('option', { name: 'Bogotá' }).click()
  await expect(input).toHaveValue('Bogotá')
  await expect(input).toBeFocused()
  await expect(listbox).toBeHidden()
  await page.getByRole('button', { name: 'Show options' }).click()
  await expect(listbox.getByRole('option', { name: 'Bogotá' })).toHaveAttribute(
    'data-checked',
    'true',
  )
  expect(await changes(page)).toEqual(['bogota'])
})

test('combobox: leaving with unmatched text restores the selection', async ({
  page,
}) => {
  await show(page, 'combobox')
  const input = page.getByRole('combobox', { name: 'City' })
  await input.focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(input).toHaveValue('Beirut')
  await input.fill('nowhere')
  await page.locator('#batch-after').focus()
  await expect(input).toHaveValue('Beirut')
  await expect(input).toHaveAttribute('aria-expanded', 'false')
  await input.fill('')
  await page.locator('#batch-after').focus()
  expect(await changes(page)).toEqual(['beirut', null])
})

test('combobox: popup sits under the input across the same width in RTL', async ({
  page,
}) => {
  await show(page, 'combobox', 'light', 'rtl')
  await page.getByRole('combobox', { name: 'City' }).focus()
  await page.keyboard.press('ArrowDown')
  const control = await page.locator('.benos-combobox__control').boundingBox()
  const popup = await page.locator('.benos-combobox__popup').boundingBox()
  if (!control || !popup) throw new Error('missing boxes')
  expect(popup.y).toBeGreaterThanOrEqual(control.y + control.height)
  expect(Math.abs(popup.x - control.x)).toBeLessThan(1)
  expect(Math.abs(popup.width - control.width)).toBeLessThan(1)
})

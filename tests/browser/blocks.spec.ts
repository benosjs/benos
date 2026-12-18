import { expect, test, type Locator, type Page } from '@playwright/test'
import {
  expectNoAxeViolations,
  renderFixture,
  themeDirections,
} from './catalog-helpers.js'
import type { Direction, Theme } from './catalog-helpers.js'

const names = [
  'auth',
  'dashboard',
  'settings',
  'data-table',
  'marketing',
  'checkout',
] as const
type Name = (typeof names)[number]

const refIds: Record<Name, string> = {
  auth: 'block-auth',
  dashboard: 'block-dashboard',
  settings: 'block-settings',
  'data-table': 'block-table',
  marketing: 'block-marketing',
  checkout: 'block-checkout',
}

function show(
  page: Page,
  name: Name,
  theme: Theme = 'light',
  direction: Direction = 'ltr',
) {
  return renderFixture(
    page,
    '/tests/browser/blocks-fixture.html',
    '__benosBlocks',
    name,
    theme,
    direction,
  )
}

/** `expectNoAxeViolations` waits for running transitions before measuring. */
async function expectAccessible(page: Page): Promise<void> {
  await expectNoAxeViolations(page)
}

/**
 * The checkbox and switch inputs sit under their drawn control, so they are
 * operated from the keyboard, the way a pointer-free user would.
 */
async function press(control: Locator, key: string): Promise<void> {
  await control.focus()
  await control.press(key)
}

const events = (page: Page) =>
  page.evaluate(() => window.__benosBlocks.events())

for (const name of names) {
  test(name + ': axe in light, dark, and RTL', async ({ page }) => {
    for (const [theme, direction] of themeDirections) {
      await show(page, name, theme, direction)
      await expectAccessible(page)
    }
  })

  test(name + ': callback ref runs once', async ({ page }) => {
    await show(page, name)
    await expect
      .poll(() => page.evaluate(() => window.__benosBlocks.refId()))
      .toBe(refIds[name])
    expect(await page.evaluate(() => window.__benosBlocks.refCount())).toBe(1)
  })
}

test.describe('auth', () => {
  test('empty submit shows a focused error summary that links to fields', async ({
    page,
  }) => {
    await show(page, 'auth')
    const block = page.locator('#block-auth')
    await block.getByRole('button', { name: 'Sign in', exact: true }).click()
    const summary = page.locator('#block-auth-summary')
    await expect(summary).toBeFocused()
    await expect(summary).toContainText('Check the highlighted fields')
    await expect(summary.getByRole('link')).toHaveText([
      'Enter your email address.',
      'Enter your password.',
    ])
    const email = block.getByLabel('Email')
    await expect(email).toHaveAttribute('aria-invalid', 'true')
    await expect(email).toHaveAccessibleDescription('Enter your email address.')
    await summary.getByRole('link', { name: 'Enter your password.' }).click()
    await expect(block.getByLabel('Password')).toBeFocused()
    expect(await events(page)).toEqual([])
    await expectAccessible(page)
  })

  test('summary follows edits and valid values reach onSubmit', async ({
    page,
  }) => {
    await show(page, 'auth')
    const block = page.locator('#block-auth')
    await block.getByLabel('Email').fill('ada')
    await block.getByLabel('Password').fill('secret')
    await block.getByLabel('Password').press('Enter')
    const summary = page.locator('#block-auth-summary')
    await expect(summary).toBeFocused()
    await expect(summary.getByRole('link')).toHaveText([
      'Enter an email address like name@example.com.',
    ])
    await block.getByLabel('Email').fill('ada@example.com')
    await expect(summary).toBeHidden()
    await press(block.getByLabel('Keep me signed in on this device'), 'Space')
    await block.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect
      .poll(() => events(page))
      .toEqual(['submit:sign-in:ada@example.com'])
    await expect(
      block.getByRole('link', { name: 'Forgot your password?' }),
    ).toHaveAttribute('href', '#forgot')
  })

  test('sign-up validates the password pair and the terms', async ({
    page,
  }) => {
    await show(page, 'auth')
    const block = page.locator('#block-auth')
    const toggle = block.getByRole('button', { name: 'Create an account' })
    await toggle.click()
    await expect(block.getByRole('heading', { level: 2 })).toHaveText(
      'Create your account',
    )
    // The switch keeps focus so keyboard users are not sent to the page start.
    await expect(
      block.getByRole('button', { name: 'Sign in instead' }),
    ).toBeFocused()
    expect(await events(page)).toEqual(['mode:sign-up'])
    await block.getByLabel('Full name').fill('Ada Lovelace')
    await block.getByLabel('Email').fill('ada@example.com')
    await block.getByLabel('Password', { exact: true }).fill('short')
    await block.getByLabel('Confirm password').fill('other')
    await block.getByRole('button', { name: 'Create account' }).click()
    const summary = page.locator('#block-auth-summary')
    await expect(summary).toBeFocused()
    await expect(summary.getByRole('link')).toHaveText([
      'Use at least 8 characters.',
      'The passwords do not match.',
      'Accept the terms to continue.',
    ])
    await summary
      .getByRole('link', { name: 'Accept the terms to continue.' })
      .click()
    await expect(
      block.getByRole('checkbox', { name: /accept the terms/ }),
    ).toBeFocused()
    await page.keyboard.press('Space')
    await block.getByLabel('Password', { exact: true }).fill('long enough')
    await block.getByLabel('Confirm password').fill('long enough')
    await expect(summary).toBeHidden()
    await block.getByRole('button', { name: 'Create account' }).click()
    await expect
      .poll(() => events(page))
      .toEqual(['mode:sign-up', 'submit:sign-up:ada@example.com'])
  })

  test('server issues land under their field', async ({ page }) => {
    await show(page, 'auth')
    await page.evaluate(() =>
      window.__benosBlocks.rejectWith({
        message: 'Rejected',
        issues: [{ message: 'No account uses this email.', path: ['email'] }],
      }),
    )
    const block = page.locator('#block-auth')
    await block.getByLabel('Email').fill('ghost@example.com')
    await block.getByLabel('Password').fill('whatever')
    await block.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(block.getByLabel('Email')).toHaveAccessibleDescription(
      'No account uses this email.',
    )
  })
})

test.describe('data table', () => {
  const rows = (page: Page) =>
    page.locator('#block-table tbody tr td:nth-child(2)').allTextContents()

  test('filters, sorts, selects, and paginates', async ({ page }) => {
    await show(page, 'data-table')
    const block = page.locator('#block-table')
    const status = block.getByRole('status')
    await expect(status).toHaveText('0 of 7 selected. Showing 1–3 of 7.')
    expect(await rows(page)).toEqual([
      'Ada Lovelace',
      'Grace Hopper',
      'Alan Turing',
    ])

    await block.getByRole('button', { name: 'Next' }).click()
    expect(await rows(page)).toEqual([
      'Katherine Johnson',
      'Linus Torvalds',
      'Margaret Hamilton',
    ])
    await expect(block.getByRole('button', { name: 'Page 2' })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await block.getByLabel('Filter rows').fill('engineer')
    await expect(status).toHaveText('0 of 7 selected. Showing 1–3 of 3.')
    expect(await rows(page)).toEqual([
      'Ada Lovelace',
      'Linus Torvalds',
      'Margaret Hamilton',
    ])
    await expect(
      block.getByRole('navigation', { name: 'Table pages' }),
    ).toHaveCount(0)

    const projects = block.getByRole('columnheader', { name: /Projects/ })
    await projects.getByRole('button').click()
    await expect(projects).toHaveAttribute('aria-sort', 'ascending')
    expect(await rows(page)).toEqual([
      'Ada Lovelace',
      'Margaret Hamilton',
      'Linus Torvalds',
    ])
    await projects.getByRole('button').click()
    await expect(projects).toHaveAttribute('aria-sort', 'descending')
    expect(await rows(page)).toEqual([
      'Linus Torvalds',
      'Margaret Hamilton',
      'Ada Lovelace',
    ])

    await press(
      block.getByRole('checkbox', { name: 'Select Linus Torvalds' }),
      'Space',
    )
    await expect(block.locator('tbody tr').first()).toHaveAttribute(
      'data-state',
      'selected',
    )
    const all = block.getByRole('checkbox', {
      name: 'Select all rows on this page',
    })
    await expect(all).toHaveJSProperty('indeterminate', true)
    await press(all, 'Space')
    await expect(status).toHaveText('3 of 7 selected. Showing 1–3 of 3.')
    await block.getByLabel('Filter rows').fill('')
    await expect(status).toHaveText('3 of 7 selected. Showing 1–3 of 7.')
    expect(await events(page)).toEqual([
      'sort:projects:ascending',
      'sort:projects:descending',
      'selection:p5',
      'selection:p5,p6,p1',
    ])
  })

  test('shows an empty row when nothing matches', async ({ page }) => {
    await show(page, 'data-table')
    const block = page.locator('#block-table')
    await block.getByLabel('Filter rows').fill('nobody')
    await expect(block.locator('tbody')).toHaveText('No rows match the filter.')
    await expect(
      block.getByRole('checkbox', { name: 'Select all rows on this page' }),
    ).toBeDisabled()
    await expectAccessible(page)
  })

  for (const direction of ['ltr', 'rtl'] as const) {
    test(
      'keyboard sort, selection, and paging in ' + direction,
      async ({ page, browserName }) => {
        await show(page, 'data-table', 'light', direction)
        const block = page.locator('#block-table')
        // WebKit's default Tab order skips checkboxes, so the order itself is
        // checked in Chromium and Firefox and WebKit focuses each stop.
        const tabTo = async (target: Locator, presses = 1): Promise<void> => {
          if (browserName === 'webkit') await target.focus()
          else
            for (let index = 0; index < presses; index += 1)
              await page.keyboard.press('Tab')
          await expect(target).toBeFocused()
        }
        await block.getByLabel('Filter rows').focus()
        await tabTo(
          block.getByRole('checkbox', { name: 'Select all rows on this page' }),
        )
        await tabTo(block.getByRole('button', { name: /Name/ }))
        await page.keyboard.press('Enter')
        await expect(
          block.getByRole('columnheader', { name: /Name/ }),
        ).toHaveAttribute('aria-sort', 'ascending')
        await tabTo(
          block.getByRole('checkbox', { name: 'Select Ada Lovelace' }),
          3,
        )
        await page.keyboard.press('Space')
        await expect(
          block.getByRole('checkbox', { name: 'Select Ada Lovelace' }),
        ).toBeChecked()
        await block.getByRole('button', { name: 'Page 3' }).focus()
        await page.keyboard.press('Enter')
        await expect(
          block.getByRole('button', { name: 'Page 3' }),
        ).toHaveAttribute('aria-current', 'page')
        expect(await rows(page)).toEqual(['Margaret Hamilton'])
        // In RTL the table and pagination mirror: the first column is on the right.
        const nameBox = await block
          .getByRole('columnheader', { name: /Name/ })
          .boundingBox()
        const roleBox = await block
          .getByRole('columnheader', { name: /Role/ })
          .boundingBox()
        expect(nameBox && roleBox).toBeTruthy()
        if (nameBox && roleBox)
          expect(
            direction === 'rtl' ? nameBox.x > roleBox.x : nameBox.x < roleBox.x,
          ).toBe(true)
      },
    )
  }
})

test.describe('settings', () => {
  for (const direction of ['ltr', 'rtl'] as const) {
    test('tabs follow arrow keys in ' + direction, async ({ page }) => {
      await show(page, 'settings', 'light', direction)
      const block = page.locator('#block-settings')
      const profile = block.getByRole('tab', { name: 'Profile' })
      await profile.focus()
      await page.keyboard.press(
        direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight',
      )
      const notifications = block.getByRole('tab', { name: 'Notifications' })
      await expect(notifications).toBeFocused()
      await expect(notifications).toHaveAttribute('aria-selected', 'true')
      await expect(
        block.getByRole('switch', { name: 'Mentions' }),
      ).toBeVisible()
      expect(await events(page)).toEqual(['tab:notifications'])
    })
  }

  test('switches save through the form', async ({ page }) => {
    await show(page, 'settings')
    const block = page.locator('#block-settings')
    await block.getByRole('tab', { name: 'Notifications' }).click()
    const digest = block.getByRole('switch', { name: 'Weekly digest' })
    await expect(digest).not.toBeChecked()
    await expect(digest).toHaveAccessibleDescription(
      'A summary of activity every Monday.',
    )
    await digest.focus()
    await page.keyboard.press('Space')
    await expect(digest).toBeChecked()
    await press(block.getByRole('switch', { name: 'Product updates' }), 'Space')
    await block.getByRole('button', { name: 'Save preferences' }).click()
    await expect(
      block.getByRole('status').filter({ hasText: 'Preferences saved.' }),
    ).toBeVisible()
    expect(await events(page)).toEqual([
      'tab:notifications',
      'notifications:mentions,securityAlerts,weeklyDigest',
    ])
    await expect(digest).toBeChecked()
    await expectAccessible(page)
  })

  test('profile validation moves focus to the first invalid field', async ({
    page,
  }) => {
    await show(page, 'settings')
    const block = page.locator('#block-settings')
    const name = block.getByLabel('Display name')
    await expect(name).toHaveValue('Ada')
    await name.fill('')
    await block.getByRole('button', { name: 'Save profile' }).click()
    await expect(name).toBeFocused()
    await expect(name).toHaveAccessibleDescription('Enter a display name.')
    await name.fill('Ada L.')
    await block.getByRole('button', { name: 'Save profile' }).click()
    await expect(
      block.getByRole('status').filter({ hasText: 'Profile saved.' }),
    ).toBeVisible()
    await expect(name).toHaveValue('Ada L.')
    expect(await events(page)).toEqual(['profile:Ada L.'])
  })

  for (const direction of ['ltr', 'rtl'] as const) {
    test(
      'danger zone dialog focus and return in ' + direction,
      async ({ page }) => {
        await show(page, 'settings', 'dark', direction)
        const block = page.locator('#block-settings')
        await block.getByRole('tab', { name: 'Danger zone' }).click()
        const trigger = block.getByRole('button', { name: 'Delete account…' })
        await trigger.focus()
        await page.keyboard.press('Enter')
        const dialog = page.getByRole('alertdialog', {
          name: 'Delete your account?',
        })
        await expect(dialog).toBeVisible()
        await expect(
          dialog.getByRole('button', { name: 'Cancel' }),
        ).toBeFocused()
        await expectAccessible(page)
        await page.keyboard.press('Escape')
        await expect(dialog).toBeHidden()
        await expect(trigger).toBeFocused()
        expect(await events(page)).toEqual(['tab:danger'])

        await page.keyboard.press('Enter')
        await expect(
          dialog.getByRole('button', { name: 'Cancel' }),
        ).toBeFocused()
        await page.keyboard.press('Tab')
        await expect(
          dialog.getByRole('button', { name: 'Delete account' }),
        ).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(dialog).toBeHidden()
        await expect(trigger).toBeFocused()
        expect(await events(page)).toEqual(['tab:danger', 'delete'])
      },
    )
  }
})

test.describe('checkout', () => {
  test('lists every problem, then submits the totals', async ({ page }) => {
    await show(page, 'checkout')
    const block = page.locator('#block-checkout')
    const pay = block.getByRole('button', { name: 'Pay $36.90' })
    await pay.click()
    const summary = page.locator('#block-checkout-errors')
    await expect(summary).toBeFocused()
    await expect(summary.getByRole('link')).toHaveCount(10)
    await expectAccessible(page)

    await block.getByLabel('Email').fill('ada@example.com')
    await block.getByLabel('Full name').fill('Ada Lovelace')
    await block.getByLabel('Street address').fill('12 Analytical Row')
    await block.getByLabel('City').fill('London')
    await block.getByLabel('Postal code').fill('N1 9GU')
    await block.getByLabel('Country or region').selectOption('GB')
    await block.getByLabel('Name on card').fill('Ada Lovelace')
    await block.getByLabel('Card number').fill('4242 4242 4242 4241')
    await block.getByLabel('Expiry date').fill('01/20')
    await block.getByLabel('Security code').fill('12')
    await expect(summary.getByRole('link')).toHaveText([
      'Enter a valid card number.',
      'This card has expired.',
      'Enter the 3 or 4 digit security code.',
    ])
    await summary.getByRole('link', { name: 'This card has expired.' }).click()
    await expect(block.getByLabel('Expiry date')).toBeFocused()

    // A payment provider's published test card; nothing leaves the page.
    await block.getByLabel('Card number').fill('4242 4242 4242 4242')
    await block.getByLabel('Expiry date').fill('12/49')
    await block.getByLabel('Security code').fill('123')
    await expect(summary).toBeHidden()
    await pay.click()
    await expect.poll(() => events(page)).toEqual(['checkout:36.90:GB'])
  })

  test('shows the order summary and a failed submit message', async ({
    page,
  }) => {
    await show(page, 'checkout')
    await page.evaluate(() =>
      window.__benosBlocks.rejectWith(new Error('The card was declined.')),
    )
    const block = page.locator('#block-checkout')
    const summary = block.getByRole('region', { name: 'Order summary' })
    await expect(summary.getByRole('listitem')).toHaveCount(2)
    await expect(summary.getByRole('definition')).toHaveText([
      '$29.00',
      '$5.00',
      '$2.90',
      '$36.90',
    ])
    await block.getByLabel('Email').fill('ada@example.com')
    await block.getByLabel('Full name').fill('Ada Lovelace')
    await block.getByLabel('Street address').fill('12 Analytical Row')
    await block.getByLabel('City').fill('London')
    await block.getByLabel('Postal code').fill('N1 9GU')
    await block.getByLabel('Country or region').selectOption('GB')
    await block.getByLabel('Name on card').fill('Ada Lovelace')
    await block.getByLabel('Card number').fill('4242424242424242')
    await block.getByLabel('Expiry date').fill('12/49')
    await block.getByLabel('Security code').fill('123')
    await block.getByRole('button', { name: 'Pay $36.90' }).click()
    await expect(block.getByRole('alert')).toHaveText('The card was declined.')
  })

  test('keeps card fields left-to-right in RTL', async ({ page }) => {
    await show(page, 'checkout', 'light', 'rtl')
    const block = page.locator('#block-checkout')
    await expect(block.getByLabel('Card number')).toHaveAttribute('dir', 'ltr')
    await block.getByLabel('Email').focus()
    await page.keyboard.press('Tab')
    await expect(block.getByLabel('Full name')).toBeFocused()
  })
})

test.describe('dashboard', () => {
  test('navigation goes through onNavigate and the chart table toggles', async ({
    page,
  }) => {
    await show(page, 'dashboard')
    const block = page.locator('#block-dashboard')
    const nav = block.getByRole('navigation', { name: 'Main' })
    await expect(nav.getByRole('link', { name: 'Overview' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    const before = page.url()
    await nav.getByRole('link', { name: /Reports/ }).click()
    expect(page.url()).toBe(before)
    expect(await events(page)).toEqual(['navigate:/reports'])
    await nav.getByRole('link', { name: /Reports/ }).focus()
    await page.keyboard.press('Enter')
    expect(await events(page)).toEqual([
      'navigate:/reports',
      'navigate:/reports',
    ])

    await expect(
      block.getByRole('list', { name: 'Key figures' }).getByRole('listitem'),
    ).toHaveCount(2)
    await expect(block.getByText('up 12% from last month')).toHaveCount(1)
    const toggle = block.getByRole('button', { name: 'Show data table' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(
      block.getByRole('table', { name: 'Visits by month' }),
    ).toBeVisible()
    await expect(
      block.getByRole('table', { name: 'Recent activity' }),
    ).toBeVisible()
    await expectAccessible(page)
  })

  test('the sidebar collapses in RTL from the inline start', async ({
    page,
  }) => {
    await show(page, 'dashboard', 'dark', 'rtl')
    const block = page.locator('#block-dashboard')
    const nav = block.getByRole('navigation', { name: 'Main' })
    const blockBox = await block.boundingBox()
    const navBox = await nav.boundingBox()
    expect(blockBox && navBox).toBeTruthy()
    if (blockBox && navBox)
      expect(
        Math.abs(navBox.x + navBox.width - (blockBox.x + blockBox.width)),
      ).toBeLessThan(2)
    await nav.getByRole('button', { name: 'Sidebar' }).focus()
    await page.keyboard.press('Enter')
    await expect(nav).toHaveAttribute('data-state', 'collapsed')
    await expectAccessible(page)
  })
})

test.describe('marketing', () => {
  test('plans, FAQ keyboard, and footer links', async ({ page }) => {
    await show(page, 'marketing')
    const block = page.locator('#block-marketing')
    await expect(block.getByRole('heading', { level: 2 })).toHaveText(
      'Ship interfaces you own',
    )
    await expect(
      block.getByRole('link', { name: 'Get started' }),
    ).toHaveAttribute('href', '#start')
    await expect(
      block.getByRole('list', { name: 'Team' }).getByRole('listitem'),
    ).toHaveCount(2)
    await block.getByRole('button', { name: 'Choose Team' }).click()
    expect(await events(page)).toEqual(['plan:Team'])

    const first = block.getByRole('button', { name: 'Is it free?' })
    await first.focus()
    await page.keyboard.press('Enter')
    await expect(first).toHaveAttribute('aria-expanded', 'true')
    await expect(block.getByText('The Hobby plan is.')).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(
      block.getByRole('button', { name: 'Can I cancel?' }),
    ).toBeFocused()
    await expectAccessible(page)

    const footer = block.getByRole('navigation', { name: 'Footer' })
    await expect(footer.getByRole('link')).toHaveText(['Privacy', 'Terms'])
  })
})

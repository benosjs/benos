import { expect, test, type Page } from '@playwright/test'

/** Resolves once the page is interactive: the replay queue is gone after hydration. */
async function hydrated(page: Page): Promise<void> {
  await page.waitForFunction(() => !('__benos_replay' in window))
}

test('server renders, hydrates, and keeps the server data types', async ({
  page,
}) => {
  const response = await page.goto('/')
  expect(response?.status()).toBe(200)
  await expect(page).toHaveTitle('Home · Benos Start demo')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Good morning, Ada',
  )
  await hydrated(page)
  await page.getByRole('button', { name: 'Clicks: 1' }).click()
  await expect(page.getByRole('button', { name: 'Clicks: 2' })).toBeVisible()
})

test('client navigation loads data from the data endpoint and updates the head', async ({
  page,
}) => {
  await page.goto('/')
  await hydrated(page)
  await page.evaluate(
    () => ((window as unknown as { marker: number }).marker = 1),
  )
  const data = page.waitForRequest((request) =>
    request.url().includes('/_benos/data/projects/_.json'),
  )
  await page.getByRole('link', { name: 'Projects' }).click()
  await data
  await expect(page).toHaveURL(/\/projects$/)
  await expect(page).toHaveTitle('Projects · Benos Start demo')
  await page.getByRole('link', { name: 'Benos Start' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(
    'Benos Start',
  )
  // A Date and a Set crossed the wire intact.
  await expect(page.getByTestId('updated')).toHaveText('Updated 2026-12-11')
  await expect(
    page.getByRole('listitem').filter({ hasText: 'meta-framework' }),
  ).toBeVisible()
  await expect(page).toHaveTitle('Benos Start · Benos Start demo')
  expect(
    await page.evaluate(
      () => (window as unknown as { marker?: number }).marker,
    ),
  ).toBe(1)
  await page.goBack()
  await expect(page).toHaveTitle('Projects · Benos Start demo')
})

test('forms post with fetch, show failures, and revalidate after success', async ({
  page,
}) => {
  await page.goto('/todos')
  await hydrated(page)
  await page.evaluate(
    () => ((window as unknown as { marker: number }).marker = 1),
  )
  const input = page.getByLabel('New todo')
  await input.fill('no')
  await page.getByRole('button', { name: 'Add' }).click()
  await expect(page.getByRole('alert')).toHaveText(
    'Write at least three characters.',
  )
  await input.fill('Ship Benos Start')
  await page.getByRole('button', { name: 'Add' }).click()
  await expect(page.getByTestId('todos')).toContainText('Ship Benos Start')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(input).toHaveValue('')
  await page.getByRole('button', { name: 'Remove Ship Benos Start' }).click()
  await expect(page.getByTestId('todos')).not.toContainText('Ship Benos Start')
  expect(
    await page.evaluate(
      () => (window as unknown as { marker?: number }).marker,
    ),
  ).toBe(1)
})

test('an action redirect with a query string goes through the router', async ({
  page,
}) => {
  await page.goto('/todos')
  await hydrated(page)
  await page.evaluate(
    () => ((window as unknown as { marker: number }).marker = 1),
  )
  await page.getByRole('button', { name: 'Clear all' }).click()
  await expect(page).toHaveURL(/\/todos\?cleared=1$/)
  await expect(page.getByTestId('todos').getByRole('listitem')).toHaveCount(0)
  expect(
    await page.evaluate(
      () => (window as unknown as { marker?: number }).marker,
    ),
  ).toBe(1)
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('forms post, redirect back, and re-render failures with their status', async ({
    page,
  }) => {
    await page.goto('/todos')
    const input = page.getByLabel('New todo')
    await input.fill('x')
    const failed = page.waitForResponse(
      (response) => response.request().method() === 'POST',
    )
    await page.getByRole('button', { name: 'Add' }).click()
    expect((await failed).status()).toBe(422)
    await expect(page.getByRole('alert')).toHaveText(
      'Write at least three characters.',
    )
    await expect(page.getByLabel('New todo')).toHaveValue('x')
    await page.getByLabel('New todo').fill('Works without JavaScript')
    await page.getByRole('button', { name: 'Add' }).click()
    await expect(page).toHaveURL(/\/todos$/)
    await expect(page.getByTestId('todos')).toContainText(
      'Works without JavaScript',
    )
  })
})

test('server functions run on the server with typed results', async ({
  page,
}) => {
  await page.goto('/')
  await hydrated(page)
  await page.getByRole('button', { name: 'Load stats' }).click()
  await expect(page.getByTestId('stats')).toHaveText(
    /^3 projects, \d+ todos in 20\d\d$/,
  )
  await page.getByTestId('echo-input').fill('hello')
  await page.getByRole('button', { name: 'Shout' }).click()
  await expect(page.getByTestId('echo')).toHaveText('HELLO!')
})

test('events before hydration are replayed', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  await page.route(/\/assets\/client-[^/]+\.js$/, async (route) => {
    await gate
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Clicks: 1' }).click()
  await page.getByTestId('echo-input').pressSequentially('early')
  expect(await page.evaluate(() => '__benos_replay' in window)).toBe(true)
  release()
  await hydrated(page)
  await expect(page.getByRole('button', { name: 'Clicks: 2' })).toBeVisible()
  await expect(page.getByTestId('echo')).toHaveText('early')
})

test('a form submitted before hydration is replayed through fetch', async ({
  page,
}) => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  await page.route(/\/assets\/client-[^/]+\.js$/, async (route) => {
    await gate
    await route.continue()
  })
  await page.goto('/todos', { waitUntil: 'domcontentloaded' })
  await page.getByLabel('New todo').fill('Replayed submit')
  await page.getByRole('button', { name: 'Add' }).click()
  await page.evaluate(
    () => ((window as unknown as { marker: number }).marker = 1),
  )
  release()
  await expect(page.getByTestId('todos')).toContainText('Replayed submit')
  expect(
    await page.evaluate(
      () => (window as unknown as { marker?: number }).marker,
    ),
  ).toBe(1)
})

test('an islands route loads only the islands', async ({ page }) => {
  const scripts: string[] = []
  page.on('request', (request) => {
    if (request.resourceType() === 'script')
      scripts.push(new URL(request.url()).pathname)
  })
  await page.goto('/static')
  await hydrated(page)
  expect(scripts.some((path) => /\/client-[^/]+\.js$/.test(path))).toBe(false)
  expect(scripts.some((path) => /\/islands-[^/]+\.js$/.test(path))).toBe(true)
  expect(
    scripts.some((path) => /\/(?:routes|_layout|static)-[^/]+\.js$/.test(path)),
  ).toBe(false)
  await page.getByRole('button', { name: 'First: 10' }).click()
  await expect(page.getByRole('button', { name: 'First: 11' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Second: 20' })).toBeVisible()
})

test('missing pages answer 404 through the not-found and error views', async ({
  page,
}) => {
  const missing = await page.goto('/nowhere')
  expect(missing?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'This page does not exist',
  )
  const project = await page.goto('/projects/nope')
  expect(project?.status()).toBe(404)
  await expect(page.getByRole('alert')).toContainText('No project nope')
})

test('prerendered pages are files; revalidated pages are cached', async ({
  request,
}) => {
  const about = await request.get('/about')
  expect(about.status()).toBe(200)
  expect(about.headers()['x-powered-by']).toBeUndefined()
  expect(await about.text()).toContain('prerendered at build time')
  await request.get('/projects')
  const cached = await request.get('/projects')
  expect(cached.headers()['x-benos-cache']).toBe('hit')
})

test('cross-site posts are refused', async ({ request }) => {
  const response = await request.post('/todos?_action=add', {
    headers: { origin: 'https://evil.example' },
    form: { text: 'forged' },
  })
  expect(response.status()).toBe(403)
})

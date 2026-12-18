import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

const docs = fileURLToPath(new URL('../../docs/ui/', import.meta.url))
const names = (folder: string) =>
  readdirSync(docs + folder)
    .filter((file) => file.endsWith('.md') && file !== 'README.md')
    .map((file) => file.slice(0, -3))
    .sort()

const publicFiles = new Set(
  readdirSync(
    fileURLToPath(
      new URL('../../examples/ui-gallery/public/', import.meta.url),
    ),
  ),
)
const components = names('components')
const blocks = names('blocks')

test('the gallery shows and links every component and block in all three panels', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    // Failed requests are checked by URL below.
    if (message.type() !== 'error') return
    if (message.text().startsWith('Failed to load resource')) return
    errors.push(message.text())
  })
  page.on('response', (response) => {
    // The fixture server does not serve the gallery's public folder (logos;
    // the avatar demo falls back to initials here).
    if (publicFiles.has(response.url().split('/').pop() ?? '')) return
    if (response.status() >= 400)
      errors.push(response.status() + ' ' + response.url())
  })
  await page.goto('/examples/ui-gallery/')
  await expect(page.locator('.catalog-data-grid').first()).toBeVisible()

  expect(components.length).toBeGreaterThanOrEqual(57)
  for (const component of components) {
    await expect(
      page.locator(
        `a[href="https://github.com/benosjs/benos/blob/main/docs/ui/components/${component}.md"]`,
      ),
      component,
    ).toHaveCount(3)
  }
  expect(blocks).toHaveLength(6)
  for (const block of blocks) {
    await expect(
      page.locator(`a[href$="/blocks/${block}.md"]`),
      block,
    ).toHaveCount(3)
  }
  expect(errors).toEqual([])
})

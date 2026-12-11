import { createRequire } from 'node:module'
import { expect, type Page } from '@playwright/test'

const require = createRequire(import.meta.url)
const axePath = require.resolve('axe-core')

export type Theme = 'light' | 'dark'
export type Direction = 'ltr' | 'rtl'

export const themeDirections = [
  ['light', 'ltr'],
  ['dark', 'ltr'],
  ['light', 'rtl'],
  ['dark', 'rtl'],
] as const

/**
 * Loads a batch fixture page and renders one component through the global
 * the fixture exposes (`window[globalName].render(name, theme, direction)`).
 */
export async function renderFixture(
  page: Page,
  fixture: string,
  globalName: string,
  name: string,
  theme: Theme = 'light',
  direction: Direction = 'ltr',
): Promise<void> {
  if (!page.url().endsWith(fixture)) {
    await page.goto(fixture)
  }
  await page.waitForFunction(
    (key) => Boolean((window as never)[key]),
    globalName,
  )
  await page.evaluate(
    ({ globalName, name, theme, direction }) => {
      const api = (
        window as unknown as Record<
          string,
          { render: (...args: string[]) => void }
        >
      )[globalName]
      api.render(name, theme, direction)
    },
    { globalName, name, theme, direction },
  )
}

export async function expectNoAxeViolations(page: Page): Promise<void> {
  const loaded = await page.evaluate(() => 'axe' in window)
  if (!loaded) await page.addScriptTag({ path: axePath })
  const violations = await page.evaluate(async () => {
    const axe = (
      window as typeof window & {
        axe?: {
          run: (context: HTMLElement) => Promise<{
            violations: Array<{
              id: string
              impact: string | null
              help: string
              nodes: Array<{ target: string[]; failureSummary?: string }>
            }>
          }>
        }
      }
    ).axe
    if (!axe) throw new Error('axe-core failed to load')
    return (await axe.run(document.body)).violations
  })
  expect(violations).toEqual([])
}

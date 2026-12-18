// Hot updates in a real Vite dev server and Chromium: editing a component
// swaps it in place without reloading the page, module-level signals keep
// their values, and edited templates never reuse a stale prototype.
import {
  cp,
  mkdtemp,
  readFile,
  rm,
  writeFile,
  mkdir,
  symlink,
} from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { transformJsx } from '../../compiler/src/index.js'
import benos from '../src/index.js'

const here = fileURLToPath(new URL('.', import.meta.url))

describe('hot updates (compiler)', () => {
  const source = `import { signal } from '@benosjs/core'
const clicks = signal(0)
export function Counter() { return <button onClick={() => clicks.set(clicks() + 1)}>Clicked {clicks()}</button> }
export const Label = (props) => <b>{props.text}</b>
`
  it('wraps exported components, keeps module signals, and accepts', () => {
    const { code } = transformJsx(source, {
      filename: 'counter.tsx',
      development: true,
      hmr: true,
    })
    expect(code).toContain('from "@benosjs/vite/hmr"')
    expect(code).toMatch(
      /const clicks = __benos_hmr_state\(import\.meta\.hot, "clicks", \(\) => signal\(0\)\)/,
    )
    expect(code).toContain('__benos_hmr(import.meta.hot, "Counter", Counter)')
    expect(code).toContain('__benos_hmr(import.meta.hot, "Label", Label)')
    expect(code).toMatch(/export \{ __benos_hmr_Counter as Counter \}/)
    expect(code).toContain('import.meta.hot.accept()')
    expect(code).not.toMatch(/export function Counter/)
  })

  it('does not accept a module that exports more than components', () => {
    const { code } = transformJsx(`${source}export const total = 1\n`, {
      filename: 'counter.tsx',
      development: true,
      hmr: true,
    })
    expect(code).toContain('__benos_hmr(import.meta.hot, "Counter", Counter)')
    expect(code).not.toContain('.accept()')
  })

  it('leaves production output alone and gives edited templates new ids', () => {
    const production = transformJsx(source, {
      filename: 'counter.tsx',
      hmr: true,
    })
    expect(production.code).not.toContain('@benosjs/vite/hmr')
    const id = (text: string) =>
      /"(counter_tsx:\d+:[a-z0-9]+)"/.exec(
        transformJsx(text, { filename: 'counter.tsx', development: true }).code,
      )?.[1]
    expect(id(source)).toBeDefined()
    expect(id(source)).toBe(id(source))
    expect(id(source.replace('Clicked', 'Pressed'))).not.toBe(id(source))
  })
})

for (const install of ['linked', 'installed'] as const)
  describe(`hot updates (browser, ${install} packages)`, () => {
    let directory = ''
    let server: ViteDevServer
    const app = (label: string) => `import { signal } from '@benosjs/core'
const clicks = signal(0)
export function App() {
  return <button onClick={() => clicks.set(clicks() + 1)}>${label} {clicks()} times</button>
}
`
    beforeAll(async () => {
      directory = await mkdtemp(join(here, 'hmr-fixture-'))
      await mkdir(join(directory, 'src'))
      // Resolve Benos as an installed app does, through node_modules.
      await mkdir(join(directory, 'node_modules/@benosjs'), { recursive: true })
      // linked: workspace symlinks, served from source. installed: copies,
      // which Vite's dependency optimizer bundles.
      for (const name of ['core', 'dom', 'vite']) {
        const from = fileURLToPath(new URL(`../../${name}`, import.meta.url))
        const to = join(directory, `node_modules/@benosjs/${name}`)
        if (install === 'linked') await symlink(from, to, 'dir')
        else {
          await mkdir(to, { recursive: true })
          await cp(join(from, 'package.json'), join(to, 'package.json'))
          await cp(join(from, 'dist'), join(to, 'dist'), { recursive: true })
        }
      }
      await writeFile(
        join(directory, 'index.html'),
        '<!doctype html><div id="app"></div><script type="module" src="/src/main.tsx"></script>',
      )
      await writeFile(
        join(directory, 'src/main.tsx'),
        `import { render } from '@benosjs/dom'
import { App } from './App.js'
render(() => <App />, document.getElementById('app'))
`,
      )
      await writeFile(join(directory, 'src/App.tsx'), app('Clicked'))
      server = await createServer({
        root: directory,
        configFile: false,
        logLevel: 'silent',
        plugins: [benos()],
        cacheDir: join(directory, 'node_modules/.vite'),
        server: {
          port: install === 'linked' ? 4211 : 4212,
          strictPort: true,
          host: '127.0.0.1',
        },
      })
      await server.listen()
    }, 60_000)
    afterAll(async () => {
      await server?.close()
      if (directory) await rm(directory, { recursive: true, force: true })
    })

    it('swaps the edited component in place and keeps module state', async () => {
      const browser = await chromium.launch()
      try {
        const page = await browser.newPage()
        const errors: string[] = []
        page.on('pageerror', (error) => errors.push(String(error)))
        const url = `http://127.0.0.1:${install === 'linked' ? 4211 : 4212}/`
        await page.goto(url)
        // Vite may optimize a newly found dependency (the hot-update runtime)
        // and reload once on the first visit.
        await page.waitForLoadState('networkidle')
        await page.waitForTimeout(1000)
        await page.goto(url)
        await page.waitForLoadState('networkidle')
        const button = page.locator('button')
        await button.click()
        await button.click()
        await expect.poll(() => button.textContent()).toBe('Clicked 2 times')
        await page.evaluate(
          () => ((window as unknown as { marker: number }).marker = 1),
        )
        const file = join(directory, 'src/App.tsx')
        await writeFile(
          file,
          (await readFile(file, 'utf8')).replace('Clicked', 'Pressed'),
        )
        await expect
          .poll(() => page.locator('button').textContent(), { timeout: 10_000 })
          .toBe('Pressed 2 times')
        expect(
          await page.evaluate(
            () => (window as unknown as { marker?: number }).marker,
          ),
        ).toBe(1)
        await page.locator('button').click()
        await expect
          .poll(() => page.locator('button').textContent())
          .toBe('Pressed 3 times')
        expect(errors).toEqual([])
      } finally {
        await browser.close()
      }
    }, 60_000)
  })

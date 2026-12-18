// The compiler imports the hot-update runtime by name; a project that gets
// the plugin through another package must still load it.
import { describe, expect, it } from 'vitest'
import benos from '../src/index.js'

type Resolve = (
  source: string,
  importer?: string,
  options?: object,
) => Promise<{ id: string } | null>

async function resolveWith(resolve: Resolve, source: string) {
  const plugin = benos()
  const hook = plugin.resolveId as unknown as (
    this: { resolve: Resolve },
    source: string,
    importer: string | undefined,
    options: object,
  ) => Promise<unknown>
  return hook.call({ resolve }, source, '/app/src/main.tsx', {})
}

describe('hot-update runtime resolution', () => {
  it("uses the project's own copy when it can resolve one", async () => {
    const found = { id: '/app/node_modules/@benosjs/vite/dist/js/hmr.js' }
    expect(await resolveWith(async () => found, '@benosjs/vite/hmr')).toBe(
      found,
    )
  })

  it("falls back to the plugin's own copy", async () => {
    const id = await resolveWith(async () => null, '@benosjs/vite/hmr')
    expect(String(id)).toMatch(/packages[\\/]vite[\\/]src[\\/]hmr\.ts$/)
  })

  it('leaves every other import alone', async () => {
    expect(await resolveWith(async () => null, '@benosjs/core')).toBeNull()
  })
})

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// The devtools hook exists only in development builds
// (docs/architecture/devtools.md, section 1.6). This guards every runtime
// package's production bundle against anything of it leaking in; the
// byte-for-byte comparison is scripts/check-production-unchanged.mjs.
const root = resolve(fileURLToPath(new URL('../', import.meta.url)))
const runtimePackages = [
  'core',
  'dom',
  'async',
  'query',
  'forms',
  'router',
  'server',
  'primitives',
]
const devtoolsNames = [
  '__BENOS_DEVTOOLS_HOOK__',
  'devtoolsAdapter',
  'BENOS_VERSION',
  '__benos_loc',
]

function bundles(mode: 'production' | 'development'): string[] {
  return runtimePackages.flatMap((name) => {
    const directory = join(root, 'packages', name, 'dist', 'js')
    if (!existsSync(directory))
      throw new Error(`Build first: ${directory} is missing`)
    return readdirSync(directory)
      .filter((file) => file.endsWith(`.${mode}.js`))
      .map((file) => join(directory, file))
  })
}

describe('devtools in built bundles', () => {
  it('leaves nothing of the hook in any production bundle', () => {
    const leaks = bundles('production').flatMap((file) => {
      const code = readFileSync(file, 'utf8')
      return devtoolsNames
        .filter((name) => code.includes(name))
        .map((name) => `${file}: ${name}`)
    })
    expect(leaks).toEqual([])
  })

  it('has the hook in the core and DOM development bundles', () => {
    for (const name of ['core', 'dom'])
      expect(
        readFileSync(
          join(root, 'packages', name, 'dist', 'js', 'index.development.js'),
          'utf8',
        ),
      ).toContain('__BENOS_DEVTOOLS_HOOK__')
  })
})

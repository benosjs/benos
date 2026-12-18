import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { generateRoutesModule, generateTypes } from '../src/plugin/generate.js'
import { addIslandIds, findIslandCalls } from '../src/plugin/islands.js'
import { scanRoutes } from '../src/plugin/scan.js'
import { functionId } from '../src/vite.js'

/** The value, or a thrown error when it is missing. */
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('Expected a value')
  return value
}

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0))
    rmSync(root, { recursive: true, force: true })
})

function project(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'benos-start-'))
  roots.push(root)
  for (const [path, source] of Object.entries(files)) {
    const file = join(root, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, source)
  }
  return root
}

const page = 'export default function Page() { return null }\n'

describe('file routes', () => {
  it('maps files to paths, keys, layouts, and error views', () => {
    const root = project({
      'src/routes/_layout.tsx': page,
      'src/routes/_error.tsx': page,
      'src/routes/_404.tsx': page,
      'src/routes/index.tsx': `${page}export function loader() { return 1 }\n`,
      'src/routes/about-us.tsx': page,
      'src/routes/projects/_layout.tsx': page,
      'src/routes/projects/index.tsx': page,
      'src/routes/projects/[id].tsx': `${page}export const actions = { save() {} }\n`,
      'src/routes/docs/[...path].tsx': page,
      'src/routes/docs/helper.server.ts': 'export const x = 1\n',
      'src/routes/docs/page.test.ts': '',
      'src/routes/_components/button.tsx': page,
    })
    const tree = scanRoutes(root, join(root, 'src/routes'))
    expect(tree.pages.map((entry) => [entry.path, entry.key])).toEqual([
      ['/about-us', 'aboutUs'],
      ['/docs/*path', 'path'],
      ['/', 'index'],
      ['/projects/:id', 'id'],
      ['/projects', 'index'],
    ])
    const code = generateRoutesModule(tree, 'server')
    expect(code).toContain(
      `import { serverLoad as __load } from '@benosjs/start/server'`,
    )
    expect(code).toContain('index: true')
    expect(code).toContain('notFound: () => __jsx(__notFound, {})')
    // Only pages with a loader get one.
    expect(code.match(/__loader\(/g)).toHaveLength(1)
    expect(generateRoutesModule(tree, 'client')).toContain(
      `import { clientLoad as __load } from '@benosjs/start/client'`,
    )
    const types = generateTypes(tree)
    expect(types).toContain(`aboutUs: RouteRef<"/about-us">`)
    expect(types).toContain(
      `index: RouteRef<"/", never, LoaderData<typeof import("../src/routes/index")>>`,
    )
    expect(types).toContain(
      `"/projects/:id": typeof import("../src/routes/projects/[id]")['actions']`,
    )
    expect(types).toContain('$layout: RouteRef<"/projects">')
  })

  it('rejects ambiguous and malformed route files', () => {
    const twin = project({
      'src/routes/[a].tsx': page,
      'src/routes/[b].tsx': page,
    })
    expect(() => scanRoutes(twin, join(twin, 'src/routes'))).toThrow(
      /both map to/,
    )
    const bare = project({ 'src/routes/about.tsx': 'export const x = 1\n' })
    expect(() => scanRoutes(bare, join(bare, 'src/routes'))).toThrow(
      /no default export/,
    )
    const deep = project({ 'src/routes/a/_404.tsx': page })
    expect(() => scanRoutes(deep, join(deep, 'src/routes'))).toThrow(
      /_404 is only supported/,
    )
    const clash = project({
      'src/routes/a.tsx': page,
      'src/routes/a/b.tsx': page,
    })
    expect(() => scanRoutes(clash, join(clash, 'src/routes'))).toThrow(
      /both a page and a directory/,
    )
    const broken = project({ 'src/routes/a.tsx': 'export default (' })
    expect(() => scanRoutes(broken, join(broken, 'src/routes'))).toThrow(
      /could not parse/,
    )
  })
})

describe('plugin transforms', () => {
  it('gives island() calls stable ids from the file and order', () => {
    const code = `import { island as make } from '@benosjs/start'
const A = make(One)
export const B = make((props) => props.x)
const C = other(Two)
`
    const calls = findIslandCalls(code, '/x/a.tsx', 'src/a.tsx')
    expect(calls).toHaveLength(2)
    expect(must(calls[0]).id).toMatch(/^i[0-9a-f]{8}$/)
    expect(findIslandCalls(code, '/y/a.tsx', 'src/a.tsx')).toEqual(calls)
    expect(must(findIslandCalls(code, '/x/a.tsx', 'src/b.tsx')[0]).id).not.toBe(
      must(calls[0]).id,
    )
    const out = addIslandIds(code, calls)
    expect(out).toContain(`make(One, "${must(calls[0]).id}")`)
    expect(out).toContain(`make((props) => props.x, "${must(calls[1]).id}")`)
    expect(findIslandCalls('const a = island(X)', '/a.ts', 'a.ts')).toEqual([])
  })

  it('gives server functions ids per file and export', () => {
    expect(functionId('src/a.server.ts', 'x')).toMatch(/^f[0-9a-f]{8}$/)
    expect(functionId('src/a.server.ts', 'x')).not.toBe(
      functionId('src/a.server.ts', 'y'),
    )
  })
})

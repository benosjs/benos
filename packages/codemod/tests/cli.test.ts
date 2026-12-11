import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { main } from '../src/cli.js'

const directories: string[] = []
afterEach(async () => {
  while (directories.length)
    await rm(directories.pop() as string, { recursive: true, force: true })
})

async function project(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'benos-codemod-'))
  directories.push(root)
  for (const [name, content] of Object.entries(files)) {
    await mkdir(join(root, name, '..'), { recursive: true })
    await writeFile(join(root, name), content)
  }
  return root
}

const counter = `import { useState } from 'react'
export function Counter() {
  const [count, setCount] = useState(0)
  return <button onClick={() => setCount(count + 1)}>{count}</button>
}
`

describe('benos-codemod CLI', () => {
  it('reports without writing in --dry-run and writes a JSON report', async () => {
    const root = await project({
      'src/Counter.jsx': counter,
      'node_modules/x/index.jsx': counter,
    })
    const lines: string[] = []
    const report = join(root, 'report.json')
    const code = await main(
      ['react', join(root, 'src'), '--dry-run', '--json', report],
      (line) => lines.push(line),
    )
    expect(code).toBe(0)
    expect(await readFile(join(root, 'src/Counter.jsx'), 'utf8')).toBe(counter)
    expect(lines.join('\n')).toContain(
      '1 of 1 components (100.0%) converted without manual edits.',
    )
    const json = JSON.parse(await readFile(report, 'utf8'))
    expect(json).toMatchObject({ mode: 'react', components: 1, clean: 1 })
    expect(json.files).toHaveLength(1)
  })

  it('writes the converted files and detects the Solid version from package.json', async () => {
    const root = await project({
      'package.json': JSON.stringify({
        dependencies: { 'solid-js': '^2.0.0' },
      }),
      'src/List.tsx': `import { For } from 'solid-js'\nexport const List = (props) => <For each={props.items} keyed={(i) => i.id}>{(item) => <i>{item().id}</i>}</For>\n`,
      'src/Counter.jsx': counter,
    })
    expect(await main(['solid', join(root, 'src')], () => undefined)).toBe(0)
    expect(await readFile(join(root, 'src/List.tsx'), 'utf8')).toContain(
      'by={i => i.id}',
    )
    expect(
      await main(
        ['react', join(root, 'src/Counter.jsx'), '--quiet'],
        () => undefined,
      ),
    ).toBe(0)
    expect(await readFile(join(root, 'src/Counter.jsx'), 'utf8')).toContain(
      'count.set(count() + 1)',
    )
  })

  it('rejects unknown modes and options', async () => {
    const lines: string[] = []
    expect(await main(['vue', '.'], (line) => lines.push(line))).toBe(1)
    expect(await main(['react', '--nope'], (line) => lines.push(line))).toBe(1)
    expect(await main(['--help'], (line) => lines.push(line))).toBe(0)
    expect(lines.join('\n')).toContain('Usage: benos-codemod')
  })
})

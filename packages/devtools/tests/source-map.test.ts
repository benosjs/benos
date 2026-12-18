import { describe, expect, it } from 'vitest'
import { transformJsx } from '../../compiler/src/index.js'
import { originalPosition, resolveFrame } from '../src/source-map.js'

const source = `import { signal } from '@benosjs/core'
export function Row() {
  const selected = signal(false)
  function select() {
    selected.set(true)
  }
  return <a onClick={select}>{selected() ? 'yes' : 'no'}</a>
}`

function compiled() {
  return transformJsx(source, {
    filename: '/app/src/Row.tsx',
    development: true,
  })
}

function positionOf(
  code: string,
  text: string,
): { line: number; column: number } {
  const index = code.indexOf(text)
  if (index === -1) throw new Error(`${text} not found`)
  const before = code.slice(0, index).split('\n')
  return {
    line: before.length,
    column: (before.at(-1) as string).length + 1,
  }
}

describe('source maps', () => {
  it('maps a generated position back to the original line', () => {
    const result = compiled()
    const at = positionOf(result.code, 'selected.set(true)')
    expect(originalPosition(result.map, at.line, at.column)).toMatchObject({
      source: '/app/src/Row.tsx',
      line: 5,
      column: 5,
    })
  })

  it('resolves a frame through an inline map, reading only what it fetches', async () => {
    const result = compiled()
    const inline = Buffer.from(JSON.stringify(result.map)).toString('base64')
    const module = `${result.code}\n//# sourceMappingURL=data:application/json;base64,${inline}`
    const fetched: string[] = []
    const at = positionOf(module, 'selected.set(true)')
    const resolved = await resolveFrame(
      { url: 'http://localhost:5173/src/Row.tsx', ...at },
      async (url) => {
        fetched.push(url)
        return module
      },
    )
    expect(fetched).toEqual(['http://localhost:5173/src/Row.tsx'])
    expect(resolved).toMatchObject({ line: 5, column: 5 })
  })

  it('follows a map URL relative to the module, and returns null without one', async () => {
    const result = compiled()
    const files: Record<string, string> = {
      'http://localhost:5173/assets/row.js': `${result.code}\n//# sourceMappingURL=row.js.map`,
      'http://localhost:5173/assets/row.js.map': JSON.stringify(result.map),
      'http://localhost:5173/assets/plain.js': 'export {}',
    }
    const fetcher = async (url: string): Promise<string> => {
      const text = files[url]
      if (text === undefined) throw new Error(`404 ${url}`)
      return text
    }
    const at = positionOf(result.code, 'selected.set(true)')
    await expect(
      resolveFrame(
        { url: 'http://localhost:5173/assets/row.js', ...at },
        fetcher,
      ),
    ).resolves.toMatchObject({ line: 5 })
    await expect(
      resolveFrame(
        { url: 'http://localhost:5173/assets/plain.js', line: 1, column: 1 },
        fetcher,
      ),
    ).resolves.toBeNull()
  })

  it('refuses another origin with the default reader', async () => {
    await expect(
      resolveFrame({ url: 'https://example.com/app.js', line: 1, column: 1 }),
    ).rejects.toThrow(/own modules/)
  })
})

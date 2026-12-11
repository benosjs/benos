// renderToStream over JSX compiled by the real compiler. A <Suspense> written
// inline in a template is a child binding whose getter returns a new element
// on every call; the boundary must still mount once and stream, exactly as a
// hoisted element (the same value on every call) does.
import { describe, expect, it, vi } from 'vitest'
import { resource, Suspense } from '@benosjs/async'
import type { Child } from '@benosjs/dom'
import * as dom from '@benosjs/dom'
import * as domInternal from '@benosjs/dom/internal'
import { transformJsx } from '../../compiler/src/index.js'
import { renderToStream } from '../src/index.js'

const decoder = new TextDecoder()

const codec = {
  id: 'user',
  key: (id: number) => String(id),
  serialize: (user: { name: string }) => ({ name: user.name }),
  deserialize: (raw: unknown) => raw as { name: string },
}

interface Counts {
  setups: number
  fetches: number
}

/**
 * Compiles `source` and evaluates it with the DOM runtime in scope. The
 * source sees `Suspense`, `resource`, `codec`, `load`, and `counts`.
 */
function compile(
  source: string,
  optimization: 'none' | 'safe',
  load: (id: number) => Promise<{ name: string }>,
  counts: Counts,
): () => Child {
  const { code } = transformJsx(source, {
    filename: `inline-${optimization}.tsx`,
    optimization,
  })
  const imports = code.match(
    /^import \{ ([\s\S]*?) \} from "@benosjs\/dom\/internal";\n/m,
  )
  const names = (imports?.[1] ?? '')
    .split(', ')
    .map((item) => {
      const [exported, local] = item.split(' as ')
      return `${exported}: ${local ?? exported}`
    })
    .join(', ')
  const body = code
    .replace(imports?.[0] ?? '', `const { ${names} } = runtime\n`)
    .replace(/export function /g, 'function ')
  return new Function(
    'runtime',
    'Suspense',
    'resource',
    'codec',
    'load',
    'counts',
    `${body}\nreturn App`,
  )(
    { ...dom, ...domInternal },
    Suspense,
    resource,
    codec,
    load,
    counts,
  ) as () => Child
}

/**
 * Streams `app`, releasing every held load once the shell is out, and
 * returns the shell and everything after it.
 */
async function stream(
  app: () => Child,
  open: Array<() => void>,
): Promise<{ shell: string; later: string }> {
  const result = await renderToStream(app)
  for (const release of open) release()
  const chunks: string[] = []
  const reader = result.stream.getReader()
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    chunks.push(decoder.decode(value))
  }
  await result.done
  const [shell = '', ...rest] = chunks
  return { shell, later: rest.join('') }
}

const user = `function User(props) {
  counts.setups++
  const user = resource(() => props.id, load, { ssr: codec })
  return <b>{user.read()?.name}</b>
}`

const shapes = {
  inline: `${user}
export function App() {
  return <main><h1>Shell</h1><section><Suspense fallback={<p>loading</p>}><User id={7} /></Suspense></section></main>
}`,
  hoisted: `${user}
export function App() {
  const boundary = <Suspense fallback={<p>loading</p>}><User id={7} /></Suspense>
  return <main><h1>Shell</h1><section>{boundary}</section></main>
}`,
}

// The second boundary's binding is created while the first one's data is
// already pending, so it is reactive from the start.
const twoBoundaries = `${user}
export function App() {
  return <main><section><Suspense fallback={<p>loading</p>}><User id={7} /></Suspense></section><aside><Suspense fallback={<p>waiting</p>}><User id={8} /></Suspense></aside></main>
}`

// The list's binding is created while the boundary's data is pending, and a
// mapped list is a new array of new elements on every call.
const listAfterBoundary = `${user}
function Item(props) {
  counts.setups++
  return <li>{props.n}</li>
}
export function App() {
  return <main><h1>Shell</h1><section><Suspense fallback={<p>loading</p>}><User id={7} /></Suspense></section><ul>{[1, 2].map((n) => <Item n={n} />)}</ul></main>
}`

// No data at all: every binding is settled, and development still re-reads
// each one to detect a late write.
const noData = `function Item(props) {
  counts.setups++
  return <li>{props.n}</li>
}
export function App() {
  return <main><h1>Shell</h1><Item n={0} /><ul>{[1, 2].map((n) => <Item n={n} />)}</ul></main>
}`

describe('renderToStream with compiled JSX', () => {
  /** A load held until the shell is out, so each boundary must stream. */
  function held(counts: Counts, open: Array<() => void>) {
    return (id: number) => {
      counts.fetches++
      return new Promise<{ name: string }>((resolve) => {
        open.push(() => resolve({ name: `Ada ${id}` }))
      })
    }
  }

  for (const optimization of ['none', 'safe'] as const) {
    for (const [shape, source] of Object.entries(shapes))
      it(`streams a ${shape} <Suspense> (optimization: ${optimization})`, async () => {
        const counts = { setups: 0, fetches: 0 }
        const open: Array<() => void> = []
        const app = compile(source, optimization, held(counts, open), counts)
        const { shell, later } = await stream(app, open)
        // The boundary mounted once and loaded once.
        expect(counts).toEqual({ setups: 1, fetches: 1 })
        // The shell holds the fallback under a streamed ID, not the content.
        expect(shell).toContain('<!--b:0:0--><p>loading</p><!--/b-->')
        expect(shell).not.toContain('Ada')
        // A patch carries the content, and the payload carries the data.
        expect(later).toMatch(
          /<template id="b:0:0">.*<b>(<!--b-->)?Ada 7(<!--\/b-->)?<\/b>.*<\/template>/,
        )
        expect(later).toContain('"r":[["user","7",{"name":"Ada 7"}]]')
        expect(later).toContain('__benos_s.p("0","0")')
      })

    it(`streams two inline boundaries (optimization: ${optimization})`, async () => {
      const counts = { setups: 0, fetches: 0 }
      const open: Array<() => void> = []
      const app = compile(
        twoBoundaries,
        optimization,
        held(counts, open),
        counts,
      )
      const { shell, later } = await stream(app, open)
      expect(counts).toEqual({ setups: 2, fetches: 2 })
      expect(shell).toContain('<!--b:0:0--><p>loading</p><!--/b-->')
      expect(shell).toContain('<!--b:0:1--><p>waiting</p><!--/b-->')
      expect(later).toMatch(/<template id="b:0:0">.*Ada 7.*<\/template>/)
      expect(later).toMatch(/<template id="b:0:1">.*Ada 8.*<\/template>/)
      expect(later).toContain('["user","7",{"name":"Ada 7"}]')
      expect(later).toContain('["user","8",{"name":"Ada 8"}]')
    })

    it(`mounts a mapped list once while data is pending (optimization: ${optimization})`, async () => {
      const counts = { setups: 0, fetches: 0 }
      const open: Array<() => void> = []
      const app = compile(
        listAfterBoundary,
        optimization,
        held(counts, open),
        counts,
      )
      const { shell, later } = await stream(app, open)
      // One User and two Items, each set up once.
      expect(counts).toEqual({ setups: 3, fetches: 1 })
      expect(shell).toMatch(/<ul>.*<li>.*1.*<\/li><li>.*2.*<\/li>.*<\/ul>/)
      expect(later).toMatch(/<template id="b:0:0">.*Ada 7.*<\/template>/)
    })

    for (const [name, source] of Object.entries({ listAfterBoundary, noData }))
      it(`reports no late write for inline elements (${name}, optimization: ${optimization})`, async () => {
        const warn = vi
          .spyOn(console, 'warn')
          .mockImplementation(() => undefined)
        const counts = { setups: 0, fetches: 0 }
        const open: Array<() => void> = []
        const app = compile(source, optimization, held(counts, open), counts)
        await stream(app, open)
        expect(
          warn.mock.calls.filter((call) =>
            String(call[0]).includes('fast path'),
          ),
        ).toEqual([])
        expect(counts.setups).toBe(3)
        warn.mockRestore()
      })
  }
})

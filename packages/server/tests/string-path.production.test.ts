// The production server writes a settled compiled template as one string
// instead of building its node tree. Its HTML must stay byte-identical to the
// tree's, ids and streamed patches included, so this file renders compiled
// fixtures in production both ways and compares them. The host reads NODE_ENV
// at module load, so everything is imported after it is set.
import { describe, expect, it, vi } from 'vitest'

vi.stubEnv('NODE_ENV', 'production')

const { createUniqueId, signal } = await import('@benosjs/core')
const { resource, Suspense } = await import('@benosjs/async')
const dom = await import('@benosjs/dom')
const domInternal = await import('@benosjs/dom/internal')
const { transformJsx } = await import('../../compiler/src/index.js')
const server = await import('../src/index.js')
const { setStringPath } = await import('../src/host.js')
type Child = import('@benosjs/dom').Child

const codec = {
  id: 'item',
  key: (id: number) => String(id),
  serialize: (value: { name: string }) => ({ name: value.name }),
  deserialize: (raw: unknown) => raw as { name: string },
}

function compile(source: string, optimization: 'none' | 'safe'): () => Child {
  const { code } = transformJsx(source, {
    filename: `fixture-${optimization}.tsx`,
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
  const body = code.replace(imports?.[0] ?? '', '')
  const scope = {
    ...dom,
    signal,
    createUniqueId,
    resource,
    Suspense,
    codec,
  }
  return new Function(
    'internal',
    'scope',
    `const { ${names} } = internal; with (scope) { ${body.replace(
      /^export /gm,
      '',
    )}; return App }`,
  )(domInternal, scope) as () => Child
}

const fixtures: Record<string, string> = {
  'static and bound attributes': `
    const App = () => {
      const url = signal('javascript:alert(1)')
      const on = signal(true)
      const tone = signal('red')
      return (
        <section id="s" class="card" data-n={3}>
          <a href={url()} title={'"q" & <tag>'}>link</a>
          <a href={'/ok?a=1&b=2'}>ok</a>
          <input type="checkbox" checked={on()} disabled={!on()} value={'v'} />
          <p style={{ color: tone(), 'font-weight': 700, margin: null }}>styled</p>
          <img src={'data:image/png;base64,AA'} alt="" />
          <img src={'data:text/html,x'} alt="" />
          <button onClick={() => undefined} aria-label={null}>go</button>
        </section>
      )
    }`,
  'text values': `
    const App = () => (
      <ul>
        <li>{'<b>&amp;</b>'}</li>
        <li>{0}</li>
        <li>{''}</li>
        <li>{null}</li>
        <li>{undefined}</li>
        <li>{false}</li>
        <li>{true}</li>
        <li>{1.5}</li>
        <li>a & b {'c'} d</li>
      </ul>
    )`,
  'nested, void, and svg': `
    const App = () => {
      const x = signal(4)
      return (
        <div>
          <p>{x()}<br />{x() + 1}</p><hr />
          <svg viewBox="0 0 10 10" class={'icon'}><circle cx={x()} r="1" /><text>{x()}</text></svg>
        </div>
      )
    }`,
  'components and lists among text': `
    const Badge = (props) => <b class={props.tone}>{props.label}</b>
    const Id = () => { const id = createUniqueId(); return <i id={id}>{id}</i> }
    const App = () => {
      const rows = signal([{ id: 1, name: 'one' }, { id: 2, name: 'two' }])
      return (
        <main>
          <h1>{'Title'}</h1>
          {'before'}
          <Id />
          <Badge tone="ok" label={rows().length} />
          {'after'}
          <Id />
          <table><tbody>
            <For each={rows()}>
              {(row) => <tr class={row().id % 2 ? 'odd' : 'even'}><td>{row().id}</td><td>{row().name}</td><td><Id /></td></tr>}
            </For>
          </tbody></table>
          <Show when={rows().length > 1} fallback={<p>none</p>}><p>{rows().length} rows</p></Show>
          {[1, 2].map((n) => <span>{n}</span>)}
          {['a', 'b']}
        </main>
      )
    }`,
  'text-only elements fall back to the tree': `
    const App = () => {
      const v = signal('a < b')
      return (
        <form>
          <textarea value={v()} />
          <select><option value={v()} selected={true}>{v()}</option></select>
          <noscript>static</noscript>
        </form>
      )
    }`,
  'pending data': `
    const Item = (props) => {
      const item = resource(() => props.id, (id) => new Promise((done) => setTimeout(() => done({ name: 'n' + id }), 5)), { ssr: codec })
      return <em>{item.read()?.name}</em>
    }
    const App = () => (
      <div>
        <p>{'first'}</p>
        <Suspense fallback={<span>{'loading'}</span>}><Item id={1} /></Suspense>
        <p>{'after'}</p>
        <Suspense fallback={<span>wait</span>}><p>{'in'}<Item id={2} /></p></Suspense>
      </div>
    )`,
}

const decoder = new TextDecoder()
/** The page from renderToString, then the streamed chunks joined by `|`. */
const render = async (
  renderer: typeof server,
  app: () => Child,
): Promise<string> => {
  const page = (await renderer.renderToString(app)).html
  const chunks: string[] = []
  const reader = (await renderer.renderToStream(app)).stream.getReader()
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    chunks.push(typeof value === 'string' ? value : decoder.decode(value))
  }
  return `${page}\n${chunks.join('|')}`
}

describe('string path parity (production)', () => {
  for (const [name, source] of Object.entries(fixtures))
    for (const optimization of ['safe', 'none'] as const)
      it(`${name} (${optimization})`, async () => {
        const app = compile(source, optimization)
        setStringPath(false)
        const tree = await render(server, app)
        setStringPath(true)
        expect(await render(server, app)).toBe(tree)
      })
})

describe('protocol v2 markers', () => {
  it('drops the pair of an only-child text and of a one-element item', async () => {
    const app = compile(
      `const App = () => { const n = signal(1); return <ul><For each={['a', 'b']}>{(item) => <li>{item()}</li>}</For><li>{n()}{n() + 1}</li></ul> }`,
      'safe',
    )
    const { html } = await server.renderToString(app)
    expect(html).toContain('<li>a</li><li>b</li>')
    expect(html).toContain('<li><!--b-->1<!--/b--><!--b-->2<!--/b--></li>')
    expect(html).not.toContain('<!--i-->')
  })
})

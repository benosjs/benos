// @vitest-environment happy-dom
import { TraceMap, originalPositionFor } from '@jridgewell/trace-mapping'
import { describe, expect, it, vi } from 'vitest'
import {
  createRoot,
  effect,
  onCleanup,
  signal,
} from '../../dom/node_modules/@benosjs/core'
import { For, Show, render, type Child } from '../../dom/src/index.js'
import * as domRuntime from '../../dom/src/index.js'
import * as domInternalRuntime from '../../dom/src/internal.js'
import { jsx as untransformedJsx } from '../../dom/src/jsx-runtime.js'
import { jsxDEV as untransformedJsxDEV } from '../../dom/src/jsx-dev-runtime.js'
import { transformJsx } from '../src/index.js'

function evaluate(
  code: string,
  runtime: Record<string, unknown>,
  bindings: Record<string, unknown> = {},
): Record<string, unknown> {
  const importLine = code.match(
    /^import \{ ([\s\S]*?) \} from "@benosjs\/dom\/internal";\n/m,
  )
  const importBindings = importLine
    ? (importLine[1] ?? '')
        .split(', ')
        .map((item) => {
          const [exported, local] = item.split(' as ')
          return `${exported}: ${local ?? exported}`
        })
        .join(', ')
    : ''
  const body = code
    .replace(importLine?.[0] ?? '', `const { ${importBindings} } = runtime\n`)
    .replace(/export function /g, 'function ')
    .replace(/export const /g, 'const ')
  const exports: Record<string, unknown> = {}
  const names = [...body.matchAll(/(?:function|const) (App|Badge)\b/g)].map(
    (match) => match[1],
  )
  const moduleBody = `${body}\n${[...new Set(names)]
    .map((name) => `exports.${name} = ${name}`)
    .join('\n')}`
  const bindingNames = Object.keys(bindings)
  new Function(
    'exports',
    'runtime',
    'Show',
    'For',
    ...bindingNames,
    moduleBody,
  )(exports, runtime, Show, For, ...bindingNames.map((name) => bindings[name]))
  return exports
}

const behaviorFixture = `
function Badge(props: { label: () => string; onClick: () => void; ref: (node: HTMLButtonElement) => void }) {
  return <button ref={props.ref} onClick={props.onClick}>{props.label()}</button>
}
export function App(props: { label: () => string; show: () => boolean; items: () => { id: number; name: string }[]; onClick: () => void; ref: (node: HTMLButtonElement) => void }) {
  return <main><Badge label={props.label} onClick={props.onClick} ref={props.ref} /><Show when={props.show()} fallback={<span>off</span>}><span>on</span></Show><For each={props.items()} by={(item) => item.id}>{(item) => <p>{item().name}</p>}</For></main>
}
`

const fixtureMatrix = [
  ['static DOM', 'export const App = () => <div><span>static</span></div>'],
  [
    'dynamic text, attributes, and properties',
    'export const App = (props) => <input title={props.title()} value={props.value()} />',
  ],
  [
    'text adjacent to expressions',
    'export const App = (props) => <main><p>before{props.inline()}after</p><button>\n      Clicks: {props.count()}\n    </button></main>',
  ],
  [
    'component props',
    'function Card(props) { return <article>{props.title()}</article> } export const App = (props) => <Card title={props.title} />',
  ],
  [
    'lazy children',
    'export const App = (props) => <Show when={props.ready()}>{() => <span>ready</span>}</Show>',
  ],
  ['fragments', 'export const App = () => <><i>one</i><b>two</b></>'],
  [
    'spreads',
    'export const App = (props) => <div {...props.first()} id={props.id()} {...props.second()} />',
  ],
  [
    'nested control flow',
    'export const App = (props) => <Show when={props.show()}><For each={props.items()}>{(item) => <p>{item()}</p>}</For></Show>',
  ],
  [
    'events',
    'export const App = (props) => <button onClick={props.onClick}>save</button>',
  ],
  ['refs', 'export const App = (props) => <input ref={props.ref} />'],
  [
    'SVG and MathML namespaces',
    'export const App = () => <><svg><circle cx="2" /></svg><math><mi>x</mi></math></>',
  ],
  [
    'URL guard on direct bindings',
    'export const App = (props) => <a href={props.href()}>safe link</a>',
  ],
  [
    'SVG namespaces on direct bindings',
    'export const App = (props) => <svg><use href={props.href()} xlink:href={props.xlink()} /></svg>',
  ],
  [
    'boolean attributes on direct bindings',
    'export const App = (props) => <input disabled={props.disabled()} checked={props.checked()} required={true} multiple={false} title={props.title()} />',
  ],
  [
    'class, style, and form properties on direct bindings',
    'export const App = (props) => <input class={props.className()} style={props.style()} value={props.value()} />',
  ],
  [
    'mapped JSX children in a direct table row',
    'export const App = (props) => <table><tbody><For each={props.rows()} by={(row) => row.id}>{(row) => <tr>{props.columns().map((column) => <td>{column.value(row())}</td>)}</tr>}</For></tbody></table>',
  ],
  [
    'errors',
    'export const App = (props) => <ErrorBoundary fallback={(error) => <p>{error.message}</p>}><div>{props.fail()}</div></ErrorBoundary>',
  ],
] as const

interface FixtureSnapshot {
  initial: string
  updated: string
  reads: number[]
  clicked: number
  clickedAfterDispose: number
  detached: boolean
  disposedDom: string
}

function runBehaviorFixture(code: string): FixtureSnapshot {
  document.body.replaceChildren()
  const module = evaluate(code, {
    ...domRuntime,
    ...domInternalRuntime,
  } as Record<string, unknown>)
  const label = signal('A')
  const show = signal(true)
  const items = signal([{ id: 1, name: 'one' }])
  const reads = [0, 0, 0]
  let clicked = 0
  let ref: HTMLButtonElement | undefined
  const dispose = render(
    () =>
      (module.App as (props: Record<string, unknown>) => Child)({
        label: () => {
          reads[0] = (reads[0] ?? 0) + 1
          return label()
        },
        show: () => {
          reads[1] = (reads[1] ?? 0) + 1
          return show()
        },
        items: () => {
          reads[2] = (reads[2] ?? 0) + 1
          return items()
        },
        onClick: () => clicked++,
        ref: (node: HTMLButtonElement) => {
          ref = node
        },
      }),
    document.body,
  )
  const initial = document.body.innerHTML
  ref?.click()
  label.set('B')
  show.set(false)
  items.set([{ id: 2, name: 'two' }])
  const updated = document.body.innerHTML
  const clickedBeforeDispose = clicked
  const node = ref
  dispose()
  node?.click()
  return {
    initial,
    updated,
    reads,
    clicked: clickedBeforeDispose,
    clickedAfterDispose: clicked,
    detached: node ? !node.isConnected : false,
    disposedDom: document.body.innerHTML,
  }
}

interface MatrixSnapshot {
  initial: string
  initialText: string
  updated: string
  updatedText: string
  disposed: string
  reads: number
  events: number
  refs: number
  spreadOrder: string[]
  namespaces: string[]
  formProperties: string[]
}

function runMatrixFixture(
  name: (typeof fixtureMatrix)[number][0],
  code: string,
  optimization: 'none' | 'safe',
): MatrixSnapshot {
  void optimization
  document.body.replaceChildren()
  const module = evaluate(
    code,
    {
      ...domRuntime,
      ...domInternalRuntime,
    } as Record<string, unknown>,
    {
      ErrorBoundary: domRuntime.ErrorBoundary,
    },
  )
  let update = (): void => undefined
  let reads = 0
  let events = 0
  let refs = 0
  const spreadOrder: string[] = []
  let props: Record<string, unknown> = {}

  if (name === 'static DOM' || name === 'fragments') {
    // These cases intentionally have no reactive inputs.
  } else if (name === 'dynamic text, attributes, and properties') {
    const title = signal('first')
    const value = signal('one')
    props = {
      title: () => {
        reads++
        return title()
      },
      value: () => {
        reads++
        return value()
      },
    }
    update = () => {
      title.set('second')
      value.set('two')
    }
  } else if (name === 'text adjacent to expressions') {
    const inline = signal('value')
    const count = signal(6)
    props = {
      inline: () => {
        reads++
        return inline()
      },
      count: () => {
        reads++
        return count()
      },
    }
    update = () => {
      inline.set('updated')
      count.set(7)
    }
  } else if (name === 'component props') {
    const title = signal('first')
    props = {
      title: () => {
        reads++
        return title()
      },
    }
    update = () => title.set('second')
  } else if (name === 'lazy children') {
    const ready = signal(false)
    props = {
      ready: () => {
        reads++
        return ready()
      },
    }
    update = () => ready.set(true)
  } else if (name === 'spreads') {
    const id = signal('one')
    props = {
      first: () => {
        spreadOrder.push('first')
        return { title: 'first', class: 'first' }
      },
      id: () => {
        reads++
        return id()
      },
      second: () => {
        spreadOrder.push('second')
        return { title: 'second' }
      },
    }
    update = () => id.set('two')
  } else if (name === 'nested control flow') {
    const show = signal(false)
    const items = signal([1])
    props = {
      show: () => {
        reads++
        return show()
      },
      items: () => {
        reads++
        return items()
      },
    }
    update = () => {
      show.set(true)
      items.set([2, 3])
    }
  } else if (name === 'events') {
    props = { onClick: () => (events += 1) }
  } else if (name === 'refs') {
    props = {
      ref: (node: HTMLInputElement) => {
        if (node) refs++
      },
    }
  } else if (name === 'SVG and MathML namespaces') {
    // Namespace creation is observed from the rendered DOM below.
  } else if (name === 'URL guard on direct bindings') {
    const href = signal('javascript:alert(1)')
    props = { href }
    update = () => href.set('https://benosjs.github.io')
  } else if (name === 'SVG namespaces on direct bindings') {
    const href = signal('https://example.test/plain.svg')
    const xlink = signal('javascript:alert(1)')
    props = { href, xlink }
    update = () => xlink.set('https://example.test/safe.svg')
  } else if (name === 'boolean attributes on direct bindings') {
    const disabled = signal(true)
    const checked = signal(false)
    const title = signal('first')
    props = { disabled, checked, title }
    update = () => {
      disabled.set(false)
      checked.set(true)
      title.set('second')
    }
  } else if (name === 'class, style, and form properties on direct bindings') {
    const className = signal('first')
    const style = signal({ color: 'red' })
    const value = signal('before')
    props = { className, style, value }
    update = () => {
      className.set('second')
      style.set({ color: 'blue', 'font-weight': 'bold' })
      value.set('after')
    }
  } else if (name === 'mapped JSX children in a direct table row') {
    const rows = signal([{ id: 1, first: 'first A', second: 'first B' }])
    const columns = [
      { value: (row: { first: string; second: string }) => row.first },
      { value: (row: { first: string; second: string }) => row.second },
    ]
    props = { rows, columns: () => columns }
    update = () => rows.set([{ id: 2, first: 'next A', second: 'next B' }])
  } else if (name === 'errors') {
    props = {
      fail: () => {
        throw new Error('fixture failure')
      },
    }
  }

  const dispose = render(
    () => (module.App as (nextProps: Record<string, unknown>) => Child)(props),
    document.body,
  )
  const initial = document.body.innerHTML
  const initialText = document.body.textContent ?? ''
  if (name === 'events')
    document
      .querySelector('button')
      ?.dispatchEvent(new Event('click', { bubbles: true }))
  update()
  const updated = document.body.innerHTML
  const updatedText = document.body.textContent ?? ''
  const namespaces = [
    document.querySelector('svg')?.namespaceURI ?? '',
    document.querySelector('math')?.namespaceURI ?? '',
  ]
  const input = document.querySelector('input')
  const formProperties = input
    ? [
        String((input as HTMLInputElement).disabled),
        String((input as HTMLInputElement).checked),
        String((input as HTMLInputElement).value),
        String((input as HTMLInputElement).required),
        String((input as HTMLInputElement).multiple),
      ]
    : []
  dispose()
  return {
    initial,
    initialText,
    updated,
    updatedText,
    disposed: document.body.innerHTML,
    reads,
    events,
    refs,
    spreadOrder,
    namespaces,
    formProperties,
  }
}

describe('@benosjs/compiler', () => {
  it('emits direct DOM bindings for eligible safe templates', () => {
    const result = transformJsx(
      `export function App(props) {
          return <tr class={props.row().active ? 'selected' : ''}>
            <td>{props.row().id}</td>
            <td><button onClick={() => props.onSelect(props.row().id)}>{props.row().label}</button></td>
          </tr>
        }`,
      { filename: 'direct-row.tsx', optimization: 'safe' },
    )
    expect(result.code).toContain('directTemplateDefinition')
    expect(result.code).toContain('__benos_direct_template(')
    expect(result.code).not.toContain('__benos_template_')

    document.body.replaceChildren()
    const module = evaluate(result.code, {
      ...domRuntime,
      ...domInternalRuntime,
    })
    const row = signal({ id: 1, label: 'first', active: false })
    const selected: number[] = []
    const host = document.createElement('tbody')
    document.body.append(host)
    const dispose = render(
      () =>
        (module.App as (props: object) => Child)({
          row,
          onSelect: (id: number) => selected.push(id),
        }),
      host,
    )
    expect(host.querySelectorAll('td')[0]?.textContent).toBe('1')
    expect(host.querySelector('tr')?.className).toBe('')
    row.set({ id: 2, label: 'second', active: true })
    expect(host.textContent).toContain('2second')
    expect(host.querySelector('tr')?.className).toBe('selected')
    host.querySelector('button')?.click()
    expect(selected).toEqual([2])
    dispose()
    expect(host.innerHTML).toBe('')
  })

  it('emits readable development plans and tuple production plans', () => {
    const development = transformJsx(
      'export const App = () => <div>Hello</div>',
      {
        filename: 'src/App.tsx',
        development: true,
      },
    )
    const production = transformJsx(
      'export const App = () => <div>Hello</div>',
      {
        filename: 'src/App.tsx',
        development: false,
      },
    )
    expect(development.code).toContain('__benos_template({')
    expect(production.code).toContain('__benos_template(["src_App_tsx:')
    expect(development.map.sources).toEqual(['src/App.tsx'])
    expect(development.map.mappings).not.toBe('')
  })

  it.each(fixtureMatrix)(
    'runs the %s fixture through none and safe optimization modes',
    (_name, source) => {
      const none = transformJsx(source, {
        filename: `fixtures/${_name}.tsx`,
        development: true,
        optimization: 'none',
      })
      const safe = transformJsx(source, {
        filename: `fixtures/${_name}.tsx`,
        development: true,
        optimization: 'safe',
      })
      expect(none.map.sources).toEqual([`fixtures/${_name}.tsx`])
      expect(safe.map.sources).toEqual([`fixtures/${_name}.tsx`])
      expect(none.diagnostics).toEqual(safe.diagnostics)
      expect(none.code).toContain('__benos_')
      expect(safe.code).toContain('__benos_')
      if (_name.includes('direct bindings'))
        expect(safe.code).toContain('__benos_direct_template(')
      if (_name === 'mapped JSX children in a direct table row') {
        expect(safe.code).toContain('html: "<tr><!----></tr>"')
        expect(safe.code).toContain('html: "<td><!----></td>"')
      }
    },
  )

  it.each(fixtureMatrix)(
    'keeps %s runtime behavior identical for none and safe optimization',
    (_name, source) => {
      const name = _name as (typeof fixtureMatrix)[number][0]
      const none = transformJsx(source, {
        filename: `fixtures/${name}.tsx`,
        development: true,
        optimization: 'none',
      })
      const safe = transformJsx(source, {
        filename: `fixtures/${name}.tsx`,
        development: true,
        optimization: 'safe',
      })
      const noneSnapshot = runMatrixFixture(name, none.code, 'none')
      const safeSnapshot = runMatrixFixture(name, safe.code, 'safe')
      expect(safeSnapshot).toEqual(noneSnapshot)
      if (name === 'SVG and MathML namespaces') {
        expect(noneSnapshot.namespaces[0]).toBe('http://www.w3.org/2000/svg')
        expect(noneSnapshot.namespaces[1]).toBe(
          'http://www.w3.org/1998/Math/MathML',
        )
      }
      if (name === 'text adjacent to expressions') {
        expect(noneSnapshot.initialText).toContain('beforevalueafter')
        expect(noneSnapshot.initialText).toContain('Clicks: 6')
        expect(noneSnapshot.updatedText).toContain('beforeupdatedafter')
        expect(noneSnapshot.updatedText).toContain('Clicks: 7')
      }
      if (name === 'URL guard on direct bindings') {
        expect(noneSnapshot.initial).not.toContain('javascript:')
        expect(noneSnapshot.updated).toContain('https://benosjs.github.io')
      }
      if (name === 'SVG namespaces on direct bindings') {
        expect(noneSnapshot.namespaces[0]).toBe('http://www.w3.org/2000/svg')
        expect(noneSnapshot.initial).not.toContain('javascript:')
        expect(noneSnapshot.updated).toContain('xlink:href')
      }
      if (name === 'boolean attributes on direct bindings') {
        expect(noneSnapshot.formProperties).toEqual([
          'false',
          'true',
          '',
          'true',
          'false',
        ])
        expect(safeSnapshot.formProperties).toEqual(noneSnapshot.formProperties)
        expect(noneSnapshot.updated).toContain('title="second"')
      }
      if (name === 'class, style, and form properties on direct bindings') {
        expect(noneSnapshot.updated).toContain('class="second"')
        expect(noneSnapshot.updated).toContain('color: blue')
        expect(noneSnapshot.formProperties[2]).toBe('after')
      }
      if (name === 'errors')
        expect(noneSnapshot.initial).toContain('fixture failure')
    },
  )

  it.each(fixtureMatrix)(
    'keeps %s behavior identical in development and production output',
    (name, source) => {
      const snapshots = (development: boolean) =>
        (['none', 'safe'] as const).map((optimization) => {
          const result = transformJsx(source, {
            filename: `fixtures/${name}.tsx`,
            development,
            optimization,
          })
          expect(result.map.sources).toEqual([`fixtures/${name}.tsx`])
          expect(result.map.mappings).not.toBe('')
          return runMatrixFixture(name, result.code, optimization)
        })
      expect(snapshots(false)[0]).toEqual(snapshots(true)[0])
      expect(snapshots(false)[1]).toEqual(snapshots(true)[1])
    },
  )

  it('maps representative bindings to their original expressions', () => {
    const source = `function App(props) {
  return <div title={props.title}>{props.value()}</div>
}`
    const result = transformJsx(source, {
      filename: 'src/App.tsx',
      development: true,
    })
    const trace = new TraceMap(result.map)
    const positionOf = (token: string) => {
      const lines = result.code.split('\n')
      const line = lines.findIndex((value) => value.includes(token))
      expect(line).toBeGreaterThanOrEqual(0)
      return originalPositionFor(trace, {
        line: line + 1,
        column: (lines[line] ?? '').indexOf(token),
      })
    }
    expect(positionOf('scope.attr')).toMatchObject({
      source: 'src/App.tsx',
      line: 2,
      column: 21,
    })
    expect(positionOf('scope.child')).toMatchObject({
      source: 'src/App.tsx',
      line: 2,
      column: 35,
    })
  })

  it('maps direct bindings back to their original TSX expressions', () => {
    const source = `function App(props) {
  return <div title={props.title()}>{props.value()}</div>
}`
    for (const development of [true, false]) {
      const result = transformJsx(source, {
        filename: 'src/Direct.tsx',
        development,
        optimization: 'safe',
      })
      expect(result.code).toContain('__benos_direct_template(')
      const trace = new TraceMap(result.map)
      const positionOf = (token: string) => {
        const lines = result.code.split('\n')
        const line = lines.findIndex((value) => value.includes(token))
        expect(line).toBeGreaterThanOrEqual(0)
        return originalPositionFor(trace, {
          line: line + 1,
          column: (lines[line] ?? '').indexOf(token),
        })
      }
      expect(positionOf('title()')).toMatchObject({
        source: 'src/Direct.tsx',
        line: 2,
        column: 27,
      })
      expect(positionOf('value()')).toMatchObject({
        source: 'src/Direct.tsx',
        line: 2,
        column: 43,
      })
    }
  })

  it('preserves delegated event ordering, batching, and error reporting on direct output', () => {
    const result = transformJsx(
      `export function App(props) {
  return <button onClick={props.onClick}>run</button>
}`,
      {
        filename: 'src/direct-events.tsx',
        development: true,
        optimization: 'safe',
      },
    )
    expect(result.code).toContain('__benos_direct_template(')
    const module = evaluate(result.code, {
      ...domRuntime,
      ...domInternalRuntime,
    } as Record<string, unknown>)
    document.body.replaceChildren()
    const first = signal(0)
    const second = signal(0)
    const shouldThrow = signal(false)
    const order: string[] = []
    const reported: unknown[] = []
    const originalReportError = globalThis.reportError
    let effectRuns = 0
    let disposeEffect = (): void => undefined
    createRoot((dispose) => {
      disposeEffect = dispose
      effect(() => {
        first()
        second()
        effectRuns++
      })
    })
    globalThis.reportError = (error: unknown) => reported.push(error)
    const dispose = render(
      () =>
        (module.App as (props: object) => Child)({
          onClick: () => {
            first.set(first() + 1)
            second.set(second() + 1)
            if (shouldThrow()) throw new Error('direct handler failure')
            order.push('delegated')
          },
        }),
      document.body,
    )
    const button = document.querySelector('button')
    expect(button).not.toBeNull()
    button?.addEventListener('click', () => order.push('native'))
    button?.dispatchEvent(new Event('click', { bubbles: true }))
    expect(order).toEqual(['native', 'delegated'])
    expect(first()).toBe(1)
    expect(second()).toBe(1)
    expect(effectRuns).toBe(2)

    shouldThrow.set(true)
    expect(() =>
      button?.dispatchEvent(new Event('click', { bubbles: true })),
    ).not.toThrow()
    expect(reported).toHaveLength(1)
    expect((reported[0] as Error).message).toBe('direct handler failure')
    expect(first()).toBe(2)
    expect(second()).toBe(2)

    button?.addEventListener('click', (event) => event.stopPropagation())
    button?.dispatchEvent(new Event('click', { bubbles: true }))
    expect(first()).toBe(2)

    dispose()
    disposeEffect()
    globalThis.reportError = originalReportError
  })

  it('keeps none and safe behavior identical on a real TSX fixture', () => {
    const none = transformJsx(behaviorFixture, {
      filename: 'fixtures/App.tsx',
      development: true,
      optimization: 'none',
    })
    const safe = transformJsx(behaviorFixture, {
      filename: 'fixtures/App.tsx',
      development: true,
      optimization: 'safe',
    })
    expect(none.diagnostics).toEqual(safe.diagnostics)
    expect(none.map.sources).toEqual(['fixtures/App.tsx'])
    expect(safe.map.sources).toEqual(['fixtures/App.tsx'])
    expect(none.code).toContain('__benos_dynamic_child')
    expect(safe.code).toContain('__benos_direct_template')
    expect(runBehaviorFixture(none.code)).toEqual(runBehaviorFixture(safe.code))
  })

  it('keeps a dynamic child moving between text and nodes identical for none and safe optimization', () => {
    const source =
      'export const App = (props) => <main><p>{props.value()}</p><b>{props.count()}</b><ErrorBoundary fallback={(error) => <em>{error.message}</em>}><i>{props.risky()}</i></ErrorBoundary></main>'
    const run = (optimization: 'none' | 'safe') => {
      const { code } = transformJsx(source, {
        filename: 'fixtures/text-mode.tsx',
        development: true,
        optimization,
      })
      document.body.replaceChildren()
      const module = evaluate(
        code,
        { ...domRuntime, ...domInternalRuntime } as Record<string, unknown>,
        { ErrorBoundary: domRuntime.ErrorBoundary },
      )
      const value = signal<Child>('a')
      const count = signal(0)
      const risky = signal('fine')
      const steps: string[] = []
      const dispose = render(
        () =>
          (module.App as (props: Record<string, unknown>) => Child)({
            value,
            count,
            risky: () => {
              const next = risky()
              if (next === 'throw') throw new Error('later failure')
              return next
            },
          }),
        document.body,
      )
      steps.push(document.body.innerHTML)
      for (const next of [
        1,
        '',
        domRuntime.jsx('u', { children: 'element' }),
        'text again',
        ['c', 'd'],
        null,
        false,
        'e',
        0,
      ] as Child[]) {
        value.set(next)
        steps.push(document.body.innerHTML)
      }
      count.set(5)
      steps.push(document.body.innerHTML)
      risky.set('throw')
      steps.push(document.body.innerHTML)
      dispose()
      steps.push(document.body.innerHTML)
      return { code, steps }
    }
    const none = run('none')
    const safe = run('safe')
    expect(safe.code).toContain('__benos_direct_template')
    expect(safe.steps).toEqual(none.steps)
    expect(none.steps[3]).toContain('<u>element</u>')
    expect(none.steps[5]).toContain('cd')
    expect(none.steps.at(-2)).toContain('<em>later failure')
    expect(none.steps.at(-1)).toBe('')
  })

  it('replaces and clears compiled rows identically for none and safe optimization', () => {
    const source = `const Row = (props) => {
  const id = props.row().id
  props.cleanup(() => props.log(id))
  return <tr class={props.row().id === props.selected() ? 'on' : ''}><td>{props.row().id}</td><td><a onClick={() => props.pick(id)}>{props.row().label}</a></td></tr>
}
export const App = (props) => <table><tbody><For each={props.rows()} by={(row) => row.id}>{(row) => <Row row={row} selected={props.selected} cleanup={props.cleanup} log={props.log} pick={props.pick} />}</For></tbody></table>`
    const run = (optimization: 'none' | 'safe') => {
      const { code } = transformJsx(source, {
        filename: 'fixtures/rows.tsx',
        development: true,
        optimization,
      })
      document.body.replaceChildren()
      const module = evaluate(
        code,
        { ...domRuntime, ...domInternalRuntime } as Record<string, unknown>,
        { For },
      )
      const rows = signal([
        { id: 1, label: 'one' },
        { id: 2, label: 'two' },
      ])
      const selected = signal(1)
      const log: number[] = []
      const picks: number[] = []
      const steps: string[] = []
      const dispose = render(
        () =>
          (module.App as (props: Record<string, unknown>) => Child)({
            rows,
            selected,
            cleanup: onCleanup,
            log: (id: number) => log.push(id),
            pick: (id: number) => picks.push(id),
          }),
        document.body,
      )
      steps.push(document.body.innerHTML)
      const first = [...document.querySelectorAll('tr')]
      rows.set([
        { id: 3, label: 'three' },
        { id: 4, label: 'four' },
      ])
      steps.push(document.body.innerHTML)
      const second = [...document.querySelectorAll('tr')]
      rows.set([])
      steps.push(document.body.innerHTML)
      selected.set(3)
      document.body.append(...first, ...second)
      for (const link of document.querySelectorAll('a'))
        link.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      dispose()
      document.body.replaceChildren()
      return {
        code,
        steps,
        log,
        picks,
        detached: [...first, ...second].map((row) => row.className),
      }
    }
    const none = run('none')
    const deleteContents = vi.spyOn(Range.prototype, 'deleteContents')
    const safe = run('safe')
    const bulkRemovals = deleteContents.mock.calls.length
    deleteContents.mockRestore()
    expect(safe.code).toContain('__benos_direct_template')
    expect(safe.steps).toEqual(none.steps)
    expect(safe.log).toEqual([1, 2, 3, 4])
    expect(none.log).toEqual([1, 2, 3, 4])
    expect(safe.picks).toEqual([])
    expect(none.picks).toEqual([])
    expect(safe.detached).toEqual(none.detached)
    expect(none.steps[2]).not.toContain('<tr')
    expect(bulkRemovals).toBe(2)
  })

  it('dispatches and removes compiled event handlers identically for none and safe optimization', () => {
    const source = `const Row = (props) => (
  <div onClick={() => props.log('div')}>
    <button onClick={props.handler()} on:click={() => props.log('second')} onClickCapture={() => props.log('capture')} onMouseEnter={() => props.log('enter')}>{props.label}</button>
    <span onClick={(event) => { props.log('span'); event.stopPropagation() }}>stop</span>
  </div>
)
export const App = (props) => <section onClick={() => props.log('section')}>{props.show() ? <Row handler={props.handler} label="go" log={props.log} /> : null}</section>`
    const run = (optimization: 'none' | 'safe', host: Element | ShadowRoot) => {
      const { code } = transformJsx(source, {
        filename: 'fixtures/events.tsx',
        development: true,
        optimization,
      })
      const module = evaluate(code, {
        ...domRuntime,
        ...domInternalRuntime,
      } as Record<string, unknown>)
      const log: string[] = []
      const show = signal(true)
      const handler = signal<() => void>(() => log.push('first'))
      const root = host.getRootNode() as Document | ShadowRoot
      const removed = vi.spyOn(root, 'removeEventListener')
      const dispose = render(
        () =>
          (module.App as (props: Record<string, unknown>) => Child)({
            show,
            handler,
            log: (entry: string) => log.push(entry),
          }),
        host,
      )
      const click = (node: Element | null) =>
        node?.dispatchEvent(
          new MouseEvent('click', { bubbles: true, composed: true }),
        )
      const button = host.querySelector('button')
      click(button)
      button?.dispatchEvent(new MouseEvent('mouseenter'))
      click(host.querySelector('span'))
      handler.set(() => log.push('replaced'))
      click(button)
      log.push('|')
      show.set(false)
      expect(host.querySelector('button')).toBeNull()
      if (button) host.append(button)
      click(button)
      button?.dispatchEvent(new MouseEvent('mouseenter'))
      click(host.querySelector('section'))
      dispose()
      const clickListenerRemoved = removed.mock.calls.some(
        ([name]) => name === 'click',
      )
      removed.mockRestore()
      return { code, log, clickListenerRemoved }
    }
    document.body.replaceChildren()
    const none = run('none', document.body)
    document.body.replaceChildren()
    const safe = run('safe', document.body)
    expect(safe.code).toContain('__benos_direct_template')
    expect(safe.log).toEqual(none.log)
    expect(none.log).toEqual([
      'capture',
      'first',
      'second',
      'div',
      'section',
      'enter',
      'span',
      'capture',
      'replaced',
      'second',
      'div',
      'section',
      '|',
      'section',
    ])
    expect(safe.clickListenerRemoved).toBe(true)
    expect(none.clickListenerRemoved).toBe(true)

    document.body.replaceChildren()
    const shadowHost = document.createElement('div')
    document.body.append(shadowHost)
    const shadowNone = run('none', shadowHost.attachShadow({ mode: 'open' }))
    const otherHost = document.createElement('div')
    document.body.append(otherHost)
    const shadowSafe = run('safe', otherHost.attachShadow({ mode: 'open' }))
    expect(shadowSafe.log).toEqual(shadowNone.log)
    expect(shadowSafe.log).toEqual(none.log)
    expect(shadowSafe.clickListenerRemoved).toBe(true)
    document.body.replaceChildren()
  })

  it('runs a compiled component fixture on the DOM host', () => {
    const result = transformJsx(behaviorFixture, {
      filename: 'fixtures/App.tsx',
      development: true,
      optimization: 'none',
    })
    const module = evaluate(result.code, {
      ...domRuntime,
      ...domInternalRuntime,
    } as Record<string, unknown>)
    const label = signal('A')
    const show = signal(true)
    const items = signal([{ id: 1, name: 'one' }])
    let clicked = 0
    let ref: HTMLButtonElement | undefined
    const dispose = render(
      () =>
        (module.App as (props: Record<string, unknown>) => Child)({
          label,
          show,
          items,
          onClick: () => clicked++,
          ref: (node: HTMLButtonElement) => {
            ref = node
          },
        }),
      document.body,
    )
    expect(document.body.innerHTML).toContain('A')
    expect(document.body.innerHTML).toContain('on')
    expect(document.body.innerHTML).toContain('one')
    expect(ref).toBeInstanceOf(HTMLButtonElement)
    ref?.click()
    expect(clicked).toBe(1)
    label.set('B')
    show.set(false)
    items.set([{ id: 2, name: 'two' }])
    expect(document.body.innerHTML).toContain('B')
    expect(document.body.innerHTML).toContain('off')
    expect(document.body.innerHTML).toContain('two')
    dispose()
    expect(document.body.innerHTML).toBe('')
  })

  it('compiles member tags with a lowercase object as component values', () => {
    const source = `
export function App() {
  const form = { Field: (props) => <span>{props.label}</span> }
  const ui = { forms: { Input: (props) => <em>{props.label}</em> } }
  return <form><form.Field label="field" /><ui.forms.Input label="deep" /></form>
}
`
    for (const optimization of ['none', 'safe'] as const) {
      const result = transformJsx(source, {
        filename: 'fixtures/member-tags.tsx',
        development: true,
        optimization,
      })
      expect(result.code).not.toContain('"form".Field')
      const module = evaluate(result.code, {
        ...domRuntime,
        ...domInternalRuntime,
      } as Record<string, unknown>)
      const dispose = render(() => (module.App as () => Child)(), document.body)
      expect(document.querySelector('form > span')?.textContent).toBe('field')
      expect(document.querySelector('form > em')?.textContent).toBe('deep')
      dispose()
    }
  })

  it('keeps prop expressions lazy until the component reads them', () => {
    const source = `
function Child(props) { return <span>{props.value}</span> }
export function App() { return <Child value={read()} /> }
`
    let reads = 0
    const result = transformJsx(source, {
      filename: 'fixtures/lazy-props.tsx',
      development: true,
    })
    const module = evaluate(
      result.code,
      domRuntime as Record<string, unknown>,
      {
        read: () => {
          reads++
          return 'value'
        },
      },
    )
    const descriptor = (module.App as () => Child)()
    expect(reads).toBe(0)
    const dispose = render(() => descriptor, document.body)
    expect(reads).toBe(1)
    dispose()
  })

  it('evaluates spreads once in source order and lets later props win', () => {
    const source = `
export function App() {
  return <div {...first()} {...second()} title={explicit()} />
}
`
    const calls: string[] = []
    const result = transformJsx(source, {
      filename: 'fixtures/spreads.tsx',
      development: true,
    })
    const module = evaluate(
      result.code,
      domRuntime as Record<string, unknown>,
      {
        first: () => {
          calls.push('first')
          return { title: 'first', id: 'first' }
        },
        second: () => {
          calls.push('second')
          return { title: 'second', class: 'second' }
        },
        explicit: () => {
          calls.push('explicit')
          return 'explicit'
        },
      },
    )
    const descriptor = (module.App as () => Child)()
    expect(calls).toEqual(['first', 'second'])
    const dispose = render(() => descriptor, document.body)
    expect(calls).toEqual(['first', 'second', 'explicit'])
    expect(document.querySelector('div')?.getAttribute('title')).toBe(
      'explicit',
    )
    expect(document.querySelector('div')?.getAttribute('class')).toBe('second')
    dispose()
  })

  it('evaluates a binding once per run and reruns only for changed sources', () => {
    const source = 'export function App() { return <p>{read()}</p> }'
    const value = signal('a')
    let runs = 0
    const result = transformJsx(source, {
      filename: 'fixtures/binding.tsx',
      development: true,
    })
    const module = evaluate(
      result.code,
      domRuntime as Record<string, unknown>,
      {
        read: () => {
          runs++
          return value()
        },
      },
    )
    const dispose = render(() => (module.App as () => Child)(), document.body)
    expect(runs).toBe(1)
    value.set('b')
    expect(runs).toBe(2)
    value.set('b')
    expect(runs).toBe(2)
    dispose()
  })

  it('reports props destructuring and unsupported prop names', () => {
    const result = transformJsx(
      'export const App = ({ value }: { value: string }) => <div className="x" htmlFor="y" />',
      { filename: 'src/Diagnostics.tsx', development: true },
    )
    expect(result.diagnostics.map((item) => item.code)).toEqual(
      expect.arrayContaining([
        'unsupported-prop-name',
        'unsupported-prop-name',
        'props-destructuring',
      ]),
    )
    expect(result.diagnostics).toHaveLength(3)
    expect(
      result.diagnostics.find((item) => item.code === 'props-destructuring')
        ?.location,
    ).toEqual({
      line: 1,
      column: 20,
    })
    expect(
      result.diagnostics.find((item) => item.code === 'unsupported-prop-name')
        ?.location,
    ).toEqual({ line: 1, column: 58 })
  })

  it('reports raw HTML attributes separately', () => {
    const result = transformJsx(
      'export const App = (props) => <div innerHTML={props.value} />',
      { filename: 'src/RawHtml.tsx', development: true },
    )
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        code: 'raw-html-attribute',
        location: { line: 1, column: 35 },
      }),
    ])
  })

  it('rejects already lowered JSX with an actionable error', () => {
    expect(() =>
      transformJsx('const value = jsx("div", {})', {
        filename: 'src/Lowered.tsx',
      }),
    ).toThrow('already-lowered JSX')
  })

  it('rejects await in JSX bindings with a source diagnostic', () => {
    const result = transformJsx(
      'async function App() { return <div>{await value}</div> }',
      { filename: 'src/Await.tsx', development: true },
    )
    expect(result.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'async-binding',
          severity: 'error',
          location: { line: 1, column: 36 },
        }),
      ]),
    )
  })

  it('rejects yield in JSX bindings with a source diagnostic', () => {
    const result = transformJsx(
      'function* App() { return <div>{yield value}</div> }',
      { filename: 'src/Yield.tsx', development: true },
    )
    expect(result.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'async-binding',
          severity: 'error',
          location: { line: 1, column: 31 },
        }),
      ]),
    )
  })

  it('guards the automatic runtime when TSX was not compiled', () => {
    expect(() => untransformedJsx('div', {})).toThrow(
      'Benos JSX transform required',
    )
    expect(() => untransformedJsxDEV('div', {})).toThrow(
      'Benos JSX transform required',
    )
  })
})

describe('typescript option', () => {
  const source = [
    'type Row = { id: number }',
    'export const Item = (props: { row: Row }) => <li>{props.row.id as number}</li>',
  ].join('\n')

  it('strips types by default and keeps them with preserve', () => {
    const stripped = transformJsx(source, { filename: 'item.tsx' })
    const kept = transformJsx(source, {
      filename: 'item.tsx',
      typescript: 'preserve',
    })
    expect(stripped.code).not.toMatch(/type Row|as number|: \{/)
    expect(kept.code).toContain('type Row')
    expect(kept.code).toContain('as number')
    expect(kept.code).not.toContain('<li')
    expect(kept.map.sources).toEqual(['item.tsx'])
    expect(kept.code.split('\n')[0]).toBe(stripped.code.split('\n')[0])
  })
})

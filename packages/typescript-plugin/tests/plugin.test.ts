import { describe, expect, it } from 'vitest'
import ts from 'typescript'
import init from '../src/index.js'

const { check, codes, fixDestructuring } = init

function service(files: Record<string, string>) {
  const host: ts.LanguageServiceHost = {
    getScriptFileNames: () => Object.keys(files),
    getScriptVersion: () => '1',
    getScriptSnapshot: (name) =>
      files[name] === undefined
        ? ts.sys.fileExists(name)
          ? ts.ScriptSnapshot.fromString(ts.sys.readFile(name) ?? '')
          : undefined
        : ts.ScriptSnapshot.fromString(files[name] as string),
    getCurrentDirectory: () => '/',
    getCompilationSettings: () => ({
      jsx: ts.JsxEmit.Preserve,
      strict: true,
      target: ts.ScriptTarget.ES2022,
      noLib: false,
    }),
    getDefaultLibFileName: (options) => ts.getDefaultLibFilePath(options),
    fileExists: (name) => name in files || ts.sys.fileExists(name),
    readFile: (name) => files[name] ?? ts.sys.readFile(name),
  }
  const base = ts.createLanguageService(host)
  return init({ typescript: ts }).create({
    languageService: base,
  } as unknown as ts.server.PluginCreateInfo)
}

const source = (text: string) =>
  ts.createSourceFile(
    '/app.tsx',
    text,
    ts.ScriptTarget.ES2022,
    true,
    ts.ScriptKind.TSX,
  )

const prelude = `
declare function signal<T>(v: T): (() => T) & { set(v: T): void }
declare function computed<T>(fn: () => T): () => T
declare function For<T>(props: { each: T[]; by?: (item: T) => unknown; children: (item: () => T) => unknown }): unknown
declare namespace JSX { interface IntrinsicElements { [name: string]: any } type Element = unknown }
`

describe('@benosjs/typescript-plugin', () => {
  it('flags destructured props and offers a fix that reads through props', () => {
    const text = `function Card({ title, body: text }: { title: string; body: string }) {
  return <article><h2>{title}</h2><p>{text}</p><x v={{ title }} /></article>
}`
    const file = source(text)
    const found = check(ts, file)
    expect(found.map((item) => item.code)).toEqual([codes.propsDestructuring])
    const changes = fixDestructuring(ts, file, found[0]?.start ?? 0) ?? []
    const fixed = [...changes]
      .sort((a, b) => b.span.start - a.span.start)
      .reduce(
        (out, change) =>
          out.slice(0, change.span.start) +
          change.newText +
          out.slice(change.span.start + change.span.length),
        text,
      )
    expect(fixed).toContain(
      'function Card(props: { title: string; body: string })',
    )
    expect(fixed).toContain('<h2>{props.title}</h2><p>{props.body}</p>')
    expect(fixed).toContain('v={{ title: props.title }}')
  })

  it('flags signal reads in a component body but not in JSX, functions, or initial values', () => {
    const found = check(
      ts,
      source(`${prelude}
const Counter = () => {
  const count = signal(1)
  const double = computed(() => count() * 2)
  const start = signal(count())
  const label = 'n' + count()
  if (double() > 2) console.log('big')
  const onClick = () => count.set(count() + 1)
  return <button onClick={onClick}>{count()} {double()} {label} {start()}</button>
}`),
    )
    expect(
      found
        .filter((item) => item.code === codes.untrackedRead)
        .map((item) => item.message.split('(')[0]),
    ).toEqual(['count', 'double'])
  })

  it('suggests by for a For over objects, through the language service', () => {
    const plugin = service({
      '/app.tsx': `${prelude}
const rows = [{ id: 1 }]
const names = ['a']
export const A = () => <For each={rows}>{(row) => row().id}</For>
export const B = () => <For each={rows} by={(row) => row.id}>{(row) => row().id}</For>
export const C = () => <For each={names}>{(name) => name()}</For>
`,
    })
    const suggestions = plugin
      .getSuggestionDiagnostics('/app.tsx')
      .filter((item) => item.source === 'benos')
    expect(suggestions.map((item) => item.code)).toEqual([codes.forWithoutBy])
    const warnings = plugin
      .getSemanticDiagnostics('/app.tsx')
      .filter((item) => item.source === 'benos')
    expect(warnings).toEqual([])
  })

  it('returns the destructuring quick fix from getCodeFixesAtPosition', () => {
    const text = `${prelude}
export function Badge({ label }: { label: string }) { return <b>{label}</b> }
`
    const plugin = service({ '/app.tsx': text })
    const warning = plugin
      .getSemanticDiagnostics('/app.tsx')
      .find((item) => item.code === codes.propsDestructuring)
    expect(warning).toBeDefined()
    const fixes = plugin.getCodeFixesAtPosition(
      '/app.tsx',
      warning?.start ?? 0,
      (warning?.start ?? 0) + (warning?.length ?? 0),
      [codes.propsDestructuring],
      {},
      {},
    )
    expect(fixes.map((fix) => fix.fixName)).toContain('benos-props')
  })
})

import { describe, expect, it } from 'vitest'
import { transformReact } from '../src/index.js'

const run = (source: string, filename = 'component.tsx') =>
  transformReact(source, { filename })

const squash = (code: string) => code.replace(/\s+/g, ' ')

describe('transformReact', () => {
  it('maps state, memos, effects, refs and context', () => {
    const result = run(`
      import { useState, useMemo, useEffect, useRef, useContext, useCallback, useId } from 'react'
      import { Theme } from './theme'
      export function Counter(props: { step: number }) {
        const [count, setCount] = useState(0)
        const doubled = useMemo(() => count * 2, [count])
        const input = useRef<HTMLInputElement>(null)
        const theme = useContext(Theme)
        const id = useId()
        const increment = useCallback(() => setCount((c) => c + props.step), [props.step])
        useEffect(() => {
          const timer = setInterval(increment, 1000)
          return () => clearInterval(timer)
        }, [increment])
        useEffect(() => { input.current?.focus() }, [])
        return <input id={id} ref={input} className={theme} value={doubled} onChange={() => setCount(0)} />
      }
    `)
    const code = squash(result.code)
    expect(code).toContain('const count = signal(0)')
    expect(code).toContain('const doubled = computed(() => count() * 2)')
    expect(code).toContain('current: null as HTMLInputElement | null')
    expect(code).toContain('const theme = getContext(Theme)')
    expect(code).toContain('const id = createUniqueId()')
    expect(code).toContain(
      'const increment = () => count.update(c => c + props.step)',
    )
    expect(code).toContain(
      'effect(() => { const timer = setInterval(increment, 1000); onCleanup(() => clearInterval(timer)); })',
    )
    expect(code).toContain('onMount(() => { input.current?.focus(); })')
    expect(code).toContain('class={theme}')
    expect(code).toContain('value={doubled()}')
    expect(code).toContain('onInput={() => count.set(0)}')
    expect(code).toContain('ref={element => { input.current = element; }}')
    expect(code).toContain(
      'import { computed, createUniqueId, effect, getContext, onCleanup, onMount, signal } from "@benosjs/core"',
    )
    expect(code).not.toContain("from 'react'")
    expect(result.components).toEqual([
      { name: 'Counter', line: 4, clean: true, todos: [] },
    ])
  })

  it('turns destructured props into live reads, with defaults and rest', () => {
    const code = squash(
      run(`
        export const Card = ({ title, size = 2, ...rest }) => <h1 data-size={size} {...rest}>{title}</h1>
      `).code,
    )
    expect(code).toContain(
      'const Card = props => { const [, rest] = splitProps(props, ["title", "size"]);',
    )
    expect(code).toContain('data-size={props.size ?? 2}')
    expect(code).toContain('{props.title}')
  })

  it('keeps values computed from state live as functions', () => {
    const code = squash(
      run(`
        import { useState } from 'react'
        export function Cart(props) {
          const [items] = useState([])
          const total = items.length + props.extra
          return <p>{total}</p>
        }
      `).code,
    )
    expect(code).toContain('const total = () => items().length + props.extra')
    expect(code).toContain('<p>{total()}</p>')
  })

  it('maps lists, conditionals and early returns to For and Show', () => {
    const code = squash(
      run(`
        export function List(props) {
          if (props.loading) return <Spinner />
          return (
            <ul>
              {props.items.map((item, index) => (
                <li key={item.id}>{index}: {item.label}</li>
              ))}
              {props.empty && <p>Empty</p>}
              {props.error ? <b>Error</b> : null}
            </ul>
          )
        }
        function Spinner() { return <i /> }
      `).code,
    )
    expect(code).toContain(
      '<Show when={!props.loading} fallback={<Spinner />}>',
    )
    expect(code).toContain(
      '<For each={props.items} by={item => item.id}>{(item, index) => <li>{index()}: {item().label}</li>}</For>',
    )
    expect(code).toContain('<Show when={props.empty}><p>Empty</p></Show>')
    expect(code).toContain('<Show when={props.error}><b>Error</b></Show>')
  })

  it('converts style objects, forwardRef, memo, defaultProps and the entry point', () => {
    const code = squash(
      run(
        `
        import React from 'react'
        import ReactDOM from 'react-dom/client'
        const Box = React.forwardRef((props, ref) => <div ref={ref} style={{ fontSize: 12, zIndex: 2, marginTop: '1em' }} />)
        const Label = React.memo(({ text }) => <label htmlFor="x">{text}</label>)
        Label.defaultProps = { text: 'none' }
        ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><Box /></React.StrictMode>)
      `,
        'main.jsx',
      ).code,
    )
    expect(code).toContain(
      'const Box = props => <div ref={props.ref} style={{ "font-size": "12px", "z-index": "2", "margin-top": \'1em\' }} />',
    )
    expect(code).toContain(
      'const Label = props => <label for="x">{props.text ?? \'none\'}</label>',
    )
    expect(code).not.toContain('defaultProps')
    expect(code).toContain(
      "render(() => <><Box /></>, document.getElementById('root'))",
    )
    expect(code).toContain('import { render } from "@benosjs/dom"')
  })

  it('bridges React library components and flags what it cannot convert', () => {
    const result = run(`
      import { Component, useReducer } from 'react'
      import { FaTimes } from 'react-icons/fa'
      import { Link } from 'react-router-dom'
      import { useUser } from './auth'
      export function Row() {
        const user = useUser()
        return <p><FaTimes /><Link to="/">{user.name}</Link></p>
      }
      export function Reducer() {
        const [state, dispatch] = useReducer((s) => s, 0)
        return <p dangerouslySetInnerHTML={{ __html: state }} />
      }
      export class Old extends Component { render() { return <p /> } }
    `)
    const code = result.code
    expect(code).toContain(
      "import { FaTimes as ReactFaTimes } from 'react-icons/fa'",
    )
    expect(code).toContain('const FaTimes = fromReact(ReactFaTimes)')
    expect(code).toContain('TODO(benos-codemod): custom hook useUser')
    expect(code).toContain(
      'TODO(benos-codemod): Link from react-router-dom is React-only',
    )
    expect(code).toContain('TODO(benos-codemod): useReducer')
    expect(code).toContain('TODO(benos-codemod): dangerouslySetInnerHTML')
    expect(code).toContain('TODO(benos-codemod): class component')
    expect(
      result.components.map((component) => [component.name, component.clean]),
    ).toEqual([
      ['Row', false],
      ['Reducer', false],
      ['Old', false],
    ])
  })

  it('flags statements and branches that would run only once', () => {
    const result = run(`
      export function Tabs(props) {
        let classes = 'tab'
        if (props.active) { classes += ' active' }
        return <p class={classes} />
      }
    `)
    expect(result.code).toContain(
      'TODO(benos-codemod): this statement reads state or props once',
    )
    expect(result.components[0]?.clean).toBe(false)
  })

  it('maps React types to Benos types', () => {
    const code = squash(
      run(`
        import type { ReactNode, FC, MouseEvent, CSSProperties } from 'react'
        type Props = { children: ReactNode; style?: CSSProperties; onClick: (e: MouseEvent<HTMLButtonElement>) => void }
        export const Button: FC<Props> = (props) => <button onClick={props.onClick}>{props.children}</button>
      `).code,
    )
    expect(code).toContain('children: Child')
    expect(code).toContain('style?: JSX.Style')
    expect(code).toContain('(e: MouseEvent) => void')
    expect(code).toContain('const Button: Component<Props>')
    expect(code).toContain(
      'import { type Child, type Component, type JSX } from "@benosjs/dom"',
    )
  })

  it('spells DOM events the Benos way on elements only', () => {
    const code = squash(
      run(`
        import { Card } from './card'
        export function Row(props: { onOpen: () => void }) {
          return (
            <Card onMouseEnter={props.onOpen}>
              <div onKeyDown={props.onOpen} onDoubleClick={props.onOpen} onPointerDownCapture={props.onOpen} />
            </Card>
          )
        }
      `).code,
    )
    expect(code).toContain('<Card onMouseEnter={props.onOpen}>')
    expect(code).toContain('onKeydown={props.onOpen}')
    expect(code).toContain('onDblClick={props.onOpen}')
    expect(code).toContain('onPointerdownCapture={props.onOpen}')
  })

  it('leaves files without React untouched', () => {
    const source = 'export const add = (a: number, b: number) => a + b\n'
    const result = run(source, 'math.ts')
    expect(result.changed).toBe(false)
    expect(result.code).toBe(source)
  })
})

import { describe, expect, it } from 'vitest'
import { transformSolid } from '../src/index.js'

const squash = (code: string) => code.replace(/\s+/g, ' ')

describe('transformSolid', () => {
  it('maps signals, memos, effects, lifecycle and context (Solid 1)', () => {
    const result = transformSolid(
      `
      import { createSignal, createMemo, createEffect, onMount, onCleanup, useContext, For, Show } from 'solid-js'
      import { render } from 'solid-js/web'
      import { Theme } from './theme'
      export function Todos(props) {
        const [items, setItems] = createSignal([])
        const [filter, setFilter] = createSignal('')
        const visible = createMemo(() => items().filter((item) => item.includes(filter())))
        const theme = useContext(Theme)
        createEffect(() => console.log(visible().length))
        onMount(() => setItems((list) => [...list, 'first']))
        onCleanup(() => setFilter(''))
        return (
          <ul class={theme} classList={{ empty: !visible().length }}>
            <Show when={visible().length} fallback={<li>None</li>}>
              <For each={visible()}>{(item, index) => <li onClick={[setFilter, item]}>{index()}: {item}</li>}</For>
            </Show>
          </ul>
        )
      }
      render(() => <Todos />, document.body)
    `,
      { filename: 'todos.jsx' },
    )
    const code = squash(result.code)
    expect(code).toContain('const items = signal([])')
    expect(code).toContain(
      'const visible = computed(() => items().filter(item => item.includes(filter())))',
    )
    expect(code).toContain('const theme = getContext(Theme)')
    expect(code).toContain('effect(() => console.log(visible().length))')
    expect(code).toContain(
      "onMount(() => items.update(list => [...list, 'first']))",
    )
    expect(code).toContain("onCleanup(() => filter.set(''))")
    expect(code).toContain(
      'class={[theme, !visible().length && "empty"].filter(Boolean).join(" ")}',
    )
    expect(code).toContain(
      '{(item, index) => <li onClick={event => filter.set(item(), event)}>{index()}: {item()}</li>}',
    )
    expect(code).toContain('render(() => <Todos />, document.body)')
    expect(code).toContain(
      'import { computed, effect, getContext, onCleanup, onMount, signal } from "@benosjs/core"',
    )
    expect(code).toContain('import { For, Show, render } from "@benosjs/dom"')
    expect(code).not.toContain('solid-js')
    expect(result.components).toEqual([
      { name: 'Todos', line: 5, clean: true, todos: [] },
    ])
  })

  it('maps Solid 2 keyed lists, split effects, Errored, omit and class arrays', () => {
    const code = squash(
      transformSolid(
        `
        import { For, Errored, createEffect, createSignal, omit, onSettled } from 'solid-js'
        import type { JSX } from '@solidjs/web'
        export function Tabs(props: { items: { id: string }[]; class?: string }): JSX.Element {
          const [open, setOpen] = createSignal(false)
          const rest = omit(props, 'items')
          createEffect(open, (value) => { document.title = String(value) })
          onSettled(() => setOpen(true))
          return (
            <Errored fallback={<p>Failed</p>}>
              <div class={['tabs', props.class]} {...rest}>
                <For each={props.items} keyed={(item) => item.id}>{(item) => <b>{item().id}</b>}</For>
              </div>
            </Errored>
          )
        }
      `,
        { filename: 'tabs.tsx', solidVersion: 2 },
      ).code,
    )
    expect(code).toContain("const rest = splitProps(props, ['items'])[1]")
    expect(code).toContain(
      'effect(() => { const value = open(); untrack(() => (value => { document.title = String(value); })(value)); })',
    )
    expect(code).toContain('onMount(() => open.set(true))')
    expect(code).toContain('<ErrorBoundary fallback={<p>Failed</p>}>')
    expect(code).toContain(
      'class={[\'tabs\', props.class].filter(Boolean).join(" ")}',
    )
    expect(code).toContain(
      '<For each={props.items} by={item => item.id}>{item => <b>{item().id}</b>}</For>',
    )
    expect(code).toContain(
      'import { ErrorBoundary, For, splitProps, type JSX } from "@benosjs/dom"',
    )
    expect(code).not.toContain('solid-js')
  })

  it('imports auto-imported control flow and flags what it cannot convert', () => {
    const result = transformSolid(
      `
      import { createStore } from 'solid-js/store'
      import { A } from '@solidjs/router'
      export default function Nav(props) {
        const [state, setState] = createStore({ open: false })
        let menu
        return (
          <Show when={state.open}>
            <nav ref={menu} innerHTML={props.html}><A href="/">Home</A><Link /></nav>
          </Show>
        )
      }
    `,
      { filename: 'nav.jsx' },
    )
    const code = result.code
    expect(code).toContain('import { Show } from "@benosjs/dom"')
    expect(code).toContain('ref={element => {')
    expect(code).toContain('TODO(benos-codemod): createStore')
    expect(code).toContain(
      'TODO(benos-codemod): A from @solidjs/router is Solid-only',
    )
    expect(code).toContain('TODO(benos-codemod): innerHTML')
    expect(code).toContain('TODO(benos-codemod): <Link> is not imported')
    expect(result.components).toEqual([
      expect.objectContaining({ name: 'Nav', clean: false }),
    ])
  })

  it('spells DOM events the Benos way on elements only', () => {
    const code = squash(
      transformSolid(
        `
        import { Show } from 'solid-js'
        import { Card } from './card'
        export function Row(props: { onOpen: () => void }) {
          return (
            <Card onMouseEnter={props.onOpen}>
              <Show when={true}><div onKeyDown={props.onOpen} onDblClick={props.onOpen} /></Show>
            </Card>
          )
        }
      `,
        { filename: 'row.tsx' },
      ).code,
    )
    expect(code).toContain('<Card onMouseEnter={props.onOpen}>')
    expect(code).toContain('onKeydown={props.onOpen}')
    expect(code).toContain('onDblClick={props.onOpen}')
  })

  it('leaves files without Solid untouched', () => {
    const source = 'export const one = 1\n'
    expect(transformSolid(source, { filename: 'one.ts' })).toMatchObject({
      changed: false,
      code: source,
    })
  })
})

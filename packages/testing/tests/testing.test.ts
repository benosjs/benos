// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { computed, effect, onCleanup, signal } from '@benosjs/core'
import { For, Show, jsx } from '@benosjs/dom'
import { resource, Suspense } from '@benosjs/async'
import {
  cleanup,
  controlledLoader,
  fireEvent,
  render,
  renderRoot,
  screen,
  user,
  waitFor,
  within,
} from '../src/index.js'

afterEach(cleanup)

function Counter() {
  const count = signal(0)
  return jsx('section', {
    'aria-label': 'Counter',
    children: [
      jsx('h2', { children: 'Count' }),
      jsx('p', {
        'data-testid': 'value',
        get children() {
          return `Value: ${count()}`
        },
      }),
      jsx('button', {
        onClick: () => count.set(count() + 1),
        children: 'Increment',
      }),
    ],
  })
}

describe('@benosjs/testing', () => {
  it('renders, queries by role and text, and reacts to clicks', async () => {
    render(() => jsx(Counter, {}))
    expect(
      screen.getByRole('heading', { name: 'Count', level: 2 }),
    ).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Counter' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Increment' }))
    await user.click(screen.getByRole('button', { name: /incr/i }))
    expect(screen.getByTestId('value').textContent).toBe('Value: 2')
    expect(screen.getByText('Value: 2')).toBe(screen.getByTestId('value'))
    expect(screen.queryByText('Value: 0')).toBeNull()
  })

  it('types into labelled fields and reads display values', async () => {
    const name = signal('')
    render(() =>
      jsx('form', {
        children: [
          jsx('label', { for: 'n', children: 'Name' }),
          jsx('input', {
            id: 'n',
            placeholder: 'Your name',
            onInput: (event: Event) =>
              name.set((event.currentTarget as HTMLInputElement).value),
          }),
          jsx('output', {
            get children() {
              return `Hello ${name()}`
            },
          }),
        ],
      }),
    )
    const field = screen.getByLabelText('Name')
    expect(screen.getByPlaceholderText('Your name')).toBe(field)
    await user.type(field, 'Ada')
    expect(screen.getByDisplayValue('Ada')).toBe(field)
    expect(screen.getByRole('status').textContent).toBe('Hello Ada')
    await user.clear(field)
    expect(screen.getByRole('status').textContent).toBe('Hello ')
  })

  it('scopes queries with within and reports misses with the DOM', () => {
    const { container } = render(() =>
      jsx('ul', {
        children: jsx(For, {
          each: ['a', 'b', 'c'],
          children: (item: () => string) => jsx('li', { children: item() }),
        }),
      }),
    )
    const list = within(container).getByRole('list')
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    expect(() => screen.getByRole('listitem')).toThrow(/Found 3 elements/)
    expect(() => screen.getByText('zzz')).toThrow(
      /Unable to find[\s\S]*<li>a<\/li>/,
    )
  })

  it('ignores hidden elements unless asked', () => {
    render(() =>
      jsx('div', {
        children: [
          jsx('button', { hidden: true, children: 'Secret' }),
          jsx('button', { children: 'Open' }),
        ],
      }),
    )
    expect(screen.queryByRole('button', { name: 'Secret' })).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Secret', hidden: true }),
    ).toBeTruthy()
  })

  it('controls resource loading without timers', async () => {
    const loader = controlledLoader<number, { name: string }>()
    const id = signal(1)
    function User() {
      const user = resource(() => id(), loader.load)
      return jsx('p', {
        get children() {
          return user.read()?.name ?? ''
        },
      })
    }
    render(() =>
      jsx(Suspense, {
        fallback: jsx('p', { children: 'Loading' }),
        children: jsx(User, {}),
      }),
    )
    expect(screen.getByText('Loading')).toBeTruthy()
    expect(loader.pending()).toEqual([1])
    await loader.resolve(1, { name: 'Ada' })
    expect(await screen.findByText('Ada')).toBeTruthy()
    id.set(2)
    await loader.resolve(2, { name: 'Grace' })
    await waitFor(() => expect(screen.getByText('Grace')).toBeTruthy())
    // The boundary falls back without a transition and remounts its content,
    // which asks for 2 again (docs/dx-findings.md).
    expect(loader.calls).toEqual([1, 2, 2])
  })

  it('fires typed events that bubble to delegated handlers', () => {
    const keys: string[] = []
    render(() =>
      jsx('div', {
        onKeyDown: (event: KeyboardEvent) => keys.push(event.key),
        children: jsx('input', {}),
      }),
    )
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' })
    expect(keys).toEqual(['Enter'])
  })

  it('runs reactive code in a root and disposes it', () => {
    const log: string[] = []
    const count = signal(1)
    const { result, dispose } = renderRoot(() => {
      const double = computed(() => count() * 2)
      effect(() => {
        log.push(`effect ${double()}`)
        onCleanup(() => log.push('cleanup'))
      })
      return double
    })
    count.set(2)
    expect(result()).toBe(4)
    dispose()
    expect(log).toEqual(['effect 2', 'cleanup', 'effect 4', 'cleanup'])
  })

  it('unmounts on cleanup', () => {
    const { container } = render(() =>
      jsx(Show, { when: true, children: jsx('p', { children: 'here' }) }),
    )
    expect(document.body.contains(container)).toBe(true)
    cleanup()
    expect(document.body.contains(container)).toBe(false)
  })
})

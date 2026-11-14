// @vitest-environment happy-dom
import { hook } from './install-default.js'
import { must } from './support.js'
import { afterEach, expect, it } from 'vitest'
import { signal } from '@benosjs/core'
import { jsx, render } from '../../dom/src/index.js'
import { connectInProcess } from '../src/testing.js'

const roots: Array<() => void> = []
afterEach(() => {
  while (roots.length) roots.pop()?.()
  document.body.replaceChildren()
})

function mountButton(): HTMLButtonElement {
  const cls = signal('a')
  const host = document.createElement('div')
  document.body.append(host)
  roots.push(
    render(
      () =>
        jsx('button', {
          get class() {
            return cls()
          },
        }),
      host,
    ),
  )
  return must(host.querySelector('button'))
}

it('records bindings from the first connection on, and keeps recording', () => {
  expect(hook.bindings).toEqual({ mode: 'connect', since: null })
  const before = mountButton()
  expect(hook.records.bindingsAt.get(before)).toBeUndefined()
  // Roots and components are recorded from load regardless.
  expect([...must(hook.runtimes[0]).roots].length).toBeGreaterThan(0)

  const connection = connectInProcess()
  const hello = connection.request<{ bindings: { since: number | null } }>(
    'hello',
  )
  expect(hello.bindings.since).not.toBeNull()
  const during = mountButton()
  expect(hook.records.bindingsAt.get(during)).toHaveLength(1)

  connection.disconnect()
  const after = mountButton()
  expect(hook.records.bindingsAt.get(after)).toHaveLength(1)
  expect(hook.records.bindingsAt.get(before)).toBeUndefined()
})

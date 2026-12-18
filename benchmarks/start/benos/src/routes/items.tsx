import { signal } from '@benosjs/core'
import { For } from '@benosjs/dom'
import { routes } from '@benosjs/start/routes'
import { items } from '../../../data.mjs'

export function loader() {
  return items()
}

export const head = { title: 'Items' }

export default function Items() {
  const list = routes.items.match().data
  const count = signal(0)
  return (
    <main>
      <h1>Items</h1>
      <button type="button" onClick={() => count.set(count() + 1)}>
        Clicked {count()}
      </button>
      <ul>
        <For each={list()} by={(item) => item.id}>
          {(item) => (
            <li>
              {item().name}: ${item().price}
            </li>
          )}
        </For>
      </ul>
    </main>
  )
}

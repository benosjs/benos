import { Title } from '@solidjs/meta'
import { createAsync, query } from '@solidjs/router'
import { createSignal, For } from 'solid-js'
import { items } from '../../../data.mjs'

const getItems = query(async () => {
  'use server'
  return items()
}, 'items')

export const route = { preload: () => getItems() }

export default function Items() {
  const list = createAsync(() => getItems())
  const [count, setCount] = createSignal(0)
  return (
    <main>
      <Title>Items</Title>
      <h1>Items</h1>
      <button type="button" onClick={() => setCount(count() + 1)}>
        Clicked {count()}
      </button>
      <ul>
        <For each={list()}>
          {(item) => (
            <li>
              {item.name}: ${item.price}
            </li>
          )}
        </For>
      </ul>
    </main>
  )
}

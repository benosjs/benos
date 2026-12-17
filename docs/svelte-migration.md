# Svelte migration guide

Svelte 5's runes and Benos signals are close relatives: `$state` is a
signal, `$derived` is a computed value, and `$effect` is an effect. A
Svelte component's script runs once, like a Benos component. The main
changes are that reads are explicit calls (`count()`), and markup moves
from Svelte blocks to JSX.

## Concepts

| Svelte 5                                     | Benos                                                           |
| -------------------------------------------- | --------------------------------------------------------------- |
| `let count = $state(0)`, `count++`           | `const count = signal(0)`, `count.update((n) => n + 1)`         |
| `$state({ ... })` deep object                | one signal per field, or a signal holding an object you replace |
| `$derived(count * 2)`                        | `computed(() => count() * 2)`                                   |
| `$effect(() => ...)`, returned teardown      | `effect(() => ...)` with `onCleanup(...)`                       |
| `$effect.pre`                                | `effect` (Benos runs it after render bindings)                  |
| `let { title, size = 2 } = $props()`         | `props.title`, `props.size ?? 2` (do not destructure)           |
| `$bindable()`                                | a value prop plus an `onChange` callback prop                   |
| `onMount`, `onDestroy`                       | `onMount`, `onCleanup`                                          |
| `setContext(key, value)` / `getContext(key)` | `<Context.Provider value={...}>` / `getContext(Context)`        |
| stores (`writable`, `$store`)                | signals in a module                                             |
| snippets, `{@render children()}`             | `props.children`, and props that are functions returning JSX    |
| `use:action`                                 | `ref={(element) => { ...; onCleanup(...) }}`                    |
| `bind:this`                                  | `ref={(element) => ...}`                                        |
| transitions and animations                   | no equivalent; use CSS transitions                              |
| SvelteKit                                    | `@benosjs/router` and `@benosjs/server`                         |

## Markup

| Svelte                                        | JSX                                                                       |
| --------------------------------------------- | ------------------------------------------------------------------------- |
| `{name}`                                      | `{name()}`                                                                |
| `{#if a}...{:else if b}...{:else}...{/if}`    | `<Show when={a()} fallback={...}>`, or `<Switch>`/`<Match>`               |
| `{#each items as item, i (item.id)}`          | `<For each={items()} by={(item) => item.id}>{(item, i) => ...}</For>`     |
| `{#await promise}...{:then value}...{/await}` | `resource()` with `<Suspense>` from `@benosjs/async`                      |
| `{#key value}`                                | `<Show>` on a keyed value, or `<Dynamic>`                                 |
| `onclick={save}` (or `on:click`)              | `onClick={save}`                                                          |
| `bind:value={text}`                           | `value={text()} onInput={(event) => text.set(event.currentTarget.value)}` |
| `class:active={on}`                           | `class={on() ? 'active' : ''}`                                            |
| `style:color={color}`                         | `style={{ color: color() }}`                                              |
| `{@html html}`                                | not supported; render elements                                            |

`<For>` gives the child function accessors: `item()` and `i()`.

## A component, side by side

```svelte
<script lang="ts">
  let { step = 1, onchange }: { step?: number; onchange?: (n: number) => void } = $props()
  let count = $state(0)
  let doubled = $derived(count * 2)
  $effect(() => {
    document.title = `${count} clicks`
  })
</script>

<button onclick={() => { count += step; onchange?.(count) }}>
  {count} ({doubled})
</button>
```

```tsx
import { computed, effect, signal } from '@benosjs/core'

export function Counter(props: {
  step?: number
  onChange?: (value: number) => void
}) {
  const count = signal(0)
  const doubled = computed(() => count() * 2)
  effect(() => {
    document.title = `${count()} clicks`
  })
  return (
    <button
      onClick={() => {
        count.update((value) => value + (props.step ?? 1))
        props.onChange?.(count())
      }}
    >
      {count()} ({doubled()})
    </button>
  )
}
```

## Each blocks and await blocks

```tsx
import { signal } from '@benosjs/core'
import { For, Show } from '@benosjs/dom'
import { Suspense, resource } from '@benosjs/async'

interface Post {
  id: number
  title: string
}

function Posts(props: { page: number }) {
  const posts = resource(
    () => props.page,
    async (page, { signal }) => {
      const response = await fetch(`/api/posts?page=${page}`, { signal })
      return (await response.json()) as Post[]
    },
  )
  return (
    <ul>
      <For each={posts.read() ?? []} by={(post) => post.id}>
        {(post, index) => (
          <li>
            {index() + 1}. {post().title}
          </li>
        )}
      </For>
    </ul>
  )
}

export function Feed() {
  const page = signal(1)
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <Posts page={page()} />
      <Show when={page() > 1}>
        <button onClick={() => page.update((n) => n - 1)}>Previous</button>
      </Show>
      <button onClick={() => page.update((n) => n + 1)}>Next</button>
    </Suspense>
  )
}
```

## Actions become refs

```tsx
import { onCleanup } from '@benosjs/core'

function clickOutside(element: HTMLElement, close: () => void): void {
  const listener = (event: MouseEvent) => {
    if (!element.contains(event.target as Node)) close()
  }
  document.addEventListener('click', listener, true)
  onCleanup(() => document.removeEventListener('click', listener, true))
}

export function Menu(props: { onClose: () => void }) {
  return <div ref={(element) => clickOutside(element, props.onClose)}>Menu</div>
}
```

## Moving incrementally

Svelte renders custom elements natively, so a Benos component can replace a
Svelte component inside a running Svelte app with `defineElement` from
`@benosjs/elements`:

```tsx
import { signal } from '@benosjs/core'
import { defineElement } from '@benosjs/elements'

function Rating(props: { value: number; max: number }) {
  const hover = signal<number | null>(null)
  return (
    <span
      onMouseover={() => hover.set(props.max)}
      onMouseout={() => hover.set(null)}
    >
      {'★'.repeat(hover() ?? props.value)}
      {'☆'.repeat(props.max - (hover() ?? props.value))}
    </span>
  )
}

defineElement('benos-rating', Rating, {
  props: {
    value: { type: 'number', default: 0, reflect: true },
    max: { type: 'number', default: 5 },
  },
})
```

```svelte
<benos-rating value={stars} max="10"></benos-rating>
```

Svelte sets a known property when the element has one, so `value` and
`max` arrive as properties and update the Benos bindings in place. Replace
the Svelte tree from the leaves up, then remove Svelte when the root is
Benos.

There is no Svelte codemod: `.svelte` files differ too much from JSX for a
mechanical conversion to be reliable.

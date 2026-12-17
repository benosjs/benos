# Vue migration guide

Vue and Benos share the core idea: reactive state, and updates that touch
only the DOM that reads it. The differences are in where code runs. A Vue
`setup` function runs once, like a Benos component, so most Composition API
code moves over line by line. Templates become JSX, and directives become
components and attributes.

## Concepts

| Vue                                      | Benos                                                                  |
| ---------------------------------------- | ---------------------------------------------------------------------- |
| `ref(0)`, `count.value`, `count.value++` | `signal(0)`, `count()`, `count.update((n) => n + 1)`                   |
| `reactive({ ... })`                      | one signal per field, or a signal holding an object you replace        |
| `computed(() => ...)`                    | `computed(() => ...)`, read with `doubled()`                           |
| `watchEffect(fn)`                        | `effect(fn)`                                                           |
| `watch(source, (value, old) => ...)`     | `effect(() => { const value = source(); untrack(() => ...) })`         |
| `onMounted`, `onUnmounted`               | `onMount`, `onCleanup`                                                 |
| `provide(key, value)` / `inject(key)`    | `<Context.Provider value={...}>` / `getContext(Context)`               |
| `defineProps`                            | the component's `props` parameter (do not destructure it)              |
| `defineEmits`, `emit('save', value)`     | a callback prop: `props.onSave(value)`                                 |
| default slot, named slots                | `props.children`, and props that hold JSX                              |
| scoped slots                             | props that are functions returning JSX                                 |
| template refs (`ref="input"`)            | `ref={(element) => ...}`                                               |
| `<Teleport to="body">`                   | `<Portal mount={document.body}>`                                       |
| `<Suspense>`, async `setup`              | `<Suspense>` and `resource()` from `@benosjs/async`                    |
| `<KeepAlive>`, `<Transition>`            | no equivalent; keep state in signals outside the component, use CSS    |
| Pinia store                              | a module of signals and functions, or `@benosjs/query` for server data |
| Vue Router                               | `@benosjs/router`                                                      |

## Templates

| Template                                    | JSX                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------- |
| `{{ name }}`                                | `{name()}`                                                                |
| `:title="title"`, `:class="{ active: on }"` | `title={title()}`, `class={on() ? 'active' : ''}`                         |
| `@click="save"`                             | `onClick={save}`                                                          |
| `v-if` / `v-else-if` / `v-else`             | `<Show when={...} fallback={...}>`, or `<Switch>`/`<Match>`               |
| `v-for="item in items" :key="item.id"`      | `<For each={items()} by={(item) => item.id}>{(item) => ...}</For>`        |
| `v-show="open"`                             | `style={{ display: open() ? '' : 'none' }}`                               |
| `v-model="text"`                            | `value={text()} onInput={(event) => text.set(event.currentTarget.value)}` |
| `v-html`                                    | not supported; render elements                                            |

`<For>` gives the child function accessors: `item()` and `index()`.

## A component, side by side

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
const props = defineProps<{ step: number }>()
const emit = defineEmits<{ change: [value: number] }>()
const count = ref(0)
const doubled = computed(() => count.value * 2)
function add() {
  count.value += props.step
  emit('change', count.value)
}
</script>

<template>
  <button @click="add">{{ count }} ({{ doubled }})</button>
</template>
```

```tsx
import { computed, signal } from '@benosjs/core'

export function Counter(props: {
  step: number
  onChange?: (value: number) => void
}) {
  const count = signal(0)
  const doubled = computed(() => count() * 2)
  function add() {
    count.update((value) => value + props.step)
    props.onChange?.(count())
  }
  return (
    <button onClick={add}>
      {count()} ({doubled()})
    </button>
  )
}
```

## Lists, conditions and forms

```tsx
import { signal } from '@benosjs/core'
import { For, Show } from '@benosjs/dom'

interface Todo {
  id: number
  text: string
  done: boolean
}

export function TodoList() {
  const todos = signal<Todo[]>([])
  const draft = signal('')
  const add = (event: SubmitEvent) => {
    event.preventDefault()
    todos.update((list) => [
      ...list,
      { id: Date.now(), text: draft(), done: false },
    ])
    draft.set('')
  }
  return (
    <form onSubmit={add}>
      <input
        value={draft()}
        onInput={(event) => draft.set(event.currentTarget.value)}
      />
      <Show when={todos().length} fallback={<p>Nothing to do.</p>}>
        <ul>
          <For each={todos()} by={(todo) => todo.id}>
            {(todo) => <li class={todo().done ? 'done' : ''}>{todo().text}</li>}
          </For>
        </ul>
      </Show>
    </form>
  )
}
```

## provide and inject

```tsx
import { createContext, getContext, signal } from '@benosjs/core'
import type { Signal } from '@benosjs/core'
import type { Child, JSX } from '@benosjs/dom'

type Mode = 'light' | 'dark'
const Theme = createContext<Signal<Mode>>(signal('light'))
// Context.Provider is typed as returning unknown in 0.8; this names its JSX type.
const ThemeProvider = Theme.Provider as (props: {
  value: Signal<Mode>
  children?: Child
}) => JSX.Element

function Toolbar() {
  const theme = getContext(Theme)
  return <nav class={theme()}>Toolbar</nav>
}

export function App() {
  const theme = signal<Mode>('dark')
  return (
    <ThemeProvider value={theme}>
      <Toolbar />
    </ThemeProvider>
  )
}
```

A provider's value is fixed when it is created, like a value passed to
`provide` once. Provide a signal, as above, when the value changes.

## Moving incrementally

Vue renders custom elements natively, so a Benos component can replace a
Vue component inside a running Vue app with `defineElement` from
`@benosjs/elements`:

```tsx
import { signal } from '@benosjs/core'
import { defineElement } from '@benosjs/elements'

function Counter(props: { step: number; onChange?: (value: number) => void }) {
  const count = signal(0)
  return (
    <button
      onClick={() => {
        count.update((value) => value + props.step)
        props.onChange?.(count())
      }}
    >
      {count()}
    </button>
  )
}

defineElement('benos-counter', Counter, {
  props: {
    step: { type: 'number', default: 1 },
    onChange: { type: 'any' },
  },
})
```

```vue
<benos-counter :step="2" :onChange.prop="onChange" />
```

Tell Vue to treat the tag as a custom element
(`compilerOptions.isCustomElement: (tag) => tag.startsWith('benos-')`).
Attributes map to typed props; a callback is a `type: 'any'` prop set as a
property with Vue's `.prop` modifier. A component can also dispatch DOM
events from `getElementHost()` for Vue's `@event` listeners. Replace the Vue
tree from the leaves up, then remove Vue when the root is Benos.

There is no Vue codemod: templates and SFCs differ too much from JSX for a
mechanical conversion to be reliable.

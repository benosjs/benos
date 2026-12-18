export interface Lesson {
  id: string
  title: string
  /** Trusted HTML written in this file. */
  body: string
  start: string
  solution: string
}

export const lessons: Lesson[] = [
  {
    id: 'signals',
    title: '1. Signals and components',
    body: `<p>A component is a function that runs <strong>once</strong>. A
<code>signal</code> holds a value; reading it inside JSX makes that one spot of
the page update when the signal changes. Nothing else re-runs.</p>
<p>Make the button count its clicks: call <code>count.set(count() + 1)</code>
in its <code>onClick</code>.</p>`,
    start: `import { signal } from '@benosjs/core'

export function App() {
  const count = signal(0)
  return (
    <button onClick={() => {}}>
      Clicked {count()} times
    </button>
  )
}`,
    solution: `import { signal } from '@benosjs/core'

export function App() {
  const count = signal(0)
  return (
    <button onClick={() => count.set(count() + 1)}>
      Clicked {count()} times
    </button>
  )
}`,
  },
  {
    id: 'computed',
    title: '2. Computed values',
    body: `<p><code>computed</code> derives a value from signals and caches it until
one of them changes. Show whether the count is even, with
<code>computed(() =&gt; count() % 2 === 0)</code>.</p>`,
    start: `import { computed, signal } from '@benosjs/core'

export function App() {
  const count = signal(0)
  // const even = computed(...)
  return (
    <section>
      <button onClick={() => count.set(count() + 1)}>{count()}</button>
      <p>Even: ?</p>
    </section>
  )
}`,
    solution: `import { computed, signal } from '@benosjs/core'

export function App() {
  const count = signal(0)
  const even = computed(() => count() % 2 === 0)
  return (
    <section>
      <button onClick={() => count.set(count() + 1)}>{count()}</button>
      <p>Even: {even() ? 'yes' : 'no'}</p>
    </section>
  )
}`,
  },
  {
    id: 'effects',
    title: '3. Effects and cleanup',
    body: `<p><code>effect</code> runs after the DOM updates and again when what it read
changes. <code>onCleanup</code> inside it runs before the next run and when the
component goes away. Start a timer that ticks every second, and clear it in
<code>onCleanup</code>.</p>`,
    start: `import { effect, onCleanup, signal } from '@benosjs/core'

export function App() {
  const seconds = signal(0)
  effect(() => {
    // const id = setInterval(...)
    // onCleanup(() => clearInterval(id))
  })
  return <p>{seconds()} s</p>
}`,
    solution: `import { effect, onCleanup, signal } from '@benosjs/core'

export function App() {
  const seconds = signal(0)
  effect(() => {
    const id = setInterval(() => seconds.set(seconds() + 1), 1000)
    onCleanup(() => clearInterval(id))
  })
  return <p>{seconds()} s</p>
}`,
  },
  {
    id: 'lists',
    title: '4. Show and For',
    body: `<p><code>&lt;Show&gt;</code> renders its children when <code>when</code>
is truthy. <code>&lt;For&gt;</code> renders a list; <code>by</code> keeps each
row when the list is rebuilt from new objects. The child receives the item as
an accessor: <code>item().name</code>.</p>
<p>Render the todos as a list, and show "All done" when none are left.</p>`,
    start: `import { signal } from '@benosjs/core'
import { For, Show } from '@benosjs/dom'

export function App() {
  const todos = signal([
    { id: 1, name: 'Learn signals', done: true },
    { id: 2, name: 'Learn For', done: false },
  ])
  const left = () => todos().filter((todo) => !todo.done).length
  return (
    <section>
      <ul>{/* For each todo */}</ul>
      {/* Show "All done" when left() === 0 */}
    </section>
  )
}`,
    solution: `import { signal } from '@benosjs/core'
import { For, Show } from '@benosjs/dom'

export function App() {
  const todos = signal([
    { id: 1, name: 'Learn signals', done: true },
    { id: 2, name: 'Learn For', done: false },
  ])
  const left = () => todos().filter((todo) => !todo.done).length
  const finish = (id) =>
    todos.set(todos().map((todo) => (todo.id === id ? { ...todo, done: true } : todo)))
  return (
    <section>
      <ul>
        <For each={todos()} by={(todo) => todo.id}>
          {(todo) => (
            <li>
              {todo().name} {todo().done ? '✓' : <button onClick={() => finish(todo().id)}>Done</button>}
            </li>
          )}
        </For>
      </ul>
      <Show when={left() === 0} fallback={<p>{left()} left</p>}>
        <p>All done</p>
      </Show>
    </section>
  )
}`,
  },
  {
    id: 'forms',
    title: '5. Events and inputs',
    body: `<p>Events are props starting with <code>on</code>. Keep an input's value in
a signal: set it in <code>onInput</code> and pass it back as
<code>value</code>. Greet the person by name as they type.</p>`,
    start: `import { signal } from '@benosjs/core'

export function App() {
  const name = signal('')
  return (
    <label>
      Name <input value={name()} />
      <p>Hello, ...</p>
    </label>
  )
}`,
    solution: `import { signal } from '@benosjs/core'

export function App() {
  const name = signal('')
  return (
    <label>
      Name <input value={name()} onInput={(event) => name.set(event.currentTarget.value)} />
      <p>Hello, {name() || 'stranger'}</p>
    </label>
  )
}`,
  },
  {
    id: 'props',
    title: '6. Props',
    body: `<p>Props passed from JSX are getters, so a child reads the parent's
current value. <strong>Don't destructure them</strong>: destructuring reads each
prop once. Fix <code>Badge</code> so it updates.</p>`,
    start: `import { signal } from '@benosjs/core'

function Badge({ count }) {
  return <b>{count} new</b>
}

export function App() {
  const count = signal(1)
  return (
    <p>
      <Badge count={count()} />
      <button onClick={() => count.set(count() + 1)}>More</button>
    </p>
  )
}`,
    solution: `import { signal } from '@benosjs/core'

function Badge(props) {
  return <b>{props.count} new</b>
}

export function App() {
  const count = signal(1)
  return (
    <p>
      <Badge count={count()} />
      <button onClick={() => count.set(count() + 1)}>More</button>
    </p>
  )
}`,
  },
  {
    id: 'context',
    title: '7. Context',
    body: `<p><code>createContext</code> passes a value down without props. Wrap the
tree in <code>Theme.Provider</code> and read it with
<code>getContext(Theme)</code>. Provide <code>'dark'</code>.</p>`,
    start: `import { createContext, getContext } from '@benosjs/core'

const Theme = createContext('light')

function Panel() {
  const theme = getContext(Theme)
  return <p>The theme is {theme}</p>
}

export function App() {
  return <Panel />
}`,
    solution: `import { createContext, getContext } from '@benosjs/core'

const Theme = createContext('light')

function Panel() {
  const theme = getContext(Theme)
  return <p>The theme is {theme}</p>
}

export function App() {
  return (
    <Theme.Provider value="dark">
      <Panel />
    </Theme.Provider>
  )
}`,
  },
  {
    id: 'async',
    title: '8. Async data',
    body: `<p>A <code>resource</code> loads data for a key and reloads when the key
changes. <code>read()</code> inside <code>&lt;Suspense&gt;</code> shows the
fallback while it loads. Load a user for each id, with a fallback.</p>`,
    start: `import { signal } from '@benosjs/core'
import { resource, Suspense } from '@benosjs/async'

const wait = (ms) => new Promise((done) => setTimeout(done, ms))

function User(props) {
  const user = resource(
    () => props.id,
    async (id) => {
      await wait(500)
      return { name: 'User ' + id }
    },
  )
  return <p>{user.read()?.name}</p>
}

export function App() {
  const id = signal(1)
  return (
    <section>
      <button onClick={() => id.set(id() + 1)}>Next</button>
      {/* Wrap User in Suspense with a fallback */}
      <User id={id()} />
    </section>
  )
}`,
    solution: `import { signal } from '@benosjs/core'
import { resource, Suspense } from '@benosjs/async'

const wait = (ms) => new Promise((done) => setTimeout(done, ms))

function User(props) {
  const user = resource(
    () => props.id,
    async (id) => {
      await wait(500)
      return { name: 'User ' + id }
    },
  )
  return <p>{user.read()?.name}</p>
}

export function App() {
  const id = signal(1)
  return (
    <section>
      <button onClick={() => id.set(id() + 1)}>Next</button>
      <Suspense fallback={<p>Loading…</p>}>
        <User id={id()} />
      </Suspense>
    </section>
  )
}`,
  },
]

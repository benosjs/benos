# Testing Benos components

`@benosjs/testing` renders components with the real DOM renderer and gives you
queries modelled on Testing Library: find elements by role, label, and text,
the way users and assistive technology find them.

```sh
npm install -D @benosjs/testing vitest happy-dom
```

```tsx
// counter.test.tsx
// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest'
import { signal } from '@benosjs/core'
import { cleanup, render, screen, user } from '@benosjs/testing'

afterEach(cleanup)

function Counter() {
  const count = signal(0)
  return (
    <button onClick={() => count.set(count() + 1)}>
      Clicked {count()} times
    </button>
  )
}

it('counts clicks', async () => {
  render(() => <Counter />)
  await user.click(screen.getByRole('button', { name: /clicked 0/i }))
  expect(screen.getByRole('button').textContent).toBe('Clicked 1 times')
})
```

## Render

`render(app, { container?, wrapper? })` mounts `app` into a new `<div>` on
`document.body` and returns the queries bound to it, plus `container`,
`unmount()`, and `html()`. `wrapper` wraps the app, for providers or a router.
`cleanup()` unmounts everything; call it after each test (it is registered
automatically when the runner exposes a global `afterEach`).

`renderRoot(fn)` runs reactive code in its own root without a DOM and returns
`{ result, dispose }`, for testing signals, computeds, and effects.

## Queries

Each kind comes in six variants: `getBy…` (one match or throw), `getAllBy…`,
`queryBy…` (one match or `null`), `queryAllBy…`, and the async `findBy…` and
`findAllBy…`, which retry until a timeout (default 1000 ms).

| Kind              | Matches                                                             |
| ----------------- | ------------------------------------------------------------------- |
| `Role`            | Explicit or implicit ARIA role, with `name`, `level`, and `checked` |
| `LabelText`       | Form fields by their `<label>`, `aria-label`, or `aria-labelledby`  |
| `Text`            | Elements whose own text matches                                     |
| `PlaceholderText` | The `placeholder` attribute                                         |
| `DisplayValue`    | The current value of an input, select, or textarea                  |
| `TestId`          | `data-testid`                                                       |

Matchers are strings (whole text, whitespace normalized), regular expressions,
or functions. `{ exact: false }` matches a case-insensitive substring. Hidden
elements (`hidden`, `aria-hidden="true"`, `display: none`) are skipped unless
you pass `{ hidden: true }`. `screen` queries `document.body`; `within(node)`
scopes queries to a node. A failed query throws with the DOM it searched.

## Events and user interaction

`fireEvent.click(element)`, `fireEvent.input(...)`, `fireEvent.keyDown(element,
{ key: 'Enter' })`, and the other helpers dispatch events of the right type
that bubble, so Benos's delegated handlers receive them.

`user` performs the whole sequence a person causes and waits for the
resulting updates: `user.click`, `user.type(field, 'text')`, `user.clear`,
`user.selectOptions`, `user.check`, and `user.keyboard(element, 'Escape')`.

## Data loading

`controlledLoader()` gives you a fetcher whose requests wait until the test
settles them: no timers, any order.

```tsx
const loader = controlledLoader<number, { name: string }>()
function User(props: { id: number }) {
  const user = resource(() => props.id, loader.load)
  return <p>{user.read()?.name}</p>
}

render(() => (
  <Suspense fallback={<p>Loading</p>}>
    <User id={1} />
  </Suspense>
))
expect(screen.getByText('Loading')).toBeTruthy()
await loader.resolve(1, { name: 'Ada' })
expect(await screen.findByText('Ada')).toBeTruthy()
```

`loader.calls` lists every key requested, and `loader.pending()` the ones not
settled. `resolve` and `reject` settle every pending request for a key. Use
`deferred()` for a single promise you settle by hand, `waitFor(fn)` to retry an
assertion, and `flush()` to let promise reactions run.

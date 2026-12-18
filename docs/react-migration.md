# React migration guide

Benos keeps component functions run-once and moves reactive work into signal
bindings. The migration is straightforward when each React render-time read is
made an explicit signal read or accessor read.

## Run-once components

React components rerun when state changes. Benos components run once when their
descriptor is materialized. A JSX expression in a text, attribute, child, or
event binding remains live; a value read into a local in the component body is
a snapshot.

```tsx
import { signal } from '@benosjs/core'
import { render } from '@benosjs/dom'

const name = signal('Ada')
function Greeting() {
  return <p>Hello {name()}</p>
}

const host = document.querySelector('#app')
if (!(host instanceof HTMLElement)) throw new Error('Missing #app')
render(() => <Greeting />, host)
```

Use `effect` for an external side effect and `onCleanup` for its teardown. Do
not expect a component body to observe later writes.

## Props and destructuring

JSX prop expressions are getter-backed when they are dynamic. Reading
`props.value` inside a binding observes the current value; destructuring it in
setup snapshots it. Development diagnostics and the ESLint rule flag visible
destructuring. Use `splitProps` when a helper needs a subset of props.

`className` and `htmlFor` stay rejected with a diagnostic. Write the platform
names `class` and `for`.

## `<For>` accessors

`<For>` children receive `item()` and `index()` accessors. Keep the accessor in
the binding so keyed updates preserve the item owner and update the DOM:

```tsx
import { For, render } from '@benosjs/dom'

function Rows(props: { rows: readonly { id: number; label: string }[] }) {
  return (
    <For each={props.rows} by={(row) => row.id}>
      {(row, index) => (
        <p>
          {index()}: {row().label}
        </p>
      )}
    </For>
  )
}

const host = document.querySelector('#app')
if (!(host instanceof HTMLElement)) throw new Error('Missing #app')
render(() => <Rows rows={[{ id: 1, label: 'one' }]} />, host)
```

## Route state

React routers re-render a component with new params. Benos keeps the route
component mounted and updates `route.match()` accessors in place. Read
`match.params()` and `match.data()` inside JSX or an effect; a read in setup
is a snapshot. Loader and lazy-import failures go to the route `error` view,
while render errors go to `<ErrorBoundary>`. The [router guide](./router.md)
shows both.

## Callback refs

React callback refs often receive an element and then `null` on unmount. Benos
refs receive only the concrete, non-null element. Put teardown in `onCleanup`
while the ref is executing under its owner:

```tsx
import { onCleanup } from '@benosjs/core'
import { render } from '@benosjs/dom'

function FocusTarget() {
  return (
    <input
      ref={(element) => {
        const listener = () => element.focus()
        element.addEventListener('dblclick', listener)
        onCleanup(() => element.removeEventListener('dblclick', listener))
      }}
    />
  )
}

const host = document.querySelector('#app')
if (!(host instanceof HTMLElement)) throw new Error('Missing #app')
render(() => <FocusTarget />, host)
```

## Event ordering

Benos batches every event handler automatically. Common bubbling events are
delegated at the document or shadow root; capture, custom, and non-bubbling
events use native listeners. The exact order is summarized in the event table
in [event-ordering.md](./event-ordering.md).

## Moving one component at a time

`@benosjs/react` runs both frameworks in one app, so a React app can move a
component at a time (or a Benos app can keep a React library). The design
and its guarantees are in [interop.md](./architecture/interop.md).

Keep React components in their own files, compiled by React's JSX plugin,
and give the Benos plugin the rest:

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import benos from '@benosjs/vite'

export default defineConfig({
  esbuild: { jsx: 'preserve' },
  plugins: [
    benos({ exclude: /\.react\.tsx$/ }),
    react({ include: /\.react\.tsx$/ }),
  ],
})
```

A React component inside Benos is wrapped once with `fromReact`. Its props
are read by one Benos effect, so the React component re-renders when a
signal it receives through a prop changes:

```tsx
import { signal } from '@benosjs/core'
import { render } from '@benosjs/dom'
import { fromReact } from '@benosjs/react'
import type { FunctionComponent } from 'react'

declare const ReactDatePicker: FunctionComponent<{
  value: Date
  onChange: (next: Date) => void
}>

const DatePicker = fromReact(ReactDatePicker)
const day = signal(new Date())

function Booking() {
  return (
    <form>
      <DatePicker value={day()} onChange={(next) => day.set(next)} />
      <output>{day().toDateString()}</output>
    </form>
  )
}

const host = document.querySelector('#app')
if (!(host instanceof HTMLElement)) throw new Error('Missing #app')
render(() => <Booking />, host)
```

A Benos component inside React is wrapped with `toReact` and used like any
React component. It runs once per React mount; each React render updates
one signal per prop:

```tsx
import { For } from '@benosjs/dom'
import { toReact } from '@benosjs/react'

function Chart(props: { points: readonly number[] }) {
  return (
    <svg viewBox="0 0 100 20">
      <For each={props.points}>
        {(point, index) => (
          <rect x={index() * 10} y={20 - point()} width={8} height={point()} />
        )}
      </For>
    </svg>
  )
}

// In a .react.tsx file: <ReactChart points={points} />
export const ReactChart = toReact(Chart)
```

- **Children.** Benos children passed to a React component keep the Benos
  context of the place they were written. React children passed to a Benos
  component render as portals of the outer React tree, so they keep React
  context and state.
- **Context.** Nested islands share context automatically: a React
  component inside a Benos component inside React sees the outer React
  providers, and the reverse holds for Benos context. At a single boundary,
  `bridgeContext(benosContext, ReactContext)` passed as `bridges` carries a
  value across. A changed React value remounts the bridged Benos tree, so
  bridge a stable store or a signal. `useSignal(read)` subscribes React code
  to a Benos signal.
- **Events.** DOM events bubble across both boundaries. Inside a React tree,
  React ancestors' handlers run before Benos's delegated handlers.
- **Server rendering** is client only: each side renders an empty host on
  the server.

## The codemod

`@benosjs/codemod` rewrites React components to Benos and reports which
ones converted without manual edits:

```sh
npx @benosjs/codemod react src --dry-run
npx @benosjs/codemod react src
```

It maps `useState`, `useMemo`, `useCallback`, `useEffect` (with cleanups),
`useRef`, `useContext`, destructured props, values derived from state,
`.map` lists, `&&` and ternary conditionals, early returns, `className`,
style objects, `forwardRef`, `memo`, `defaultProps` and the `createRoot`
entry. Components from React UI libraries are wrapped with `fromReact`.
Everything else gets a `// TODO(benos-codemod): ...` comment naming the
Benos replacement. On three open-source React apps it converted 37% of
components without manual edits; custom hooks, routers, class components
and component libraries make up most of the rest
([measurement](./checkpoints/io-16d.md)). Run your formatter and the type
checker afterwards.

# @benosjs/react

![Benos logo](https://raw.githubusercontent.com/benosjs/benos/main/assets/brand/benos-mark-navy.png)

Run React components inside a Benos app and Benos components inside a React
app, so an app can move one component at a time.

```sh
npm install @benosjs/react react react-dom
```

## React inside Benos

```tsx
import { signal } from '@benosjs/core'
import { render } from '@benosjs/dom'
import { fromReact } from '@benosjs/react'
import { DatePicker as ReactDatePicker } from 'some-react-library'

const DatePicker = fromReact(ReactDatePicker)
const day = signal(new Date())

render(
  () => <DatePicker value={day()} onChange={(next: Date) => day.set(next)} />,
  document.querySelector('#app')!,
)
```

- The React component renders into a `<benos-react>` element with
  `display: contents`.
- Props are read by one Benos effect: when a signal read by any prop changes,
  the React component re-renders with the new props. The Benos component
  around it does not re-run.
- Benos children become one React child that mounts them. They keep the
  Benos context of the place they were written.
- Removing the component from the Benos tree unmounts the React tree and runs
  its effect cleanups.

## Benos inside React

```ts
import { createElement } from 'react'
import { toReact } from '@benosjs/react'
import { Chart as BenosChart } from './chart'

const Chart = toReact(BenosChart)

export function Report(props: { rows: number[] }) {
  return createElement(Chart, { rows: props.rows })
}
```

- The Benos component runs once per React mount, into a `<benos-root>`
  element with `display: contents`.
- Every React render writes the props to one signal per prop, in one batch,
  so only bindings that read a changed prop update.
- React children render as portals of the React tree they were written in, so
  they keep React context and state.
- React islands inside a Benos island inside React render as portals of the
  outer React tree, so they see its context (theme, router, store) directly.

## Context and signals

```ts
import { createContext } from '@benosjs/core'
import { createContext as createReactContext } from 'react'
import { bridgeContext, fromReact, toReact, useSignal } from '@benosjs/react'

const BenosTheme = createContext('light')
const ReactTheme = createReactContext('light')
const theme = bridgeContext(BenosTheme, ReactTheme)

const Toolbar = fromReact(ReactToolbar, { bridges: [theme] })
const Panel = toReact(BenosPanel, { bridges: [theme] })
```

- `fromReact(..., { bridges })` provides the Benos context's value to the
  React context.
- `toReact(..., { bridges })` provides the React context's value to the Benos
  context. A Benos provider value is fixed, so a changed React value remounts
  the Benos tree; bridge a stable store or signal to avoid that.
- `useSignal(read)` subscribes a React component to a Benos signal or
  computed.

## Events

DOM events bubble natively across both boundaries. Inside a React tree, Benos
handlers delegated at the document run after React ancestors' handlers;
capture handlers run first. See
[interop.md](https://github.com/benosjs/benos/blob/main/docs/architecture/interop.md#events).

## Server rendering

Client only. On the server each side renders its empty host element, and the
other framework mounts in the browser.

## License

MIT

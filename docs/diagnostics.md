# Diagnostics

The compiler reports these in development builds. `@benosjs/vite` shows each
one as a Vite warning with a link to its section here; the TypeScript plugin
(`docs/editor.md`) reports the props and signal-read problems as you type.

## props-destructuring

Destructuring a component's props, in its parameter or from `props` in its
body, reads every prop once, when the component runs. Props passed from JSX
are getters, so the destructured names stop updating when the parent's values
change.

```tsx
// Reads once:
function Badge({ count }: { count: number }) {
  return <b>{count}</b>
}
// Updates:
function Badge(props: { count: number }) {
  return <b>{props.count}</b>
}
```

To pass some props through and use others, use `splitProps` from
`@benosjs/dom`.

## async-binding

`await` and `yield` inside a JSX expression would make a binding wait, which
bindings can't do: they run synchronously when a signal they read changes.
Load the data with `resource()` from `@benosjs/async` and read it in the JSX.

## unsupported-prop-name

Benos uses the HTML attribute names: `class`, not `className`; `for`, not
`htmlFor`.

## raw-html-attribute

`innerHTML`, `outerHTML`, `dangerouslySetInnerHTML`, and `html` are not
props. Set markup through a `ref` and an explicit DOM API after deciding it is
safe.

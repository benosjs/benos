# @benosjs/elements

![Benos logo](https://raw.githubusercontent.com/benosjs/benos/main/assets/brand/benos-mark-navy.png)

Publish any Benos component as a custom element, so it can be used from
plain HTML or from any other framework.

```sh
npm install @benosjs/elements @benosjs/core @benosjs/dom
```

```tsx
import { defineElement, getElementHost } from '@benosjs/elements'

function Counter(props: { count: number; label: string }) {
  const host = getElementHost()
  return (
    <button
      onClick={() =>
        host.dispatchEvent(
          new CustomEvent('change', { detail: props.count + 1 }),
        )
      }
    >
      {props.label}: {props.count}
    </button>
  )
}

defineElement('my-counter', Counter, {
  props: {
    count: { type: 'number', reflect: true, default: 0 },
    label: { default: 'Count' },
  },
  styles: 'button { font: inherit }',
})
```

```html
<my-counter count="3" label="Clicks"></my-counter>
```

## Props

Each entry in `props` becomes an element property backed by a signal and,
unless `attribute: false` or `type: 'any'`, an observed attribute (kebab-case
of the prop name by default).

| Option      | Meaning                                                                              |
| ----------- | ------------------------------------------------------------------------------------ |
| `type`      | `string` (default), `number`, `boolean` (presence), `json`, or `any` (property only) |
| `attribute` | Attribute name, or `false` for a property-only prop                                  |
| `reflect`   | Write property changes back to the attribute                                         |
| `default`   | Value while neither the property nor the attribute is set                            |

Writing a property or attribute updates the component's bindings in place;
the component never re-runs. A property set before `defineElement` runs is
kept and applied when the element upgrades.

## Rendering and lifecycle

- `shadow` (default `{ mode: 'open' }`) renders into a shadow root, where
  `props.children` is a `<slot>`, so light-DOM children project. Pass
  `shadow: false` to render into the element itself.
- `styles` adds `<style>` elements before the component's output.
- The component mounts when the element connects. Moving the element keeps
  its state; removing it disposes the Benos tree (running every
  `onCleanup`) after the current task. Re-inserting mounts it again from the
  current property values.
- `getElementHost()` returns the element, for dispatching events.

Custom elements are client only; server rendering them with declarative
shadow DOM is a planned follow-up.

## License

MIT

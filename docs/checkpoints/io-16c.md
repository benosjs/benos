# IO-16c — Custom-element output (`@benosjs/elements`)

**Status:** Complete. Approval: the user authorized autonomous work on the
road-to-1.0 plan on 2026-12-11 ("keep going until you finish our plan for
benos merge whenever needed and after finishing do a final release").

## Delivered

- `packages/elements` (`@benosjs/elements` 0.8.1), as designed in
  [interop.md](../architecture/interop.md#custom-elements-defineelement):
  - `defineElement(name, Component, { props, shadow, styles })` registers
    the component and returns the typed constructor
    (`BenosElementConstructor<P>`, instances `BenosElement<P>`).
  - One signal per declared prop behind a prototype accessor; typed
    attribute parsing (`string`, `number`, `boolean`, `json`; `any` is
    property-only); `reflect` writes property changes back with a guard
    against the attribute callback.
  - Early properties (set before the definition) are moved behind the
    accessor at upgrade and reflected on connect.
  - Open shadow root by default with `props.children` as a `<slot>`;
    `shadow: false` renders into the element; `styles` become `<style>`
    elements.
  - Mount on connect; disposal deferred one microtask on disconnect, so a
    move keeps state and a removal runs every `onCleanup`; re-insertion
    mounts again from the current props.
  - `getElementHost()` for events; a clear error when called outside a DOM.
- It uses only the public `@benosjs/core` and `@benosjs/dom` APIs.
- Browser fixture `tests/browser/elements-fixture.{html,tsx}`, alias in
  `tests/browser/vite.config.ts`, size row, type test, README.

## Tests

| Suite                                  | Result                                         |
| -------------------------------------- | ---------------------------------------------- |
| Playwright `elements.spec.ts`, 6 tests | 18 of 18 passed (Chromium, Firefox and WebKit) |
| Vitest happy-dom `elements.test.ts`    | 5 passed                                       |
| Vitest `types.test.ts` + type-check    | passed                                         |

The browser tests cover upgrade of an element declared in the HTML,
attribute parsing by type, reflection (and a non-reflected prop), slot
projection, shadow styles via computed colour, events through
`getElementHost`, move without disposal, disposal on removal, re-insertion,
light-DOM rendering with delegated events, and early-property upgrade.

## Size

`@benosjs/elements` with core and DOM external: **1,283 B** minified + gzip.
Proposed budget **1,536 B** (new row; no existing cap changes).

## Decisions for review

1. **Package name.** `@benosjs/elements` rather than a `@benosjs/dom`
   subpath, because `@benosjs/dom` is out of bounds for this phase and a
   separate package keeps DOM's budget untouched.
2. **No SSR.** Declarative shadow DOM output is follow-up 4 in interop.md.

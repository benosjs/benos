# IO-16b — `@benosjs/react`

**Status:** Complete. Approval: the user authorized autonomous work on the
road-to-1.0 plan on 2026-12-11 ("keep going until you finish our plan for
benos merge whenever needed and after finishing do a final release").

## Delivered

- `packages/react` (`@benosjs/react` 0.8.1): `fromReact`, `toReact`,
  `bridgeContext`, `useSignal`, and the `BenosPropsOf` / `ReactPropsOf`
  types, as designed in [interop.md](../architecture/interop.md).
  - React, react-dom and (optionally) `@types/react` are peer dependencies,
    `>=18.0.0`. Development uses React 19.3.1.
  - Nested islands: a React island inside a Benos island inside React
    renders as a portal of the outer React tree; a Benos island inside a
    React island inside Benos mounts under the outer Benos owner, through the
    DOM stage hook async and router already use.
- Wiring needed to build and test it: root `tsconfig.json` reference,
  `scripts/build.mjs` (React externals), a size row in `check-size.mjs`, and
  the type test in `tests/tsconfig.types.json`. Release wiring is 16e.
- README with both directions, context, events and the SSR rule.

## Tests

`packages/react/tests` (Vitest; happy-dom for the DOM file):

| Area        | Covered                                                                                                                |
| ----------- | ---------------------------------------------------------------------------------------------------------------------- |
| `fromReact` | mount, prop signal re-renders the same React DOM node, React effect cleanup on Benos disposal                          |
| Children    | Benos children inside React keep the call site's Benos context and update without re-running                           |
| Context     | `bridgeContext` Benos → React; React → Benos with remount on change; nested portal mode; nested owner mode             |
| `toReact`   | runs once, per-prop updates keep DOM identity, cleanup on React unmount, React children as portals keeping state       |
| Events      | React handler then Benos ancestor; React `stopPropagation` stops Benos; Benos capture, React ancestor, Benos delegated |
| Strict Mode | double effects leave one live Benos mount                                                                              |
| `useSignal` | one React re-render per signal write                                                                                   |
| Server      | `renderToString` emits the empty `fromReact` host; React SSR emits the empty `toReact` host; neither side is called    |
| Types       | prop and children mapping both ways; mismatched bridge types rejected                                                  |

15 tests pass, with no React warnings on stderr.

## Size

`@benosjs/react` with core, DOM, React and react-dom external: **1,625 B**
minified + gzip. Proposed budget: **2,048 B** (new row; no existing cap
changes).

## Decisions for review

1. **Budget.** 2,048 B for a package that did not exist; the alternative,
   no row, would let it grow unseen.
2. **React 18.** The peer range is `>=18`; the APIs used (`createRoot`,
   `createPortal`, `useSyncExternalStore`, `Context.Provider`) exist in 18,
   but only React 19.3.1 was run here.
3. **Event order inside React** stays as documented until the delegation
   root hook (follow-up 1 in interop.md) is approved.

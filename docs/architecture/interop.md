# Interop: React bridge, custom elements, and codemods

**Status:** Phase 16a design, implemented in 16b–16d on `feat/interop`. The
design adds three packages and changes no existing package. Where a better
result would need a framework hook, the hook is listed under
[follow-ups](#follow-ups-framework-hooks) instead of being added here.

## Goal and boundary

Existing code should be able to run next to Benos while it is moved:

- a React component rendered inside a Benos tree (`fromReact`),
- a Benos component rendered inside a React tree (`toReact`),
- any Benos component published as a custom element (`defineElement`),
- codemods that move React and Solid source to Benos (`@benosjs/codemod`).

The bridge is an interop layer, not a compatibility mode. Each side keeps its
own model: React still re-renders its components, Benos still runs a
component once and updates bindings. The bridge translates at the boundary
only: props, children, DOM events and context.

Non-goals: running React hooks inside Benos components, Benos signals as
React state without a subscription, server rendering across the boundary
(see [SSR](#ssr-client-only)), and React Native.

## Packages

| Package             | Entry points                                                   | Peer dependencies                                     |
| ------------------- | -------------------------------------------------------------- | ----------------------------------------------------- |
| `@benosjs/react`    | `fromReact`, `toReact`, `bridgeContext`                        | `react` ≥ 18, `react-dom` ≥ 18, `@benosjs/core`/`dom` |
| `@benosjs/elements` | `defineElement`, `getElementHost`                              | `@benosjs/core`/`dom` as dependencies                 |
| `@benosjs/codemod`  | `benos-codemod` CLI, `transformReact`, `transformSolid` (Node) | Babel 8 as dependencies                               |

`@benosjs/react` and `@benosjs/elements` use the same private hooks
`@benosjs/async` and `@benosjs/router` already use: `createInternalOwner`
and `runWithOwner` from `@benosjs/core/internal`, and the stage function
from `@benosjs/dom/internal`. All packages ship together at one version, so
a private hook never crosses a version boundary. Application code still may
not import those subpaths (`check:public-imports`).

## React inside Benos: `fromReact`

```ts
function fromReact<P extends object>(
  component: React.ComponentType<P>,
  options?: {
    as?: string // host tag, default 'benos-react'
    bridges?: readonly ContextBridge<unknown>[]
  },
): Component<P>
```

`fromReact` returns an ordinary Benos component. Used as
`<Chart data={rows()} onSelect={pick} />` it behaves as below.

### Mount and unmount

The Benos component renders one host element, `<benos-react>` with
`display: contents`, so the host adds no box to layout. Its `ref` callback
(which runs once, with the concrete element, per
[renderer.md](./renderer.md#refs-and-lifecycle)) starts the React side:

- **Root mode.** If no React tree encloses this Benos tree, the bridge calls
  `createRoot(host)` and renders into it. Disposing the Benos owner unmounts
  the root. When the dispose happens while React is committing (a Benos tree
  torn down by an enclosing React tree), the unmount is deferred to a
  microtask, because React forbids unmounting a root synchronously during
  its own render.
- **Portal mode.** If the Benos tree was itself mounted by `toReact`, the
  React element is rendered with `createPortal(element, host)` into that
  enclosing React tree instead of a second root. The React component then
  sees every React context of the outer app (theme, router, store) without a
  bridge, and React synthetic events bubble along the React tree as they do
  for any portal. Disposing the Benos owner removes the portal.

The choice is automatic: `toReact` provides a private Benos context carrying
a "portal host" for its React tree; `fromReact` reads it at setup.

### Props as signals

A Benos component runs once, but its props object is getter-backed. The
bridge installs one Benos `effect` that reads every enumerable prop except
`children` and renders the React element with that snapshot. Any signal read
by any prop getter therefore re-renders the React component, and only that
React component, with the new props. This is the same contract as a React
parent re-rendering a child: React's own memoization (`memo`, keys) applies
unchanged. Function props (callbacks) pass through as they are; a callback
read through a getter is re-read on every change, so a new function identity
re-renders React like it would in React.

### Children

Benos children are lazy. When the Benos call site has children, the React
component receives `children` as one React element, `<BenosSlot>`, which
renders a `<benos-slot>` host (`display: contents`) and mounts the Benos
children into it. The slot mounts them through the DOM stage hook **under a
Benos owner created at the bridge's setup**, so the children keep the Benos
context and error boundaries of the place they were written, not of the
React tree they are displayed in. React may move, hide or remount the slot;
each slot mount is a fresh Benos branch, and React unmounting the slot
disposes the branch.

### Context

- **React context into the React component:** automatic in portal mode
  (the enclosing React tree's providers apply). In root mode there is no
  enclosing React tree, so a value must come from Benos through a bridge.
- **Benos context into the React component:** `bridgeContext(benosContext,
ReactContext)` creates a bridge. `fromReact(..., { bridges })` reads each
  Benos context at setup and wraps the React element in the matching React
  provider. A Benos context value is fixed when its provider is created
  ([ownership.md](./ownership.md#context-resolution)), so the bridged React
  value never changes; put a signal in the context to share changing data,
  and read it in React through `useSignal` (below).
- **Benos context into Benos children of the React component:** automatic,
  through the owner the slot mounts under.

### Reading signals in React

`useSignal(read)` subscribes a React component to a Benos signal or
computed with `useSyncExternalStore`: the subscription is a Benos `effect`
created in a detached root and disposed with the component. It lets React
code read Benos state that crosses the boundary through props or context.

## Benos inside React: `toReact`

```ts
function toReact<P extends object>(
  component: Component<P>,
  options?: { as?: string; bridges?: readonly ContextBridge<unknown>[] },
): React.FunctionComponent<P & { children?: React.ReactNode }>
```

### Mount and unmount

The React component renders a host element (`<benos-root>`,
`display: contents`) and, in a layout effect, mounts the Benos component
into it. It mounts **once** per React mount; later React renders update the
props signals but never re-run the Benos component. The layout effect's
cleanup disposes the Benos tree. React's development double-invocation of
effects (Strict Mode) mounts, disposes and mounts again; the result is the
same as a single mount.

- If this React tree was itself rendered by `fromReact` (Benos → React →
  Benos), the Benos component mounts under the outer Benos owner that
  `fromReact` exposes through a private React context. Benos context, error
  boundaries and disposal then follow the logical tree across the React
  layer.
- Otherwise it mounts as its own root with the public `render`.

### Props as signals

Each prop key gets its own signal. On every React render the wrapper writes
the new values in one `batch`, inside a layout effect, so a Benos binding
updates once per React commit and only for props whose value changed
(`Object.is`). The Benos component receives a stable getter-backed props
object, like the one the compiler creates, so `props.label` inside JSX is
reactive and destructuring snapshots, as everywhere in Benos. A key that
first appears after mount is added to the props object; a key that
disappears reads `undefined`.

### Children

React children are React nodes and cannot be mounted by Benos. When the
React call site has children, `props.children` in the Benos component is a
Benos descriptor of a private slot component. The slot renders a
`<react-slot>` host and registers a `createPortal(children, host)` in the
wrapper's React tree, so the React children render in the React tree where
they were written: they keep React context and their state, and they update
when the React parent re-renders, without remounting the Benos tree.

### Context

- **React context into the Benos component:** `toReact(..., { bridges })`
  reads each React context with `useContext` and provides the value with
  the Benos context's `Provider`. A Benos provider value is fixed, so when a
  bridged React value changes the wrapper remounts the Benos tree. Bridge
  stable values (a store, a signal) to avoid remounts.
- **Benos context into the Benos component:** automatic when the React tree
  sits inside a Benos tree through `fromReact` (see above); otherwise only
  through bridges.
- **React context into React children passed through Benos:** automatic,
  because those children render as portals of the outer React tree.

## Events

DOM events cross the boundary natively, in both directions, because both
renderers attach listeners to real DOM nodes and both host elements are in
the same document:

- React 17+ listens at its root container; Benos delegates common bubbling
  events at the document (or shadow root) and uses native listeners for the
  rest ([event-ordering.md](../event-ordering.md)).
- **React inside Benos:** a click inside the React component runs React
  handlers at the React root first, then Benos delegated handlers on the
  Benos ancestors at the document. A React `stopPropagation()` stops the
  native event, so Benos ancestors do not see it. This matches the visual
  nesting.
- **Benos inside React:** Benos handlers are delegated at the document,
  which is outside React's root container. A delegated click on a Benos
  element inside React therefore reaches React ancestors' `onClick` first
  and Benos handlers afterwards, and a Benos `stopPropagation()` cannot stop
  React ancestors. Capture handlers (`onClickCapture`) and events Benos does
  not delegate (`focus`, `scroll`, custom `on:` names) use native listeners
  at the element and run before React ancestors. The bridge documents this order rather
  than re-dispatching events; changing it needs the delegation-root hook
  listed below.
- **Callbacks** are plain props in both directions and need no bridging. A
  React callback called from Benos runs inside the Benos handler's batch; a
  Benos callback called from React runs outside any batch, as signal writes
  from outside Benos always do.

## Errors

A React error inside `fromReact` is React's: an error boundary in the React
tree catches it, otherwise React unmounts the root and reports it. Errors
thrown while mounting a `toReact` Benos tree are routed to the outer Benos
owner when one exists (Benos → React → Benos), so a Benos `<ErrorBoundary>`
around the outer island sees them; a top-level `toReact` mount rethrows to
React's layout effect, where a React error boundary catches it.

## SSR: client only

The bridge is **client only** in 0.8.x:

- On the Benos server, `fromReact` renders its empty host element
  (`<benos-react style="display:contents"></benos-react>`). The ref and
  effects do not run on the server, so React is never called. On the
  client, hydration claims the host element and React renders into it.
- In React SSR, `toReact` renders its empty host element; layout effects do
  not run on the server, so Benos mounts on the client after hydration.
- Rendering one framework's server output inside the other's stream needs a
  shared marker protocol and a hydration hand-off. That is listed as a
  follow-up; nothing in the server output format changes here.

## Custom elements: `defineElement`

```ts
function defineElement<P extends object>(
  name: string,
  component: Component<P>,
  options?: {
    props?: { [K in keyof P]?: PropDefinition<P[K]> }
    shadow?: boolean | ShadowRootInit // default { mode: 'open' }
    styles?: string | readonly string[]
  },
): CustomElementConstructor

interface PropDefinition<T> {
  type?: 'string' | 'number' | 'boolean' | 'json' | 'any' // default 'string'
  attribute?: string | false // default kebab-case of the prop name
  reflect?: boolean // write property changes back to the attribute
  default?: T
}
```

- **Props as signals.** Each declared prop is one signal. The element class
  defines a property accessor per prop; the Benos component receives a
  getter-backed props object reading those signals, so bindings update in
  place when a property or attribute changes. The component never re-runs.
- **Attributes.** `observedAttributes` lists the attribute of every prop
  with `attribute !== false`. `attributeChangedCallback` parses by type:
  `string` as is, `number` with `Number()` (`null` when absent), `boolean`
  by presence, `json` with `JSON.parse`. `any` props are property-only.
- **Reflection.** With `reflect: true`, a property write serializes back to
  the attribute (`boolean` toggles presence, `json` stringifies, `null`
  removes). A guard prevents the attribute callback from writing the
  property back again.
- **Early properties.** A property set on an element before its definition
  is registered shadows the accessor. At construction the class deletes
  such own properties and re-applies them through the accessor (the
  standard "upgrade" pattern), so no value is lost.
- **Mount.** `connectedCallback` mounts once with `render` into the shadow
  root (default) or the element itself when `shadow: false`. With a shadow
  root, `props.children` is a `<slot>` element, so light-DOM children
  project; named slots are written as `<slot name="...">` in the component.
  `styles` become `<style>` elements in the shadow root before the
  component's output.
- **Cleanup on disconnect.** `disconnectedCallback` schedules disposal in a
  microtask; `connectedCallback` before that microtask cancels it. Moving an
  element in the DOM (disconnect then connect in one task) keeps its state;
  removing it disposes the Benos tree, running every `onCleanup`. A later
  re-insertion mounts again from the current prop values.
- **Events.** `getElementHost()` returns the host element from a Benos
  context, so a component can `dispatchEvent(new CustomEvent(...))`. In a
  shadow root, Benos delegates events at the shadow root, so handlers inside
  the component work unchanged.
- **SSR.** Not in this phase; declarative shadow DOM output is a follow-up.

## Codemods

`@benosjs/codemod` is a Node CLI over a Babel 8 parse, traverse and print of
TSX/JSX. Each run reports, per component, whether it converted cleanly or
needs a manual edit, and leaves a `// TODO(benos-codemod): ...` comment at
each spot it could not convert. "Converted without manual edits" means a
component with no TODO, no remaining React/Solid import or hook, and output
that parses. The transforms are deliberately conservative: an unsupported
construct is left as is and flagged, never guessed.

React mode maps `useState` → `signal`, reads of the state variable →
calls, setter calls → `.set` or `.update`; `useMemo`/`useCallback` →
`computed`/plain function; `useEffect`/`useLayoutEffect` → `effect` (or
`onMount` for an empty dependency list) with the returned cleanup moved to
`onCleanup`; `useRef` for DOM refs → a `let` plus `ref` callback;
`useContext` → `getContext`; `className` → `class`, `htmlFor` → `for`;
`{list.map(...)}` → `<For each={...}>`; `{cond && <X/>}` and
`{cond ? <A/> : <B/>}` → `<Show>`; `React.Fragment` → `<>`; imports
rewritten to `@benosjs/core` and `@benosjs/dom`; destructured props flagged
because destructuring snapshots in Benos.

Solid mode maps `createSignal` → `signal` (the getter keeps working; the
setter becomes `.set`/`.update`), `createMemo` → `computed`,
`createEffect`/`createRenderEffect` → `effect`, `onMount`/`onCleanup`/
`createContext`/`useContext` → Benos equivalents, `<Show>`/`<For>`/
`<Switch>`/`<Match>`/`<Dynamic>`/`<Portal>`/`<ErrorBoundary>` imports moved
to `@benosjs/dom` (`For`'s index-less `(item) =>` children become accessor
calls), and anything with no Benos equivalent (`createStore`,
`createResource`, `<Index>`, `<Suspense>`) flagged with the closest Benos
API named in the TODO.

## Follow-ups: framework hooks

None of these is needed for 16b–16d; each would improve the bridge and
would change a package this phase does not touch.

1. **Delegation root for `render`.** An option to install Benos event
   delegation at the render host instead of the document. With it, Benos
   handlers inside React would run before React ancestors and a Benos
   `stopPropagation()` would stop them.
2. **Public "mount under owner".** A public `render(app, host, { owner })`
   or `getOwner()`/`runWithOwner` pair, so the bridge and custom elements
   would not need the private stage hook.
3. **Server marker hand-off.** Let `@benosjs/server` embed a React
   `renderToString` result (and React SSR embed Benos output) with a
   hydration hand-off, replacing the client-only rule.
4. **Declarative shadow DOM** output from `@benosjs/server` for
   `defineElement` components.

## Tests

- `@benosjs/react` (Vitest, happy-dom): mount and unmount in both
  directions; props updates without re-running the Benos component; a
  React re-render that changes one prop updates one Benos binding; children
  in both directions; Benos context through a React layer; React context
  through a Benos layer (portal mode); `bridgeContext` both ways, including
  the remount on a changed React value; event order in both directions;
  `useSignal`; server output of `fromReact`; Strict Mode double mount.
- `@benosjs/elements` (Playwright, Chromium, Firefox, WebKit): attribute and
  property reflection by type, early-property upgrade, slots, styles,
  events through `getElementHost`, move without disposal, disposal on
  removal, and a re-insert.
- `@benosjs/codemod` (Vitest): one fixture per mapping in each mode, a
  report test, and the CLI's `--dry-run` and write paths.

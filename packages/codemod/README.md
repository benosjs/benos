# @benosjs/codemod

![Benos logo](https://raw.githubusercontent.com/benosjs/benos/main/assets/brand/benos-mark-navy.png)

Codemods that move React and Solid components to Benos, and a report of
which components converted without manual edits.

```sh
npx @benosjs/codemod react src --dry-run
npx @benosjs/codemod react src
npx @benosjs/codemod solid src --json codemod-report.json
```

The files are rewritten in place (commit first). Every spot the codemod
could not convert gets a `// TODO(benos-codemod): ...` comment that says
what to do. Run your formatter afterwards: the output is printed by Babel.

| Option                   | Meaning                                                              |
| ------------------------ | -------------------------------------------------------------------- |
| `--dry-run`              | Report only                                                          |
| `--json <file>`          | Write the per-file, per-component report                             |
| `--solid-version <1\|2>` | Solid major version; by default read from the nearest `package.json` |
| `--quiet`                | Print the summary only                                               |

A component counts as converted without manual edits when it has no TODO,
uses no remaining framework API, and the file parses. The codemod does not
type-check the output.

## React

| React                                                   | Benos                                                                                   |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `const [x, setX] = useState(v)`                         | `const x = signal(v)`; reads `x()`, `setX(v)` → `x.set(v)`, `setX(fn)` → `x.update(fn)` |
| `useMemo(fn, deps)` / `useCallback(fn, deps)`           | `computed(fn)` / `fn`                                                                   |
| `useEffect(fn, deps)`, returned cleanup                 | `effect(fn)` with `onCleanup(...)`; `[]` deps → `onMount`                               |
| `useRef(v)`, `ref={r}`                                  | `{ current: v }`, `ref={(element) => { r.current = element }}`                          |
| `useContext`, `createContext`, `useId`                  | `getContext`, `createContext`, `createUniqueId`                                         |
| `({ a, b = 1, ...rest })` props                         | `props.a`, `props.b ?? 1`, `splitProps(props, [...])`                                   |
| `const total = items.length` (derived from state/props) | `const total = () => items().length`, read as `total()`                                 |
| `{list.map((item) => <li key={item.id}/>)}`             | `<For each={list} by={(item) => item.id}>{(item) => ...}</For>` with `item()`           |
| `{cond && <X/>}`, `{c ? <A/> : <B/>}`, early `return`   | `<Show>` with `when` and `fallback`                                                     |
| `className`, `htmlFor`, `onChange` on text inputs       | `class`, `for`, `onInput`                                                               |
| `style={{ fontSize: 12 }}`                              | `style={{ "font-size": "12px" }}`                                                       |
| `memo`, `forwardRef`, `defaultProps`, `Fragment`        | removed; `ref` becomes `props.ref`; defaults move into props                            |
| `createRoot(el).render(<App/>)`, `createPortal`         | `render(() => <App/>, el)`, `<Portal mount={...}>`                                      |
| Components from `react-*` UI libraries                  | wrapped with `fromReact` from `@benosjs/react`                                          |
| React types (`ReactNode`, `FC`, `MouseEvent`, …)        | `Child`, `Component`, DOM event types                                                   |

Flagged: class components, `useReducer` and other hooks without an
equivalent, custom hooks (their results may now be signals), router,
store and query libraries, `dangerouslySetInnerHTML`, and body statements
that would run only once in Benos.

## Solid

| Solid                                                                                        | Benos                                                           |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `const [x, setX] = createSignal(v)`                                                          | `const x = signal(v)`; `setX` → `x.set` / `x.update`            |
| `createMemo`, `createEffect`, `createRenderEffect`                                           | `computed`, `effect`                                            |
| Solid 2 `createEffect(source, apply)`                                                        | `effect(() => { const v = source(); untrack(() => apply(v)) })` |
| `onMount` / `onSettled`, `onCleanup`, `useContext`                                           | `onMount`, `onCleanup`, `getContext`                            |
| `Show`, `For`, `Switch`, `Match`, `Dynamic`, `Portal`, `ErrorBoundary` / `Errored`, `render` | `@benosjs/dom`                                                  |
| Solid 1 `<For>` item values                                                                  | accessors: `item()`                                             |
| Solid 2 `<For keyed={fn}>`                                                                   | `<For by={fn}>`                                                 |
| `classList`, class arrays, `onClick={[fn, data]}`, `textContent`                             | class strings, `(event) => fn(data, event)`, children           |
| `ref={el}` on a `let`                                                                        | `ref={(element) => { el = element }}`                           |

Flagged: stores, resources, `lazy`, `<Index>`, `<Suspense>`/`<Loading>`
semantics, directives, `innerHTML`, and router and meta packages.

## License

MIT

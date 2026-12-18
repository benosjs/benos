# IO-16d — Codemods (`@benosjs/codemod`)

**Status:** Complete; the conversion-rate target is **missed** (see below).
Approval: the user authorized autonomous work on the road-to-1.0 plan on
2026-12-11 ("keep going until you finish our plan for benos merge whenever
needed and after finishing do a final release").

## Delivered

- `packages/codemod` (`@benosjs/codemod` 0.8.1): a Node CLI
  (`benos-codemod react|solid <paths> [--dry-run] [--json file]
[--solid-version 1|2] [--quiet]`) and the `transformReact` /
  `transformSolid` functions, over Babel 8 (`@babel/parser`, `traverse`,
  `generator`, `types` as dependencies, the versions the compiler already
  uses).
- Every unconverted spot gets a `// TODO(benos-codemod): ...` comment with
  the Benos replacement to use, and the report lists, per component,
  whether it converted without manual edits: no TODO, no remaining
  framework API, output parses. The output is not type-checked.
- The mappings are listed in the package README. Beyond the requested set
  (`useState`, `useMemo`, `useEffect`/`onCleanup`, `className`, destructuring,
  `map` → `For`, `&&` → `Show`; `createSignal`, `createMemo`,
  `createEffect`, control flow, imports) they cover: values derived from
  state or props become functions (React re-runs the body, Benos does not);
  early returns and final `if/else` returns become `<Show>`; statements that
  would run only once are flagged; `forwardRef`, `memo`, `defaultProps`,
  style objects, React types, the `createRoot` entry, `createPortal`;
  components from `react-*` UI libraries are wrapped with `fromReact` from
  `@benosjs/react`; Solid 2 (`keyed`, split `createEffect`, `onSettled`,
  `Errored`, `omit`, class arrays), `classList`, bound handlers,
  `textContent`, `let` refs, and auto-imported control flow.
- Tests: 16 Vitest tests (React mappings, Solid 1 and 2 mappings, flags,
  the CLI's dry run, write, JSON report, version detection and errors).

## Measurement

Six public apps, cloned with `git clone --depth 1` into a scratch directory
outside the repository on 2026-12-11, run with `--dry-run`. The denominator
is every function or class component in a file the codemod edits.

| Source | App                                                                                                                       | Commit         | Clean / components | Share     |
| ------ | ------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------ | --------- |
| React  | [bradtraversy/react-crash-2021](https://github.com/bradtraversy/react-crash-2021) (`src`)                                 | `a644cdedd86d` | 4 / 8              | 50.0%     |
| React  | [alan2207/bulletproof-react](https://github.com/alan2207/bulletproof-react) (`apps/react-vite/src`)                       | `9506629ed003` | 41 / 107           | 38.3%     |
| React  | [gothinkster/react-redux-realworld-example-app](https://github.com/gothinkster/react-redux-realworld-example-app) (`src`) | `ee72eba40563` | 9 / 31             | 29.0%     |
| React  | **total**                                                                                                                 |                | **54 / 146**       | **37.0%** |
| Solid  | [solidjs/solid-realworld](https://github.com/solidjs/solid-realworld) (`src`, Solid 1.3)                                  | `f6e77ecd652b` | 9 / 15             | 60.0%     |
| Solid  | [solidjs/solid-hackernews](https://github.com/solidjs/solid-hackernews) (`src`, Solid 1.8)                                | `68add8ebaf13` | 1 / 5              | 20.0%     |
| Solid  | [solidjs/solid-site](https://github.com/solidjs/solid-site) (`src`, Solid 2.0 RC)                                         | `2f566f2da560` | 39 / 82            | 47.6%     |
| Solid  | **total**                                                                                                                 |                | **49 / 102**       | **48.0%** |

No file failed to parse. TODOs outside components (stores, hooks, entry
files): 35 in the React apps, 17 in the Solid apps.

What blocked the other components (a component can have several):

| Blocker                                                       | React | Solid |
| ------------------------------------------------------------- | ----- | ----- |
| Custom hooks (results may now be signals; port them)          | 36    | —     |
| Router (`react-router`, `@solidjs/router`)                    | 25    | 11    |
| Third-party component libraries (Radix, Kobalte, icons, meta) | 22    | 27    |
| Body logic that would run once (`let` + `if`, loops)          | 13    | —     |
| Class components                                              | 12    | —     |
| Stores and data libraries (Redux, React Query, `createStore`) | 6     | 5     |
| Raw HTML (`dangerouslySetInnerHTML`, `innerHTML`)             | 1     | 5     |
| Other (Solid 2 `Loading`, `dynamic`, index-keyed lists, …)    | 4     | 15    |

**Correctness spot checks.** The converted output of every component in
react-crash-2021, the realworld apps' list, tag, pagination and feed
components, 8 bulletproof-react UI files and 4 solid-site files was read
by hand. Two classes of false "clean" were found and fixed before the
numbers above (a `className` prop renamed on components, and body
statements that would run once), and the run-once check now flags them.
The converted apps were not built or run.

## Outcome against the target

The target, "convert most components without manual edits", is missed:
37% for React and 48% for Solid. The codemod's own mappings rarely block
a component; the blockers are code the codemod cannot know the Benos
equivalent of. What it would take:

1. **Router mapping** to `@benosjs/router` (`Link`, `useNavigate`,
   `useParams`, `<Routes>`; `@solidjs/router`'s `A`, `useLocation`).
   Estimated gain: up to 25 React and 11 Solid components.
2. **Whole-project mode** that converts custom hooks with their call sites,
   so a hook returning state returns a signal its callers call. Up to 36
   React components.
3. **Library bridges**: a `fromReact` namespace helper and documented
   Benos counterparts for Radix/Kobalte primitives (`@benosjs/primitives`).
4. **Class components** → function components (state, lifecycle).

## Decisions for review

1. **Counting rule.** Strict: any TODO in a component counts it as needing
   a manual edit, including third-party libraries the codemod cannot port.
2. **Bridging by default.** Components from `react-*` UI libraries become
   `fromReact` islands, so they keep working; context-bound libraries
   (routers, stores, query, forms) are flagged instead, because separate
   islands would not share their React context.
3. **Formatting.** The output is printed by Babel; the README tells users to
   run their formatter. Preserving the original formatting would need a
   recast-style printer (a new dependency).

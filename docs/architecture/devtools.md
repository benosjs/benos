# Devtools design

**Status:** Phase 8a design, approved on 2026-11-14 with its recommended decisions ([DT-8a](../checkpoints/dt-8a.md)). The development hook, the compiler's development output, and the in-page agent are built in DT-8b ([DT-8b](../checkpoints/dt-8b.md)); the extension, the Inspector panel, and the Elements sidebar in DT-8c ([DT-8c](../checkpoints/dt-8c.md)); the recorder (6.2) in DT-8d ([DT-8d](../checkpoints/dt-8d.md)); the module panels (6.4) in DT-8e ([DT-8e](../checkpoints/dt-8e.md)). Phase 15 step 15b adds the profiler, time travel, leak detection, and the Start panel, and makes recording cheaper (section 6.5; [DX-15b design](../checkpoints/dx-15b-design.md)). The brief is [devtools-plan.md](../devtools-plan.md). Every type sketch below is internal and unversioned unless a section says otherwise.

## Problem and goals

React DevTools inspects components that re-render. A Benos component runs once; afterwards, individual signals update individual DOM nodes through render effects, and computeds recompute only when a source they read changed version. The interesting questions are therefore about the graph, not the component tree: _what does this element read, what is its value now, and which write made it change?_

Goals:

1. Show the owner tree, the reactive graph, and live values of a running development build, starting at any moment, without a reload.
2. Tie every DOM node back to its binding, its component, and its source line, and every DOM update back to the write that caused it.
3. Cost nothing in production builds, and at most a flag check per graph operation in development builds when no devtools are present.
4. Never change what the app does by looking at it.
5. Run in Chrome and Firefox as a Manifest V3 extension that sends nothing off the machine.

## Non-goals

- Inspecting production builds. A production page is detected and reported as such; nothing in it is instrumented.
- Inspecting the server. Server rendering runs in Node; the devtools show what the client received and hydrated.
- State-preserving hot replacement, or replaying a recording's events against the app. (Time travel through recorded writes was added in 15b, section 6.5.)
- A public, supported API for third-party tools. The page-global hook is documented as internal in this track (decision 4 in [DT-8a](../checkpoints/dt-8a.md)).
- Safari. Its Web Extension support differs enough to be a separate track.

## What the devtools observe

The kernel already keeps most of what the devtools need, as linked data structures ([reactivity.md](./reactivity.md), [ownership.md](./ownership.md), [scheduling.md](./scheduling.md)):

| Kernel object | What it holds today                                                                                            | What is missing for the devtools                                                     |
| ------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| State node    | `id`, `value`, `version`, optional `name`, sink edges                                                          | Which owner was current when it was created                                          |
| Computed node | `id`, cached value or error, `version`, `status`, `live`, source and sink edges, its owner                     | A name and a source location                                                         |
| Effect node   | `id`, `tier` (`render` or `user`), source edges, owner, run owner, queue links                                 | For a render effect: the DOM node and attribute it writes                            |
| Dependency    | `source`, `consumer`, `seenVersion`; linked into both lists                                                    | Nothing: `seenVersion !== source.version` is the cause of a run                      |
| Owner         | `kind`, parent, first and last child, siblings, `computations`, `contexts`, `mountJobs`, `errorHandler`, `key` | An id, a root registry, and for a component owner its function, props, and DOM range |

Three facts shape the design:

- **There is no root registry.** Owners link to their parent and children, but nothing links to the roots, so a panel opened late cannot find the tree unless roots are reported as they are created.
- **A binding is a closure.** `createRenderEffect(() => applyOneProp(element, key, ...))` captures its element; nothing outside the closure knows which effect writes which node.
- **Reads are the hottest operation.** The kernel benchmark reads one signal a million times in about 3.4 ms, about 3.4 ns per read. Anything per read is measurable.

`signal()` and `computed()` already record their read functions in two `WeakMap`s (`inspectedSignals`, `inspectedComputeds`) in both builds, so a value that is a Benos accessor can be resolved to its node without new production code.

## Architecture

```text
 inspected page (MAIN world)                         │ extension
                                                     │
  @benosjs/core (development build)  ─┐               │
  @benosjs/dom  (development build)  ─┤ reports       │
  async, query, router, forms (dev)  ─┤ facts and     │
  compiler development output        ─┘ events        │
                │                                     │
                ▼                                     │
  __BENOS_DEVTOOLS_HOOK__   (installed by the extension at document_start)
     records roots, components, bindings from page load
                │ pull adapters + sink                │
                ▼                                     │
  agent (@benosjs/devtools, injected when a panel connects)
     ids, value previews, picker and overlays, recorder
                │ window.postMessage                  │
                ▼                                     │
  bridge content script (ISOLATED world) ── runtime port ──► background ◄── port ── devtools page
                                                     │                            panel, Elements sidebar
```

Responsibilities are split so that each layer can change at its own pace:

- **The Benos runtime reports.** Development builds of core, DOM, and the modules call the hook at a fixed set of sites. They keep no devtools state of their own.
- **The hook records.** It decides what to keep from page load so a late panel sees a complete tree. It ships with the extension.
- **The agent models and answers.** It assigns ids, pulls structure through the runtime's adapters, previews values, draws overlays, and records sessions. It ships with the extension and is injected only when a panel connects.
- **The extension displays.** The panel never touches page objects; it speaks a versioned JSON protocol.

## 1. The development hook

### 1.1 Where it lives

The hook is a page-global object, `globalThis.__BENOS_DEVTOOLS_HOOK__`, defined by the extension's MAIN-world content script at `document_start`, before any page script runs. Tests and other harnesses define the same object by calling `installHook()` from `@benosjs/devtools` before importing Benos.

Each development build reads it once, at module evaluation, and registers:

```ts
// @benosjs/core, development build only
const devtools = development
  ? globalThis.__BENOS_DEVTOOLS_HOOK__?.core(coreAdapter)
  : undefined
```

`core()` returns a per-runtime reporter, so two copies of core on one page (a duplicated dependency) appear as two runtimes instead of one confused graph. A page whose hook appears after Benos has loaded (the extension enabled on an open tab) needs a reload, as with React DevTools.

Two existing mechanisms were ruled out as the carrier:

- **`globalThis.__benosCoreInternal`** is the registry core uses to share one instance across subpaths. It is built into production bundles, so adding anything to it changes production bytes.
- **The DOM's `development` constant** is computed at run time from `globalThis.process?.env?.NODE_ENV` and survives into the production bundle. Every devtools site in the DOM uses the build-time `process.env.NODE_ENV !== 'production'` form (`childrenDiagnostics` already does), which the production build folds to `false` and removes.

### 1.2 Four levels of attachment

| Level         | When                                                    | What the runtime does                                                                                                                                                | Cost                                                                                                                    |
| ------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Detached**  | No hook on the page (no extension, Node, tests, server) | Nothing. Each instrumented site tests one module-level variable and moves on.                                                                                        | One load and branch per instrumented operation                                                                          |
| **Installed** | Hook present, no panel connected                        | Reports structural facts the hook records: roots, component owners, control flow, signals and their creating owner; bindings only once a panel has connected (DT-8b) | One call per root, component, signal, and effect created, and a flag check per binding; nothing per read, write, or run |
| **Connected** | A panel is open; the agent set the reporter's `sink`    | Also reports activity: writes, runs, flushes, disposals, mounts, errors, event dispatches                                                                            | One call per write, run, and flush                                                                                      |
| **Recording** | The recorder is running                                 | The same calls; the agent also timestamps runs and, if asked, captures a stack per write                                                                             | Timing and stack capture, shown as recording overhead                                                                   |

The plan's rule is met at the detached level. The installed level is what lets a panel open at any moment and still see the whole tree; its cost is measured in DT-8b against the budget in decision 2 of [DT-8a](../checkpoints/dt-8a.md). If it exceeds the budget, the fallback is **record on open**: the hook records nothing until a panel first connects, and a panel opened on a page already running offers "Reload and inspect".

**What DT-8b found.** Recording a binding from page load costs 10–20% of row creation whatever the layout (per-element `WeakMap` lists, symbol properties on elements, flat per-owner arrays were all tried): it is one record per binding, about a dozen per benchmark row. Everything else the installed level records costs a few percent. So the fallback is applied to bindings only, as the default: roots, components, control flow, and signals are recorded from page load, and bindings from the first panel connection on (they stay on after the panel closes). A panel opened late sees the whole tree, every value, and every signal; elements created before it connected have no binding records, and the panel offers to reload with bindings recorded from load (`installHook({ bindings: 'load' })`, the measured `installed-load` variant). The decision is the user's at [DT-8b](../checkpoints/dt-8b.md).

### 1.3 Pull the structure, report the activity

The agent does not mirror the graph from a stream of events. It reads the live kernel objects through a small development-only **adapter** each runtime registers, and uses events only for what cannot be read afterwards: activity and its order.

```ts
interface CoreAdapter {
  readonly benos: string // package version, for example '0.8.0'
  readonly protocol: 1 // adapter contract version
  nodeOf(read: Function): KernelNode | undefined // via inspectedSignals / inspectedComputeds
  describe(node: KernelNode): NodeInfo // id, kind, tier, name, version, status, live, owner
  value(node: KernelNode): CachedValue // the cached value or error; never evaluates
  sources(node: KernelNode): KernelNode[]
  sinks(node: KernelNode): KernelNode[]
  changedSources(node: KernelNode): KernelNode[] // seenVersion !== version, read at run start
  owner(owner: KernelOwner): OwnerInfo // kind, parent, disposed, key, ordinal
  children(owner: KernelOwner): KernelOwner[]
  computations(owner: KernelOwner): KernelNode[]
  contexts(owner: KernelOwner): Array<[symbol, unknown]>
  currentOwner(): KernelOwner | null // the owner an event binding is installed under
  write(node: KernelNode, value: unknown): void // the explicit edit: batch(() => set)
  evaluate(node: KernelNode): unknown // the explicit Evaluate of a stale computed
}
```

The plan lists the hook's events as node created, read, written, ran, disposed, the owner tree, and DOM node to binding. Each is covered, one of them differently than the plan's wording suggests:

| Plan's event        | How it is observed                                                                                                                                                                                     | Level     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- |
| Node created        | Signals are reported with the owner current at creation. Computeds and effects are pulled from their owner's `computations`; render effects are also reported, to pair them with their binding.        | Installed |
| Read                | **Not an event.** The dependency edges already record what each computation read; the agent pulls them. At each run, `changedSources` gives the reads whose values changed, which is what "why" needs. | —         |
| Written             | `sink.write(node)`, after the value and versions change and before invalidation                                                                                                                        | Connected |
| Ran                 | `sink.run(node)` and `sink.ran(node)` around every effect run and every computed evaluation                                                                                                            | Connected |
| Disposed            | `sink.dispose(owner)` when an owner finishes disposal; its nodes stop appearing in pulls                                                                                                               | Connected |
| Owner tree          | Roots are reported; the tree is pulled through child links                                                                                                                                             | Installed |
| DOM node to binding | The DOM reports each binding's target, kind, name, and source location just before it creates the render effect; the hook pairs the two                                                                | Installed |

Reporting every read was rejected: it puts a call on the 3.4 ns path while connected, and a check on it even when detached, to rebuild information the edges already hold. Decision 3 in [DT-8a](../checkpoints/dt-8a.md) confirms the change.

### 1.4 Instrumented sites

Every site is one standalone statement of the form `if (development && devtools) devtools.x(...)` (or `devtools?.sink`), added next to existing code without restructuring it. The production build folds `development` to `false`, removes the statement, and removes the `devtools` binding, which nothing else uses.

| Package     | Site                                                                                                           | Report                                                                                                                                                            | Level         |
| ----------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| core        | module evaluation                                                                                              | `hook.core(adapter)` returns the reporter                                                                                                                         | Installed     |
| core        | `createRoot`; a synthetic owner                                                                                | `root(owner, kind)`, kind `root` or `synthetic`; reported where roots are made, not in `createOwner`, which every row calls                                       | Installed     |
| core        | `signal`                                                                                                       | `state(node, currentOwner)`; renderer-internal state from `internalState` is not reported (it is reachable through edges and read-only)                           | Installed     |
| core        | `createEffect`                                                                                                 | `effect(node)`; the hook pairs a render effect with the pending binding                                                                                           | Installed     |
| core        | `writeState`                                                                                                   | `sink.write(node)`                                                                                                                                                | Connected     |
| core        | `ensureFresh`, around `evaluate`                                                                               | `sink.run(node)`, `sink.ran(node)`                                                                                                                                | Connected     |
| core        | `runEffect`, around `node.run`                                                                                 | `sink.run(node)`, `sink.ran(node)`                                                                                                                                | Connected     |
| core        | `runMount`                                                                                                     | `sink.mount(owner)`                                                                                                                                               | Connected     |
| core        | `flush`, at start and in `finally`                                                                             | `sink.flush(true)`, `sink.flush(false)`                                                                                                                           | Connected     |
| core        | `collectDisposal`, before unlinking                                                                            | `sink.dispose(owner)`                                                                                                                                             | Connected     |
| core        | `routeError`                                                                                                   | `sink.error(error, owner)`                                                                                                                                        | Connected     |
| dom         | module evaluation                                                                                              | `hook.dom(adapter)` returns the DOM reporter                                                                                                                      | Installed     |
| dom         | `render`                                                                                                       | `host(owner, host)` for the render's top owner; the hook finds its root through the parent links                                                                  | Installed     |
| dom         | `mountComponent`                                                                                               | `component(owner, descriptor, range, control)`, after the component mounts                                                                                        | Installed     |
| dom         | `mountControl` and internal controls                                                                           | The control kind (`show`, `for`, `portal`, …, or `internal` for Suspense and RouterOutlet) in the `component()` report                                            | Installed     |
| dom         | every `createRenderEffect` that binds a node (props, template `attr`/`text`/`child`, direct-template bindings) | `binding(target, kind, name, source, slot)` just before it; `source` is a `loc` string, a template plan, or element props, resolved to a location only when asked | Installed     |
| dom         | each event slot (props, template, direct)                                                                      | `binding(element, 'event', name, source, slot, handler)`; the hook records the current owner                                                                      | Installed     |
| dom         | `invokeHandler`                                                                                                | `sink.dispatch(event, element)`, to name a flush's trigger                                                                                                        | Connected     |
| dom/hydrate | hydration start, each claimed boundary, each streamed patch and snapshot                                       | `hydration(record)` with a timestamp                                                                                                                              | Installed, 8e |
| async       | `resource`, `Suspense`, `startTransition`                                                                      | `module('async', instance)`                                                                                                                                       | Installed, 8e |
| query       | `createQueryCache`, `query`, `mutation`                                                                        | `module('query', instance)`                                                                                                                                       | Installed, 8e |
| router      | `createRouter`                                                                                                 | `module('router', instance)`                                                                                                                                      | Installed, 8e |
| forms       | `formModel`                                                                                                    | `module('forms', instance)`                                                                                                                                       | Installed, 8e |

The signal read path (`track`), edge linking, and the scheduler's queues carry no instrumentation.

The module packages report their objects; their adapters, registered at module evaluation, read them for the module panels ([section 6.4](#64-module-panels-8e)). Those reports, and the hydration records, are built with their panels in 8e; DT-8b built the core and DOM sites. The server package and the compiler's production output are untouched.

### 1.5 Inspection never changes the graph

The agent reads through the adapter, never through a node's public read function, so:

- no dependency edge is created, because nothing runs inside a tracking consumer;
- no computed is evaluated: `value()` returns the cached value, and a computed that may be stale (an unobserved computed whose `lastCheckedWriteVersion` is behind, or a live one in `check` status) is shown as **stale** with an explicit **Evaluate** action;
- no getter is invoked: props are getter-backed, and reading one runs user code. A getter shows as `(getter)` with an explicit **Invoke** action, as Chrome DevTools does for accessors;
- no version changes, no queue changes, and no owner is created.

The DT-8b tests check each of these against the kernel's own inspection (`inspectInternalSignal`, `inspectInternalComputed`, `inspectInternalQueues`, `inspectInternalOwnerCreations`) before and after a full pull.

The two writing actions, editing a signal and evaluating a stale computed, run only from an explicit click in the panel, through the adapter, inside `batch`. Editing is limited to signals created by `signal()`; renderer-internal state from `internalState()` and computeds are read-only.

### 1.6 Production cost: zero bytes

The mechanism in 1.4 removes every instrumented statement from production builds. Whether the minifier really produces identical output is not assumed; it was tested with a throwaway spike during this step:

- **Spike.** Thirteen development-only statements in core (registration with a full adapter object, a report for every owner created, signals, computeds, effects, writes, both run sites with start and end, flush start and end, disposal) and three in the DOM (component, element-prop binding, direct-template binding), each in the form above, then `pnpm build`.
- **Result.** All **26** `packages/*/dist/js/*.production.js` files were **byte-identical** to the base build by SHA-256. `pnpm size` printed the same numbers (core 4,583, core + DOM 11,854). The development bundles grew by 1,266 bytes (core) and 311 bytes (DOM), unminified. The spike was reverted; nothing from it is committed.

DT-8b turns this into checks that run on every change:

1. `scripts/check-production-unchanged.mjs` builds the base commit and the branch and compares the hashes of every production file. Any difference fails, with the file named.
2. A test that every production bundle is free of `__BENOS_DEVTOOLS_HOOK__` and the adapter's names, next to the existing check in `benchmarks/compare-kernel.mjs` that production code contains no `process.env.NODE_ENV` and no development warning text.
3. The size checks, unchanged.
4. The compiler's production fixtures, unchanged.

### 1.7 Development cost

The plan's rule is at most a flag check per graph operation when no devtools are present. The spike measured it with the kernel benchmark's workloads run against development builds, plus one creation workload, in separate Node processes interleaved in the same rounds: the base development build, then the spike with no hook (detached), with a hook whose calls do nothing (installed), and with a sink whose calls do nothing (connected). Node 26.10.0, macOS arm64, load average 3.0–3.8 during the run, 15 rounds, one sample per process per round, median [min–max] in milliseconds:

| Workload                                          | Base development    | Detached                   | Installed (empty calls)    | Connected (empty sink)     |
| ------------------------------------------------- | ------------------- | -------------------------- | -------------------------- | -------------------------- |
| Signal read (1,000,000)                           | 3.42 [3.40–3.47]    | 3.43 [3.40–3.51] 1.002×    | 3.42 [3.40–3.54] 0.999×    | 3.43 [3.40–4.25] 1.001×    |
| Computed chain write + read (100,000)             | 13.70 [13.59–14.59] | 12.96 [12.83–14.18] 0.946× | 13.62 [13.53–14.49] 0.994× | 13.70 [13.64–14.36] 1.000× |
| 1,000-effect fanout write (100)                   | 6.10 [5.93–7.73]    | 6.20 [6.00–6.32] 1.016×    | 6.32 [6.16–6.44] 1.036×    | 6.39 [6.31–6.61] 1.048×    |
| Dynamic dependency switch (100,000)               | 19.42 [19.18–20.19] | 19.56 [19.33–20.46] 1.007× | 20.03 [19.80–21.11] 1.032× | 20.15 [19.88–20.89] 1.038× |
| Create and dispose 1,000 signal/effect pairs (50) | 12.99 [11.54–18.59] | 13.43 [11.98–18.44] 1.034× | 12.77 [11.13–17.44] 0.983× | 13.01 [11.51–19.64] 1.001× |

What this shows, and what it does not:

- **Detached is within the spreads on every workload**, as the rule requires. The read path has no check at all, and the 0.946× on the computed chain is in the other direction, which is code placement, not a gain.
- **Calls cost about 3–5% on write-heavy workloads** even when they do nothing (fanout and switch, installed and connected). Real recording does more than nothing, so the spike gives a floor for the installed and connected levels, not their cost.
- **The creation workload is noisy** (spreads of 7 ms around a 13 ms median), so it cannot resolve a few percent either way. DT-8b measures creation with rows instead.

DT-8b measures, in the same interleaved rounds, base development against the real hook at all four levels on: the kernel benchmark (with a development-build mode added to `benchmarks/kernel.mjs`), and development builds of create 1,000 and 10,000 rows, replace, update every 10th, and the sortable table mount. The proposed budgets are in decision 2 of [DT-8a](../checkpoints/dt-8a.md): detached within the spreads (median ratio at most 1.02); installed at most 1.10× base development on row creation; connected and recording reported with no budget, but the panel must stay responsive with 10,000 rows.

Development bundle growth is reported at each step and has no cap. The estimate for the finished hook is +2 to +3 KB unminified for core and +1 to +2 KB for DOM, from the spike's +1.3 KB and +0.3 KB.

## 2. Source locations

The compiler knows every JSX position, so locations come from its development output and cost nothing at run time beyond a string per site. Production output does not change, and the compiler's production fixtures prove it.

| Location                                  | How it is recorded                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A binding (attribute, text, child, event) | Development definitions already use named fields; each binding gains `loc: 'src/Row.tsx:12:7'`. Template plans gain `loc` per slot. The DOM passes it with `binding()`.                                                                                                                                                                                                                                                                                                                                                                                                       |
| A component usage (`<Row />`)             | Development output wraps the descriptor: `__benos_loc(component(Row, props), 'src/List.tsx:8:5')`, where `__benos_loc` is a module-local helper the compiler emits that calls `__BENOS_DEVTOOLS_HOOK__?.loc(value, loc)` and returns `value`. No new runtime export.                                                                                                                                                                                                                                                                                                          |
| A component definition                    | The function itself. Chrome's `inspectedWindow.eval('inspect(fn)')` opens it in the Sources panel with source maps applied; Firefox support is verified in DT-8c.                                                                                                                                                                                                                                                                                                                                                                                                             |
| A signal or computed declaration          | Proposed (decision 5): for `const count = signal(0)` and the other Benos factories (`computed`, `query`, `mutation`, `resource`, `formModel`, `createRouter`), recognized by their import from a Benos package, development output adds `__BENOS_DEVTOOLS_HOOK__?.label(count, 'count', 'src/Counter.tsx:3:9')` after the declaration. The panel shows `count` instead of `signal#14`. A `name` given in `SignalOptions` takes precedence. Only files the Benos compiler transforms (`.tsx`, `.jsx`) get labels; state declared in a `.ts` module keeps its `name` or its id. |
| A write                                   | A stack captured by the agent inside `sink.write` while recording with stacks on. The first frame outside Benos is resolved through the module's source map when the user opens it, not when it is captured.                                                                                                                                                                                                                                                                                                                                                                  |

Built in DT-8b: every template-plan instruction with a slot (an element's opening tag, an anchor's expression) and every direct-template binding carries `loc`. Slots the runtime makes itself for expression children of components and fragments (`dynamicChild`) have none; giving them one would change that function's signature, so they show their element instead.

A `loc` uses the `filename` the compiler already receives, which under Vite is an absolute path, as React's development JSX transform already embeds in `__source`. Making it relative in the bundle would need a new compiler option, a public API change, so the panel shortens paths instead, relative to the longest prefix all the locations it has seen share.

Write sites are the one place source maps are needed at run time. Vite serves development modules with inline source maps; the agent reads the map of the one module a frame points to, from the page's own origin, when the user expands that frame. The open question in [DT-8a](../checkpoints/dt-8a.md) is whether Chrome's `devtools.inspectedWindow.getResources()` should be preferred where available, since it reads what the page already loaded without a request.

## 3. The in-page agent

The agent is the code that turns the runtime's adapters and the hook's records into answers. It is `@benosjs/devtools`, bundled into the extension and injected into the page's MAIN world on the first panel connection (`scripting.executeScript` with `world: 'MAIN'`), so pages nobody inspects carry only the hook.

**Ids.** Kernel nodes already have numeric ids; owners do not. The agent gives every object it hands out an id of the form `<runtime>:<n>`, keeps `id → WeakRef` and `object → id` (`WeakMap`) tables, and answers a request for a collected object with `gone`. It never holds a strong reference to an app object beyond a pending request.

**Model.** The agent caches only what the panel shows: the expanded part of the owner tree and the values of visible nodes. A flush end, a disposal, or a root report marks the cache stale; the agent re-pulls the visible part at most once per animation frame and sends the differences.

**Value previews.** Values cross the boundary as previews, never as structured clones of app objects:

| Value                                           | Preview                                                                              |
| ----------------------------------------------- | ------------------------------------------------------------------------------------ |
| `undefined`, `null`, booleans                   | As is                                                                                |
| Numbers                                         | As strings, so `NaN`, `-0`, and `Infinity` survive JSON                              |
| Strings                                         | Truncated at 200 characters, with the full length                                    |
| BigInt, Symbol                                  | Their description                                                                    |
| Functions                                       | Name and a handle; a Benos accessor is shown as a link to its node                   |
| Arrays, plain objects, `Map`, `Set`             | Class name, size, the first 50 entries one level deep, and a handle to expand a path |
| `Date`, `Error`, `Promise`, `RegExp`, DOM nodes | A one-line summary (`<button.remove>`, `Error: message`, `Promise {pending}`)        |
| Accessor properties                             | `(getter)` with an explicit Invoke action                                            |
| Cycles                                          | A reference to the earlier entry                                                     |

The previewer reads own property descriptors and never calls `toString`, `toJSON`, getters, or iterators of user objects. A `Proxy` cannot be detected and may run its traps on `ownKeys`; that is a documented limitation.

**Picker and overlays.** The element picker, the highlight of a selected owner's nodes, and the update flashes are drawn in one fixed-position host element appended to `document.documentElement`, outside `body`, inside a closed shadow root. Hydration claims and `render` hosts are in `body` or below, so the overlay never sits among nodes the app owns or claims. The overlay is removed when the panel disconnects.

**Recorder.** A ring buffer of flushes, writes, and runs, bounded by count (default 100,000 records) and by age, oldest dropped first, with a visible "dropped" count. Durations come from `performance.now()` around each run; the agent subtracts its own time where it can and labels the rest as recording overhead. A recording can be saved to a local JSON file and opened again in the panel.

## 4. Message protocol

```text
agent ──window.postMessage──► bridge ──runtime.Port──► background ◄──runtime.Port── panel
```

Every message is JSON with an envelope:

```ts
type Envelope =
  | {
      benos: 'devtools'
      protocol: 1
      kind: 'request'
      id: number
      method: string
      params?: unknown
    }
  | {
      benos: 'devtools'
      protocol: 1
      kind: 'response'
      id: number
      result?: unknown
      error?: { message: string }
    }
  | {
      benos: 'devtools'
      protocol: 1
      kind: 'event'
      name: string
      data: unknown
    }
```

The bridge accepts a page message only when `event.source === window` and the envelope matches, and forwards nothing else. The background routes by tab and frame. Nothing is evaluated from a string, and the panel renders every page-supplied string as text.

**Handshake.** On connection the panel sends `hello` with the protocol versions it supports; the agent answers with its protocol, the runtimes on the page (Benos version, adapter protocol, frame), and whether each is a development build. A mismatch is shown as a message naming both versions, never as a partial panel.

**Requests (panel → agent).**

| Method                                                                                                                                                                                                                      | Returns or does                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hello`                                                                                                                                                                                                                     | Protocol, runtimes, frames                                                                                                                                                                                            |
| `tree.roots`                                                                                                                                                                                                                | Render roots and detached roots, with child counts                                                                                                                                                                    |
| `tree.children {owner, offset, limit}`                                                                                                                                                                                      | One page of an owner's children (a 10,000-row `<For>` is paged, not sent whole)                                                                                                                                       |
| `owner.details {owner}`                                                                                                                                                                                                     | Component, location, props (previews; getters unevaluated), signals created here, computations by tier, bindings by element, context provided, mount and error state                                                  |
| `node.details {node}`                                                                                                                                                                                                       | Kind, name, label, location, value preview, version, status, live, owner                                                                                                                                              |
| `node.graph {node, depth}`                                                                                                                                                                                                  | Sources and sinks to the given depth                                                                                                                                                                                  |
| `element.inspect`                                                                                                                                                                                                           | The owner and bindings of the element selected in the Elements panel. The sidebar first runs `inspectedWindow.eval('__BENOS_DEVTOOLS_HOOK__.mark($0)')`, which stores that element in the hook; this request reads it |
| `value.expand {handle, path}`                                                                                                                                                                                               | The next level of a preview                                                                                                                                                                                           |
| `watch {nodes}`                                                                                                                                                                                                             | Value updates for the visible nodes, until the next `watch`                                                                                                                                                           |
| `pick.start`, `pick.stop`, `highlight {target}`                                                                                                                                                                             | Picker and overlay control                                                                                                                                                                                            |
| `record.start {stacks, highlight, measure, limit}`, `record.stop`, `record.clear`, `record.status`, `record.flushes {offset, limit}`, `record.flush {flush}`, `record.chain {flush, seq}`, `record.report`, `record.export` | The recorder (8d)                                                                                                                                                                                                     |
| `module.snapshot {name}`                                                                                                                                                                                                    | A module panel's state (8e)                                                                                                                                                                                           |
| `source.resolve {frame}`                                                                                                                                                                                                    | The original location of a stack frame                                                                                                                                                                                |
| `state.write {node, value}`                                                                                                                                                                                                 | **Explicit action.** Writes a signal created by `signal()`; the panel asks for confirmation                                                                                                                           |
| `node.evaluate {node}`                                                                                                                                                                                                      | **Explicit action.** Evaluates a stale computed                                                                                                                                                                       |
| `value.invoke {handle, path}`                                                                                                                                                                                               | **Explicit action.** Invokes one getter                                                                                                                                                                               |
| `module.action {name, action, params}`                                                                                                                                                                                      | **Explicit action.** A module command such as refetching a query                                                                                                                                                      |

**Events (agent → panel).** `runtimes`, `tree.stale {owners}`, `values {node: preview}`, `picked {owner, element}`, `record.state` and `record.flush {flushes, dropped}` while recording, `module.changed {name}`, `overflow`, and `log`.

**Flow control.** The agent coalesces events during a flush and sends at most one batch per animation frame (every 250 ms while the page is hidden). A batch over 512 KB is replaced by `overflow`, and the panel re-pulls what it shows. Paging and previews keep each response small.

**Versioning.** `protocol` is an integer. The agent and the panel ship together in one extension build, so they always match; the version exists for the adapter contract, where an extension must handle runtimes older and newer than itself. The adapter's `protocol: 1` is the first; the extension supports a range and names the Benos version needed when a page is outside it.

## 5. Extension architecture

One source tree builds a Chrome and a Firefox package from one Manifest V3 manifest.

| Part            | Runs in                                                       | Job                                                                                                             |
| --------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `hook.js`       | Content script, `world: 'MAIN'`, `document_start`, all frames | Defines `__BENOS_DEVTOOLS_HOOK__` and its installed-level records; detects development, production, or no Benos |
| `bridge.js`     | Content script, isolated world, `document_start`, all frames  | Relays between the page and the background; tells the background what the frame runs                            |
| `background.js` | Service worker (Chrome), event page (Firefox)                 | Routes ports by tab and frame; injects the agent on first connection; sets the toolbar icon                     |
| `devtools.html` | DevTools page                                                 | Creates the **Benos** panel and the **Benos** sidebar in the Elements panel                                     |
| `panel.html`    | DevTools panel                                                | The UI, a Benos application compiled with `@benosjs/vite` in production mode                                    |
| `sidebar.html`  | Elements sidebar                                              | The component and bindings of the element selected in the Elements panel (`$0`)                                 |

**Manifest.**

- `background` declares both `service_worker` and `scripts`; Chrome uses the first and Firefox the second (accepted by both since version 121; verified in DT-8c).
- `content_scripts` with `world: 'MAIN'` needs Chrome 111 and Firefox 128. With the dual background key, the minimum versions are **Chrome 121 and Firefox 128** (decision 11). These version floors come from the browsers' documentation and are confirmed against real builds in DT-8c.
- `permissions`: `scripting` only.
- `host_permissions`: local development hosts only: `localhost`, `127.0.0.1`, `[::1]`, and `*.localhost`, over HTTP and HTTPS, any port. `optional_host_permissions: ['<all_urls>']`, requested from the panel for one origin at a time ("Inspect staging.example.com?"), after which the background registers the content scripts for that origin with `scripting.registerContentScripts` (decision 6).
- No `web_accessible_resources` and no remote code. The hook global itself tells a page on a matched host that the extension is installed, as React DevTools' hook does.

**Lifetime.** A Chrome service worker can stop when idle and a Firefox event page can unload. Every port reconnects on disconnect, the panel repeats `hello`, and the agent survives in the page with its ids, so a restart costs one handshake and a re-pull. When the last panel of a tab closes, the background ends the agent's session: the agent disconnects its sinks, so a page whose panel is closed pays the installed level again, not the connected one. Binding records, once started, continue (DT-8b).

**Reload with bindings from load.** The panel's banner reloads the page after the background sets a one-shot `sessionStorage` key in the page; the hook script reads and removes it before installing the hook with `bindings: 'load'`, so that one load records every binding and the next load is back to the default.

**Restricted origins.** Without the `tabs` permission the background cannot read the URL of a page on an origin it may not access, so the panel reads the inspected origin through DevTools (`inspectedWindow.eval('location.origin')`) and sends it. The panel then offers the origin; granting it registers the two content scripts for that origin and reloads the tab.

**Detection.** The toolbar shows three states with a badge and a title rather than three icons: none (no badge); `prod` for a production build (detected after load by the presence of `__benosCoreInternal` without a registered runtime, at no cost to the page); and `dev` for a development build, with its version in the title.

**Privacy.** The extension has no network permission beyond the inspected page and makes no request of its own. The only page-origin read is the source map of a module the user asked to resolve. Recordings are saved only to a local file the user chooses.

**Packaging.** `node packages/devtools-extension/scripts/build.mjs` writes unpacked `dist/chrome` and `dist/firefox` directories and store-ready zips (about 84 KB each). Code is bundled but not minified, for store review. The Chrome manifest declares a service worker and `minimum_chrome_version: 121`; the Firefox manifest declares background scripts, `strict_min_version: 128.0`, and `data_collection_permissions: none`. `web-ext lint` reports no errors; its one warning is the Benos DOM runtime cloning compiler-generated template HTML through `innerHTML`, which the store submission will explain. Store listings, the extension ids, and submission are the user's steps (8f).

## 6. Panels

The panel is one window with tabs. Every tab works on the selected frame and runtime, shown at the top when there is more than one.

### 6.1 Inspector (8c)

```text
┌ Benos ─ Inspector │ Recorder │ Router │ Query │ Forms │ Async │ Server ──────── ⌖ pick ─┐
│ ▾ render(App) → #app               │ Row                   src/Row.tsx:4  ↗ definition  │
│   ▾ App                            │ used at src/List.tsx:8:5                           │
│     ▾ <Show> when                  │ Props                                              │
│       ▾ <For> 1,000 rows           │   row      { id: 7, label: "easy white desk" }     │
│         ▸ Row  key 6               │   selected (getter)                     [invoke]   │
│         ▾ Row  key 7   ◀ selected  │ Signals                                            │
│         ▸ Row  key 8               │   label    "easy white desk"   signal#812  [edit]  │
│         … 997 more                 │ Bindings                                           │
│                                    │   <tr> class   ← selected()            :5:7        │
│                                    │   <td> text    ← label (signal#812)    :7:9        │
│                                    │   <a>  onClick → select                :8:12       │
│                                    │ Computations   1 render effect per binding, 0 user │
│                                    │ Context        —                                   │
└────────────────────────────────────┴────────────────────────────────────────────────────┘
```

- **Owner tree.** Render roots and their hosts, components by name, control flow (`<Show>`, `<For>` with its item count, `<Switch>`, `<Dynamic>`, `<Portal>` with its target, `<ErrorBoundary>`, `<Suspense>`), and a **Detached** group for roots made by `createRoot` or by ownerless computations. Branch and effect-run owners, and a render's top owner, are folded into their parent; their computations and bindings show in the parent's details. Large lists are paged 200 at a time. A filter matches component names among loaded rows.
- **Element picker.** Hovering the page outlines the element and names its component; clicking selects the component and scrolls to the binding on that element. Portal content resolves to the component that declared it.
- **Details.** Component name and both locations, props as previews with getters unevaluated, signals created in this owner (with labels), computeds with cached value and live or stale, render bindings grouped by element with the signals each reads, user effects with location and dependency count, context provided, mount state, and the error handler of a boundary.
- **Graph.** Selecting a signal or computed opens its neighborhood: sources to the left, subscribers to the right, two levels deep, each with version and value, every node a link.
- **Live values.** The values on screen update after each flush, at most once per animation frame. A value that changed flashes once.
- **Editing.** **Edit** opens a field for a JSON value (or `undefined`); **Apply** asks for confirmation inline ("Write 5 to count in the page?" and a second button), since DevTools panels may suppress `window.confirm`, and writes through `state.write`. Renderer-internal state and computeds have no Edit.
- **Elements sidebar.** In the Elements panel (the Inspector in Firefox), a **Benos** pane shows the selected element's component and bindings, linked to the panel.

### 6.2 Recorder and "why did this update?" (8d)

```text
┌ Recorder  ● recording  [stacks ✓] [highlight updates ✓]                  1,204 records ┐
│ #  time      trigger               writes  runs  DOM updates  duration                │
│ 41 12.402 s  click a (Row.tsx:8)        2     6            3   0.42 ms                 │
│ 42 12.951 s  input input.search         1    1,003     1,000   18.7 ms   ⚠ slow       │
├───────────────────────────────────────────────────────────────────────────────────────┤
│ Why did <td> text update in #41?                                                      │
│   <td> text  (render effect, Row.tsx:7:9)                                             │
│   └─ read label (signal#812), version 3 → 4                                           │
│      └─ written by select() at src/Row.tsx:22:11, in click on <a>, flush #41          │
└───────────────────────────────────────────────────────────────────────────────────────┘
```

- **Flushes** are the unit: each has its trigger (the event the DOM dispatched, a timer, or the first write's stack), its writes, the computations that ran, the DOM bindings that updated, and its duration.
- **The chain.** For a DOM update, the agent takes the render effect's `changedSources` captured at run start; a changed state links to its last write in or before that flush; a changed computed links to its evaluation in that flush, recursively. Diamonds are shown once per node.
- **Highlight updates** flashes the outline of every element whose binding ran, colored by how often it updated in the last second.
- **Reports.** Run count and total and average time per computation, sortable; **leaks**: effects still subscribed in detached roots created during the recording, and render roots whose host left the document without being disposed, with the creating stack when stacks were on; **repeated writes**: a signal written more than once in one flush, writes from inside render effects, and effects that ran more than ten times in one flush (the kernel stops at 100).
- Optionally, each flush is also emitted as a `performance.measure` so it shows on a custom track in Chrome's Performance panel.

**Built in DT-8d.** The recorder is `packages/devtools/src/recorder.ts` (the live side, fed by the connected-level sinks) and `recording.ts` (the recording as plain JSON, and the pure functions that answer questions about it: flush details, the chain, the report, and the shape check for a file). The panel uses the same functions on a saved recording, so a file opened with **Open…** answers exactly as the page did.

- **What a run's cause is.** At `sink.run` the recorder reads the node's `changedSources` and the version of every source; at `sink.ran` it adds the sources whose version changed while it ran. The second half is needed for effects: an effect's computed sources are refreshed lazily inside the run, so at run start they still look unchanged.
- **The chain** links a changed signal to its last write before the run (by a global sequence number) and a changed computed to its last run before it, recursively; a node reached twice is marked as shown above. A write made inside a computation names that computation (`by`), so an effect that writes is a link in the chain.
- **Triggers.** `sink.dispatch` names the event (`click on <button>`) with the event binding's location; it is forgotten in a microtask, so a later timer flush is not blamed on it. Otherwise the trigger is the first write (`count written`), with its stack frame when stacks are on.
- **Stacks** are parsed from V8 (`at fn (url:1:2)`) and Gecko/WebKit (`fn@url:1:2`) formats; the first frame outside Benos, the agent, `node_modules`, and Vite's dependency cache is the write's location. **Original source** reads the module from the page's own origin and its inline or linked source map (`source.resolve`), only when the user asks. WebKit implements proper tail calls, so a handler that ends in a tail call to `set` has no frame of its own there.
- **Bounds.** Records are kept up to `limit` (100,000 writes and runs by default); the oldest flushes are dropped first and counted. Nodes are described lazily, at the first question about the recording, so the hot path stores only ids; a node collected before then is shown by its id. Nodes no kept flush refers to are forgotten.
- **Overhead** is the recorder's own time inside the sinks, subtracted from every run's and flush's duration and shown per flush.
- **Leaks** are found at report time: roots made during the recording (seen through `hook.observeRoots`, with the creating stack when stacks are on) that are still alive with subscribed effects, and render roots whose host left the document undisposed. They are reported as _possible_ leaks: a long-lived store made with `createRoot` while recording is listed too.
- **Highlight updates** flashes the outline of each element whose binding ran, in the overlay: blue for one update in the last second, yellow for two to four, red for five or more.

### 6.3 Graph-wide views

A **Signals** list (every state node reachable from the tree, filterable by label and component, sortable by write count while recording) and a **Computeds** list (live or stale, run counts). They are lists, not one drawing of the whole graph, which is unreadable past a few hundred nodes.

### 6.4 Module panels (8e)

Each module's development build registers an adapter that reads its own objects; values that are signals are shown as links into the inspector.

| Panel  | Shows                                                                                                                                                                                                                                    | Source                                    |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Router | The committed match chain with route patterns, params, and search; the navigation state (idle, loading, blocked); each match's loader and its status; registered blockers; history entries                                               | `createRouter` instances                  |
| Query  | Per cache, entries grouped by query: key, status, fetching, stale, age, failure count, observers, garbage-collection timer, in-flight request, optimistic layers; mutations and their state. Refetch and invalidate are explicit actions | `createQueryCache` and the default cache  |
| Forms  | Each form model: values, dirty, remote changed, submitting, validating, issues, error; per field: value, dirty, issues                                                                                                                   | `formModel` instances                     |
| Async  | Resources by owner with state and value; Suspense boundaries with pending count and whether the fallback shows; pending transitions                                                                                                      | `resource`, `Suspense`, `startTransition` |
| Server | For a server-rendered page: hydration start and end, each boundary with whether it streamed, when its patch arrived, and when it hydrated; snapshot keys consumed; hydration warnings                                                    | `dom/hydrate` records                     |

**Built in DT-8e.** One contract for every module, in the hook: a development build registers `hook.module({ protocol: 1, name, describe(instance), act?(instance, key, action) })` and reports instances with `instance(object)`; `changed()` tells an open panel to re-pull when something it shows changed without a signal write. `describe` returns a tree of titled nodes (`title`, `badge`, `key`, `fields`, `children`, `actions`) with raw field values. The agent turns them into previews; a field holding a Benos accessor is sent as the node's **cached** value (never evaluated) with a link to it. The panel renders every module with one component: a tree per instance, re-pulled after each flush and each `changed()` while its tab is shown (`module.watch`), with actions sent only on click (`module.action`).

| Module (`name`)      | Reported instances                                              | What `describe` shows                                                                                                                                                                                                                     | Actions             |
| -------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Router (`router`)    | each `createRouter`                                             | navigation state as the badge (`idle`, `loading`, `blocked`), location, the committed match chain with patterns, params, search, loader status and data or error, the pending navigation's routes, blockers, the history and its position | none                |
| Query (`query`)      | each cache (the default cache too)                              | entries grouped by query, with status, fetching, stale, age, failure count, holders, garbage-collection timer, in flight, data, error, optimistic layers; mutations with their state                                                      | Refetch, Invalidate |
| Forms (`forms`)      | each `formModel`                                                | state as the badge (`submitting`, `validating`, `dirty`, `invalid`, `clean`), values, dirty, remote changed, submitting, validating, issues, error; per field: value, dirty, issues                                                       | none                |
| Async (`async`)      | one registry, holding resources, boundaries, transitions weakly | resources with state, value or error; Suspense boundaries with pending count and whether the fallback or the content shows; pending transitions                                                                                           | none                |
| Server (`hydration`) | one record per `hydrate()` root                                 | start, end, duration, snapshot keys consumed, warnings; each boundary streamed or inline, when its patch arrived, when it hydrated                                                                                                        | none                |

Each package adds a build-time `devtoolsBuild` constant, the registration, and standalone `if (devtoolsBuild && devtools)` statements; production bundles are byte-identical. `describe` reads internal state without tracking (signals inside `untrack`, or through the core adapter's cached values) and never calls loaders, fetchers, validators, or getters of user objects.

### 6.5 Profiler, time travel, leaks, and the Start panel (15b)

Built in DX-15b-1 to DX-15b-5 ([design](../checkpoints/dx-15b-design.md)).

**Cheaper recording (DX-15b-1).** A node's id is `n<kernel id>` (`n<runtime>.<kernel id>` in a second runtime), so the recorder names nodes without the agent's id table; their table entries (a `WeakRef` each) are added after the flush, in an idle callback, or at once when a request needs the object. Optional core-adapter methods give the hot path allocation-free reads: `key`, `version`, `flags`, `sourceVersions(node, out)`, and `executions` (the kernel's own count of an effect's runs in the current flush). Frames are reused, the clock is read twice per run (the recorder's own time per run is measured on every 32nd run and estimated for the rest), and the flush's DOM-update and many-runs counts are kept while recording. Agents fall back to `describe()` on 0.8.1 runtimes.

**Profiler (DX-15b-2).** Runs record their nesting depth. `flame(recording, flush)` lays a flush out by start and duration, one row per depth (the 2,000 longest runs of a larger flush). A recorded computation keeps its user component (through control flow), and the report adds time per component. `profile(recording, node)` lists one computation's runs across flushes. All are pure functions of the recording.

**Time travel (DX-15b-3).** Core calls `sink.writing?.(node)` just before a write changes a signal; the recorder keeps each write's old and new value in memory and a shallow preview of both in the recording. `stateAt(recording, seq)` gives every written signal's value after any write. `travel.apply {seq}` (explicit) stops the recording, remembers present values, and writes the targets through the adapter's optional `batch`; `travel.present` writes them back. Only `signal()` state is written.

**Leaks (DX-15b-4).** The hook records, for each root made while another owner was current, that owner and three ancestors as `WeakRef`s. `leaks.scan` lists roots still subscribed after that creator was disposed, render roots whose host left the document, roots made while recording, and, while `leaks.track` is on, disposed components still in memory (a `FinalizationRegistry` holding one number per component).

**SSR and Start panels (DX-15b-5).** Hydration records list snapshot keys nothing read. `@benosjs/start` registers a `start` module (one record per page on `globalThis`, shared by its separately bundled entries): mode, embedded loader data and which entries were read, data requests, actions, server functions, islands, and replayed events.

**Protocol additions:** `record.flame`, `record.profile`, `travel.points`, `travel.state`, `travel.status`, `travel.apply`, `travel.present`, `leaks.scan`, `leaks.track`, and the event `travel.state`. The recording format stays version 1; its new fields (`depth`, a write's `value` and `previous`, a node's `component`) are optional.

## 7. Package layout

| Path                          | Package                       | Published                         | Contents                                                                                                                                                                                                         |
| ----------------------------- | ----------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/devtools`           | `@benosjs/devtools`           | **No** in this track (decision 4) | `hook.ts` (the hook and `installHook()`), `agent/` (ids, model, previews, picker, overlays, recorder), `protocol.ts` (message types shared with the extension), `testing.ts` (an in-process transport for tests) |
| `packages/devtools-extension` | `@benosjs/devtools-extension` | No (store packages only)          | `manifest.json`, `hook`, `bridge`, `background`, `devtools`, `panel` and `sidebar` sources, the build script                                                                                                     |

Changes in existing packages, all development-only:

| Package                                      | Change                                                                                                                                |                Production bytes |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------: |
| `@benosjs/core`                              | The adapter and the sites in 1.4                                                                                                      |                               0 |
| `@benosjs/dom`                               | The adapter, component and control records, binding and event reports, dispatch, hydration records                                    |                               0 |
| `@benosjs/async`, `query`, `router`, `forms` | Module adapters and instance reports                                                                                                  |                               0 |
| `@benosjs/compiler`                          | Development output: `loc` on bindings and template slots, `__benos_loc` around component usages, and labels if decision 5 is approved | 0 (production output unchanged) |
| `@benosjs/vite`, `@benosjs/server`           | None                                                                                                                                  |                               0 |
| `@benosjs/start` (15b)                       | The `start` module record and its sites in the client, islands, and shared entries                                                    |                               0 |

No public export changes in any published package. The package count published to npm stays 13 unless decision 4 chooses otherwise.

## 8. Risks

| Risk                                                                                                  | Mitigation                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A later change makes the minifier emit different production code even though the statement is removed | The hash comparison in 1.6 runs on every DT-8b change and in 8f; sites are standalone statements, never a restructuring of existing code                                     |
| The installed level costs more than its budget at 10,000 rows                                         | Measured in DT-8b before any panel is built; the fallback is record-on-open (1.2)                                                                                            |
| Inspection changes behavior (a getter with side effects, a computed evaluated early, an edge created) | Adapter reads only, explicit actions for the rest, and DT-8b tests against the kernel's inspection; every existing suite reruns with an agent connected                      |
| Recording retains disposed objects and leaks memory in long sessions                                  | `WeakMap` and `WeakRef` everywhere, bounded ring buffer, and garbage-collection tests with `--expose-gc` and `FinalizationRegistry`                                          |
| The privileged panel renders hostile page data (a string preview containing markup)                   | Text-only rendering (Benos text bindings), the default extension CSP, no `eval`, envelope checks in the bridge                                                               |
| Agent and runtime drift apart as Benos changes                                                        | One adapter contract with a version; the agent ships with the extension and supports a range; the panel names the needed version                                             |
| Broad host permissions alarm users and slow store review                                              | Local development hosts by default; other origins by explicit per-origin grant                                                                                               |
| Service worker or event page restarts drop ports                                                      | Reconnect and re-handshake on every disconnect; the agent keeps its state in the page                                                                                        |
| The overlay disturbs hydration or the app's mount observer                                            | Overlay outside `body` in a closed shadow root; mount-observer callbacks ignore it already (they only check pending owners)                                                  |
| Playwright cannot load extensions in Firefox                                                          | The agent and panel are tested in all three engines through the in-process transport; the extension in Firefox gets `web-ext lint` in CI and a manual smoke list per release |
| Recording overhead distorts the timings it shows                                                      | Agent time subtracted where measurable, the rest labeled; the Performance-panel track uses the browser's own timing                                                          |
| Large apps flood the protocol                                                                         | Paging, previews, per-frame batching, and `overflow` with re-pull                                                                                                            |
| The hook name becomes a de facto public contract                                                      | Documented as internal and versioned (`hookVersion`); third-party use is not supported in this track                                                                         |

## 9. Alternatives considered

| Alternative                                                                                        | Why not chosen                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mirror the whole graph in the agent from an event per created node, read, write, run, and disposal | A call on every read, a second copy of the graph, a model that must stay consistent, and no way for a late panel to see what happened before it connected                                            |
| Ship the agent as an npm dependency the app imports (Solid devtools' model)                        | Every app must install and import it, and versions drift anyway. The adapter contract solves version skew without asking the app for anything. It stays possible later, since the agent is a package |
| Wrap or patch Benos's exports from outside                                                         | ES module bindings are read-only, and render effects are internal, so the bindings would be invisible                                                                                                |
| A third build flavor (production plus hooks, for profiling)                                        | Another build of every package and another bundle to keep byte-checked; deferred until someone needs production-speed profiling                                                                      |
| Put the hook in `__benosCoreInternal`                                                              | That registry is in production bundles; changing it changes production bytes                                                                                                                         |
| Capture a stack at every node creation for locations                                               | Microseconds per capture, so tens of milliseconds at 10,000 rows; the compiler already knows the locations                                                                                           |
| Expando properties on owners and DOM nodes instead of `WeakMap`s                                   | Changes object shapes in the kernel's hot paths and puts devtools data on user-visible DOM objects                                                                                                   |
| The Chrome DevTools Protocol through `chrome.debugger`                                             | A severe permission warning, a banner on the page, conflicts with an open DevTools window, and no Firefox equivalent                                                                                 |
| Build the panel with another framework or plain DOM                                                | Benos is a good fit for a live, fine-grained UI, and dogfooding finds bugs; the panel runs in its own extension page, isolated from the inspected app                                                |
| Record on open only (no installed level)                                                           | Kept as the fallback if the installed level's cost is over budget                                                                                                                                    |

## 10. Test plan

**DT-8b, hook and agent.**

1. For every report and sink event, a Vitest test performs the kernel operation and compares the hook's record with the kernel's own inspection (`inspectInternalSignal`, `inspectInternalComputed`, `inspectInternalQueues`, `inspectInternalOwnerCreations`): ids, versions, subscribers, sources, owner counts.
2. A fast-check property test in the style of the kernel's reference model: random sequences of creating, reading, writing, batching, and disposing; after each step the agent's pulled graph equals the kernel's inspection, and a full pull changes no version, edge, queue, or owner count.
3. Every existing core and DOM unit suite runs a second time with the hook installed and an agent connected, through a Vitest setup file, and passes unchanged.
4. Garbage-collection tests (`--expose-gc`, `FinalizationRegistry`): disposed roots and their nodes are collected with the hook installed and with an agent connected.
5. One test per DOM binding site pairs the right render effect with the right target, kind, and name: element props, template `attr`, `text`, `child`, and `event`, and direct-template attribute, child, and event bindings; components, every control, portals, and Shadow DOM.
6. Compiler: development fixtures with `loc`, `__benos_loc`, and labels; production fixtures unchanged; `optimization: 'none'` and `'safe'` behave identically in development.
7. Production proof: `check-production-unchanged.mjs`, the bundle-content test, and `pnpm size`.
8. Development cost: the measurements in 1.7 against the approved budgets.

**DT-8c, inspector.**

1. Protocol: every method and event, version mismatch, `gone` ids, overflow.
2. Previews: a table test per value kind, including cycles, getters not invoked, `-0`, `NaN`, BigInt, Symbols, DOM nodes, and 10,000-element arrays.
3. The agent with the in-process transport, in Chromium, Firefox, and WebKit: tree, picker, live values, edit, against the examples app.
4. The extension in Chromium through Playwright's persistent context with the unpacked build: icon states (none, production, development), the panel connecting to a tab, the picker, a live value after a click, an edit, and the per-origin permission request. A test page inside the extension stands in for the DevTools panel, since Playwright cannot drive DevTools itself.
5. Firefox: `web-ext lint` in CI and a recorded manual smoke run.

**DT-8d, recorder.** Chains on fixtures for a diamond, nested computeds, a batch, an effect that writes, an event handler, and a timer; repeated-write, render-write, and near-cycle detection; leak fixtures for an undisposed `createRoot` and a removed host; recording overhead measured on the row workloads.

**DT-8e, modules.** One fixture app per panel: router navigation with a loader and a blocker; query fetch, stale, in flight, invalidate, and an optimistic write; form validation and dirty state; Suspense with a pending resource and a transition; a streamed page whose boundaries hydrate in order.

**DT-8f, validation.** A recorded session on the dashboard, findings in `docs/devtools-findings.md`, the full CI matrix, and the production proof once more.

## Hard-to-reverse decisions

- The hook's global name and its v1 call interface, once a released Benos version calls it.
- The adapter contract's version scheme, since extensions in the wild must support older runtimes.
- That inspection never evaluates, invokes, or writes without an explicit action.
- The extension's permissions: widening them later prompts every user to approve again.
- The extension ids and store listings.
- Labels in development output, which become visible in developers' stack traces and source views.

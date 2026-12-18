# Benos Devtools

A browser extension for Chrome and Firefox that shows what a running Benos app is doing: the owner tree, the reactive graph with live values, which signals each DOM binding reads, why a DOM node updated, where the time went, what the page looked like after any recorded write, which effects outlived their owners, and the state of the router, query caches, forms, async resources, hydration, and Benos Start. It works with development builds of Benos 0.8 or later (the profiler's nesting, time travel's old values, and the Start panel need 0.8.2) and sends nothing off your machine.

The design is [architecture/devtools.md](./architecture/devtools.md); how the extension is built and packaged is in [its README](../packages/devtools-extension/README.md).

## Install

Until the store listings are published, build and load the extension yourself:

```bash
pnpm install
pnpm build
node packages/devtools-extension/scripts/build.mjs
```

- **Chrome** 121 or later: `chrome://extensions` → Developer mode → **Load unpacked** → `packages/devtools-extension/dist/chrome`.
- **Firefox** 128 or later: `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → `packages/devtools-extension/dist/firefox/manifest.json`.

Run your app with the Vite dev server (`pnpm dev` in a project made by `npm create benos`), open the browser's developer tools, and choose the **Benos** panel. The toolbar icon shows `dev` on a page running a development build of Benos and `prod` on a production build, which the devtools cannot inspect.

The extension runs on `localhost`, `127.0.0.1`, `[::1]`, and `*.localhost` without asking. For another origin (a staging server, a LAN address), the panel offers **Enable Benos Devtools on …**, which asks for that one origin.

## The panel

### Inspector

- **Owner tree**: render roots, components by name, and control flow (`<Show>`, `<For>` with its item count, `<Switch>`, `<Portal>`, `<Suspense>`, …). Large lists load 200 rows at a time. Type in the filter to find a component.
- **Pick an element** (the arrow button), then click in the page: the panel selects the element's component and marks its bindings. The click does not reach your app. Escape cancels.
- **Details** of a component: where it is used and defined (**↗ definition** opens it in the Sources panel), props (a getter prop shows **Invoke** instead of running it), the signals it created, its computeds and effects, every binding with the signals it reads, and the context it provides.
- **Signals and computeds**: value, version, sources and subscribers. **Edit** writes a new value into a signal after you confirm it; **Evaluate** runs a computed that may be stale. Nothing else in the panel runs your code.
- **Elements panel**: a **Benos** pane shows the selected element's component and bindings.

Elements created before the panel first connected are not linked to their bindings; the banner's **Reload and record bindings** reloads once with every binding recorded.

### Recorder: why did this update?

Press record, use the page, and each flush (one batch of updates) appears with what triggered it (`click on <button>`, `router.location written`), its writes, the computations that ran, the DOM bindings it updated, and its duration. Select a flush, then a DOM update, to see the chain back to the write that caused it:

```text
└ <td> child (render effect) Row.tsx:7:9
  └ written label, version 3 → 4 in click on <a>, flush #41
    at select /src/Row.tsx:22:11 → original source
```

- **Stacks** captures where each write happened; **original source** maps that frame through the module's source map.
- **Highlight updates** flashes every element as it updates: blue once, yellow two to four times, red five or more times in a second.
- **Performance track** adds each flush to a **Benos** track in Chrome's Performance panel.
- **Report**: run counts and times per computation (sortable), possible leaks (roots made during the recording that still have subscribed effects, render roots whose host left the page), and repeated writes (a signal written more than once in a flush, a write from inside a render effect to a signal something already reads, an effect that ran more than ten times in a flush).
- **Save** writes the recording to a JSON file; **Open…** loads one back, with every question answered from the file.

Recording slows the page while it runs, by about a tenth to a fifth on the largest updates (creating 1,000 or 10,000 rows); stop it when you have what you need.

### Profiler

- **Flame chart**: a selected flush's runs as bars, placed by when they started and as wide as they took, one row per nesting level (a computed evaluated inside an effect sits below it). Hover a bar for its time and self time; click it for **why?**. A flush with more than 2,000 runs draws its 2,000 longest.
- **By component** in the report: time per component, summed over every computation it owns and every instance (a `<For>` row's bindings count for the row's component, not for `For`).
- **runs** on a report row lists every run of that computation across the recording, with a link to each flush.

### Time travel

**Time travel** in the Recorder's toolbar lists the recorded writes. Step through them (◀ ▶ or the slider) to see every written signal's value right after any write, or before the first one. On a live page, **Put the page here** (after you confirm) writes those values back into the page in one batch, so it renders once; **Back to present** writes the values from before you travelled.

- Travel stops the recording, and writes only signals created with `signal()`; everything derived from them (computeds, the DOM, a `<For>`'s rows) follows.
- It cannot restore what is not in a signal: text typed into an input that no signal holds, timers, closures, server state. Effects run as they do for any write, so an effect that fetches will fetch.
- A saved recording shows the values (shallowly: an object shows its class and size), but cannot put a page anywhere.

### Leaks

The **Leaks** tab scans the page whenever you open it or press **Scan**, recording or not:

- **Outlived their owner**: a `createRoot` made inside a component or an effect is not disposed with it. Roots still subscribed after their creator was disposed are listed with the creating component and their first effect; dispose them in the creator's cleanup (`onCleanup(dispose)`), or create them at module level if they are meant to live on.
- **Host removed**: a `render` whose host element left the page without being disposed.
- **Made while recording**: roots made during the current recording that still have subscribed effects (possible leaks; a store made on purpose is listed too).
- **Track retention**: from when you turn it on, every disposed component is counted until the garbage collector takes it. Components still in memory long after disposal are retained by something (an event listener, a module-level array). Collect garbage in the Memory panel first: the collector runs when it likes.

### Router, Query, Forms, Async, Server, Start

Each tab shows the current state of one module, and updates as the app runs:

| Tab    | Shows                                                                                                                                                                                                                                                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Router | Navigation state, location, the matched routes with params, search, and loader status and data; a pending navigation; blockers                                                                                                                                                              |
| Query  | Each cache's entries by query: status, fetching, stale, age, failures, holders, garbage-collection timer, data or error; mutations. **Refetch** and **Invalidate** buttons                                                                                                                  |
| Forms  | Each form's state, values, dirty, submitting, validating, issues, and error, and each field's value, dirty, and issues                                                                                                                                                                      |
| Async  | Resources and their state, Suspense boundaries with their pending count and whether the fallback shows, pending transitions                                                                                                                                                                 |
| Server | For a server-rendered page: when hydration started and ended, each boundary (streamed or inline, when its patch arrived, when it hydrated), snapshot keys consumed, snapshot keys the server sent that nothing read, and hydration warnings                                                 |
| Start  | For a Benos Start app: server rendered, client rendered, or islands; the loader data embedded in the page and whether each entry was read; the last 50 data requests, actions, and server-function calls with their outcome, status, and duration; islands; events replayed after hydration |

A value that is a signal links to it in the Inspector (**↗**).

## What it does not do

- **Production builds** carry no devtools code at all, so they cannot be inspected; the panel says so.
- **The server**: server rendering runs in Node. The Server tab shows what the browser received and hydrated.
- **Source lines inside Benos packages**: computations the packages create themselves (`<For>` and `<Outlet>` effects, a router `Link`'s bindings) show no `file:line`, because the packages are not compiled with your app's development transform. Their chains still lead to your write and its line.
- **Replay**: time travel puts signals back to recorded values; it does not replay events or re-run the code that wrote them.

## Privacy

The extension needs one permission (`scripting`) and the local development hosts; other origins only when you grant them. It makes no network request of its own: the only page reads are the source maps of modules whose frames you ask to resolve, from the page's own origin. Recordings are saved only where you choose. There is no analytics.

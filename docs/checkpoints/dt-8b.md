# DT-8b — Development hook and in-page agent

**Status:** DT-8a was approved on 2026-11-14. The user's words: "Approve, start 8b", answering "Approve DT-8a with the recommended decisions and start DT-8b?", so the eleven decisions in [DT-8a](./dt-8a.md) stand as recommended. This step built the development hook in core and DOM, the compiler's development output, and the in-page agent, on the `devtools` branch in the `benos-devtools` checkout. Nothing is pushed.

## Delivered

- **`@benosjs/core`**: a development-only adapter (reads the live graph without tracking, evaluating, or writing; `write` and `evaluate` are the explicit actions) and the reporting sites of [section 1.4](../architecture/devtools.md#14-instrumented-sites): roots where they are made (`createRoot` and the synthetic owner of an ownerless computation), signals with their creating owner, every effect, and, while a panel is connected, writes, runs and evaluations, mounts, flushes, disposals, and routed errors. The read path (`track`) has no check at all.
- **`@benosjs/dom`**: the render host, every component with its descriptor, range, and control kind, every binding just before its render effect (element props, template `attr`/`text`/`child`/`event`, direct-template attribute, child, and event), and event dispatch while connected. Each site uses the build-time `process.env.NODE_ENV` form; the DOM's run-time `development` constant, which survives into production, is not used. The internal `StaticInstruction` and `DirectBindingDefinition` types gain an optional `loc` (types only).
- **`@benosjs/compiler`** (development output only): `loc` on every template-plan instruction with a slot and every direct-template binding, `__benos_loc(__benos_jsx(…), loc)` around every component and element descriptor (a module-local helper, no new runtime export), and labels after declarations of the Benos factories (`signal`, `computed`, `query`, `mutation`, `resource`, `formModel`, `createRouter`), aliases honored, through Babel's scope. 26 new compiler tests.
- **`scripts/build.mjs`** defines `process.env.BENOS_VERSION`, which only the development adapters read, so the panel can name the Benos version.
- **`@benosjs/devtools`** (`packages/devtools`, private): `installHook()` and the hook's installed-level records, all weak; the agent (ids, pulls through the adapters, the protocol's read requests and explicit actions, per-frame event batches); value previews that run no app code; and an in-process connection for tests.
- **The production proof**: `scripts/check-production-unchanged.mjs` builds a base commit in a temporary worktree and this checkout, and compares every runtime package's production file by SHA-256; `tests/devtools-production.test.ts` permanently checks that no production bundle contains the hook's names.
- **Development-cost runners**: `benchmarks/devtools-kernel-cost.mjs` (kernel workloads) and `benchmarks/js-framework-benchmark/devtools-cost.mjs` (rows and the sortable table), both comparing the base development build with the four levels in the same rounds.
- **Two Vitest projects**: `devtools-attached` reruns every core and DOM test with the hook installed and an agent connected that pulls the tree, owner details, and node details after every flush; `devtools-gc` runs the retention tests with `--expose-gc`.

## Production bytes: unchanged

`node scripts/check-production-unchanged.mjs 3ee110d` built `3ee110d` from a clean worktree and this checkout: **all 23 runtime production bundles** (core, DOM, async, query, forms, router, server, primitives) **are byte-identical**. The hashes were compared after each change to core and DOM in this step, and the script ran again on the final code. `pnpm size` is unchanged: core 4,583 / 4,608, core + DOM 11,854 / 12,032. The compiler's production output is byte-identical too: 244 outputs (122 fixtures, every `.tsx`/`.jsx` in the repository plus the test fixtures, in both optimization modes), compared before and after.

## Development cost

Both runs interleave the base development build (`3ee110d`) with this checkout's in the same rounds. Median [min–max] in milliseconds, ratio against base. The machine was loaded by other work (load average 3–8), which widens the spreads.

**Kernel workloads** (`benchmarks/devtools-kernel-cost.mjs`, Node 26.10.0, macOS arm64, 15 rounds, one process per sample):

| Workload                                          | Base development    | Detached                   | Installed                  | Connected                  |
| ------------------------------------------------- | ------------------- | -------------------------- | -------------------------- | -------------------------- |
| Signal read (1,000,000)                           | 3.51 [3.42–3.94]    | 3.45 [3.41–3.69] 0.981×    | 3.45 [3.40–3.93] 0.982×    | 3.54 [3.40–18.16] 1.008×   |
| Computed chain write + read (100,000)             | 14.02 [13.63–14.54] | 13.15 [13.03–13.50] 0.938× | 14.04 [13.73–14.30] 1.002× | 15.02 [14.58–18.52] 1.071× |
| 1,000-effect fanout write (100)                   | 6.20 [6.12–6.58]    | 6.26 [6.05–6.41] 1.011×    | 6.43 [6.32–6.60] 1.038×    | 6.67 [6.45–6.96] 1.076×    |
| Dynamic dependency switch (100,000)               | 19.46 [19.28–20.72] | 19.87 [19.38–20.81] 1.021× | 20.18 [19.83–20.89] 1.037× | 21.23 [20.60–23.62] 1.091× |
| Create and dispose 1,000 signal/effect pairs (50) | 12.78 [11.63–16.44] | 13.56 [12.27–17.15] 1.061× | 16.11 [13.67–19.32] 1.260× | 18.10 [14.31–21.37] 1.416× |

**Rows and the sortable table** (`benchmarks/js-framework-benchmark/devtools-cost.mjs`, Chromium, development bundles and the compiler's development output at `optimization: 'none'`, as the Vite dev server runs; rows click-to-paint from a trace, the table's own mount timing; 7 rounds after 2 warmups):

| Case                                 | Base development    | Detached                   | Installed                  | Installed, bindings from load | Connected                  |
| ------------------------------------ | ------------------- | -------------------------- | -------------------------- | ----------------------------- | -------------------------- |
| Create 1,000 rows                    | 53.0 [51.0–57.7]    | 52.2 [49.9–55.5] 0.985×    | 55.6 [52.8–56.8] 1.047×    | 58.6 [55.9–62.8] 1.106×       | 59.4 [56.7–63.0] 1.120×    |
| Replace 1,000 rows                   | 52.4 [50.3–54.5]    | 52.8 [52.1–56.7] 1.008×    | 54.4 [51.8–57.6] 1.037×    | 64.6 [60.5–87.3] 1.233×       | 64.5 [60.0–74.9] 1.231×    |
| Update every 10th row                | 15.5 [15.0–16.2]    | 15.5 [14.8–20.6] 1.000×    | 14.2 [12.9–21.4] 0.917×    | 16.1 [13.0–22.3] 1.041×       | 15.9 [13.5–23.3] 1.029×    |
| Create 10,000 rows                   | 459.7 [451.3–517.9] | 466.5 [459.9–482.3] 1.015× | 475.2 [467.8–497.6] 1.034× | 525.8 [509.4–546.0] 1.144×    | 519.8 [504.4–533.1] 1.131× |
| Clear 1,000 rows                     | 13.4 [8.2–14.8]     | 12.9 [8.2–14.7] 0.962×     | 8.3 [8.2–8.5] 0.621×       | 8.9 [8.7–9.1] 0.665×          | 9.2 [8.8–9.5] 0.683×       |
| Table mount, 3 columns × 10,000 rows | 302.8 [296.4–327.8] | 304.4 [295.7–473.3] 1.005× | 310.8 [295.0–481.6] 1.026× | 340.3 [334.3–434.0] 1.124×    | 366.4 [336.5–385.3] 1.210× |
| Table mount, 5 columns × 5,000 rows  | 271.7 [262.5–496.6] | 267.2 [259.8–358.8] 0.983× | 264.3 [256.3–325.5] 0.973× | 319.6 [292.6–366.9] 1.176×    | 316.2 [299.1–395.9] 1.164× |

Against the budgets approved at DT-8a:

- **Detached** (no extension): within the spreads on every workload and every row operation. The read path has no check at all.
- **Installed** (extension present, panel closed): **within the 1.10× budget** on row creation (1.047× at 1,000 rows, 1.034× at 10,000), replace (1.037×), and the table mount (1.026× and 0.973×). Recording bindings from page load instead (the "bindings from load" column) is over it: 1.106× and 1.144× on creation, 1.233× on replace, 1.124× and 1.176× on the table. Clear is bimodal in every variant (about 8 or 14 ms), so its ratios mean nothing here.
- **Connected** (panel open): reported without a budget. It records bindings, so it costs about what recording bindings from load costs, plus the sink calls: 1.12× and 1.13× on creation, 1.16–1.21× on the table.

**What changed to get there.** The first full measurement put the installed level at 1.17× on create 1,000 rows, 1.14× on create 10,000, and 1.14× on the table mount, and 2.31× on the kernel's signal-and-effect creation. Two things cost almost all of it:

1. **A record per binding**, about a dozen per benchmark row. Switching records off one kind at a time showed bindings were nearly the whole row cost, and every cheaper layout I tried (per-element `WeakMap` lists, symbol properties on elements, flat per-owner arrays) still cost 10–20% of creation. A record per binding costs that much however it is stored. So, as the approved fallback says, record-on-open is applied, but **to bindings only**: they are recorded from the first panel connection on (and stay on after it closes), while roots, components, control flow, and signals are still recorded from page load. A panel opened late sees the whole tree, every value, and every signal; only elements created before it connected lack binding records, and the panel can offer a reload that records them from load (`installHook({ bindings: 'load' })`, the "bindings from load" column).
2. **A reverse map from each signal to its owner.** A `WeakMap` write per signal more than doubled signal creation. The hook now keeps one list per owner (one read per signal, one write per owner) and the agent builds the reverse lookup when it needs it. A cache of the last owner looked cheaper, but the retention test caught it keeping a disposed subtree alive, so there is no cache.

## Development bundle growth

Unminified (gzip): core 28,340 → 32,484 B (+4,144; gzip 6,736 → 7,741), DOM 43,266 → 44,788 B (+1,522; gzip 10,704 → 11,004). The estimate at DT-8a was +2–3 KB and +1–2 KB unminified; core is over it, mostly the adapter's `describe`. These bytes ship only in development builds. The compiler grows 36,389 → 40,927 B (a build tool).

## Tests

- **Core hook** (23): every report and sink event against the kernel's own inspection (`inspectInternalSignal`, `inspectInternalComputed`, `inspectInternalQueues`, `inspectInternalOwnerCreations`), the adapter against the same, and the agent's requests, including that a full pull changes no version, edge, queue, or owner count and evaluates nothing.
- **DOM hook** (8): each binding site pairs the right render effect with the right target, kind, and name (element props, template `attr`/`text`/`child`/`event`, direct templates), components and controls, the render root, locations, bindings of nested templates listed under their component, mounts and dispatches.
- **Bindings mode** (1): bindings recorded from the first connection on, and kept after it closes.
- **Property** (1, 150 runs of up to 30 steps): random graphs of signals, computeds, effects, writes, batches, reads, and disposals; after every step the agent's pulled graph equals the kernel's inspection and pulling changes nothing. A mutation (versions off by one in the agent) fails it in two steps.
- **Previews** (20): every value kind, getters never invoked, built-in iterators only, 10,000-element arrays capped, cycles, DOM nodes, paths that stop at a getter.
- **Retention** (2, `--expose-gc`): with an agent connected and ids handed out for every owner, disposing a rendered list releases its signals, computeds, and elements, and ownerless signals are released. A mutation (a strong map for bindings) fails it.
- **Attached suites**: all 133 core and DOM tests pass with the hook installed and an agent pulling the tree, owner details, and node details after every flush. A pull that throws fails 129 of them, so the pulls do run.
- **Compiler** (26 new): locations, wrappers, labels, aliases and skipped positions, production output free of all of it, behavior fixtures in both modes with a hook installed, source maps.
- **Production guard** (2): no production bundle contains the hook's names; the core and DOM development bundles do.

## Checks run

- `pnpm build`: the TypeScript project build, with the new package referenced, and every package in both modes.
- `node scripts/check-production-unchanged.mjs 3ee110d`: all 23 runtime production bundles byte-identical to a clean build of the base, on the final code.
- `pnpm test`: **811 tests in 75 files pass**, including the attached core and DOM suites, the retention tests with `--expose-gc`, and the flagship projects.
- `pnpm lint` (ESLint and Prettier), `pnpm size` (unchanged), `typecheck:types`, `check:public-imports`, `check:engines`, `check:jsx-types`, `check:doc-examples` (54 files, both modes), `check:flagship`, `check:packed` (13 publishable packages; the devtools package is private), `registry:check`, `audit:template`, `bench:guard`.
- The CI build steps for the gallery and the dashboard, and the dashboard's server-rendering check.
- `pnpm test:browser`: **534 tests pass** in Chromium, Firefox, and WebKit.
- Not run: the three-OS CI matrix and the Bun server-runtime job, which need a push.

## Deviations from the design

- **Bindings are recorded from the first panel connection by default**, not from page load (above). Decision 1 below.
- **Roots are reported where they are made** (`createRoot` and the synthetic owner of an ownerless computation), not in `createOwner`, which every row calls.
- **Renderer-internal state is not reported** at the installed level; it is reachable through edges and read-only.
- **The control kind travels in the component report** instead of a separate `control()` report.
- **Child-slot bindings are found through their marker's parent element**, since a single-element branch removes the marker from the DOM.
- **Hydration records and the module packages' reports move to 8e**, with the panels that read them.
- **Slots the runtime creates for expression children of components and fragments (`dynamicChild`) have no location**; giving them one would change that function's signature. They show their element.
- **The development-mode kernel measurement is its own script** (`benchmarks/devtools-kernel-cost.mjs`), since it compares four variants in separate processes, instead of a mode of `benchmarks/kernel.mjs`.

## Decisions for you

1. **When bindings are recorded.** As built: from the first panel connection (installed-level row creation 1.03–1.05×, within the budget). The alternative is from page load, which keeps the element map complete for a panel opened late but costs 1.11–1.23× on creation, replace, and the table mount, over the 1.10× budget. A third option is to raise the budget instead. I recommend keeping it as built; DT-8c's panel will offer the reload when the map is incomplete.
2. **`pnpm test` runs two more Vitest projects**: the attached core and DOM suites (about 6 seconds) and the retention tests in a forked process with `--expose-gc` (about 3 seconds). I recommend keeping both in CI.

## Open questions

- The kernel's pure creation workload (1,000 signals and effects per root, nothing else) costs 1.26× at the installed level, from one list push per signal. Real rows create few signals (keyed items use renderer-internal state), so the row budget is met; DT-8c will show whether "signals created here" is worth that in practice.
- Row measurements on a loaded machine have wide spreads (replace's base spans 50–55 ms, the connected levels up to 87 ms). The 8f run should be on a quiet machine.

## Next

On approval: DT-8c, the inspector. The extension (hook and bridge content scripts, the background, the devtools page), the panel built with Benos, the element picker, the owner tree, live values, and the Elements sidebar, with Playwright tests that load the extension in Chromium. It starts with the reload offer for an incomplete element map, which decision 1 depends on.

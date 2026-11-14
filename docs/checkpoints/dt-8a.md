# DT-8a — Design

**Status:** Phase 8 started on 2026-11-14. The request to start it reached this session through the session the user was working in, so the user's own words are not quoted here; the next checkpoint records the words of their approval. The track runs on the branch `devtools` in the `benos-devtools` checkout, branched from `main` at `3ee110d` (0.7.2 released). This step is design only: no framework code changed.

## Delivered

- **[The brief](../devtools-plan.md)**: rules, goal, constraints, size caps, steps DT-0 to DT-8f, and the questions this design answers, taken from the Phase 8 section of [plan.md](../plan.md).
- **[The design](../architecture/devtools.md)**: what the devtools observe in the kernel today, the architecture, the development hook (where it lives, four levels of attachment, every instrumented site, why inspection cannot change the app, the production and development costs), source locations, the in-page agent, the message protocol, the extension, the panels for 8c, 8d, and 8e, the package layout, risks, alternatives, the test plan, and the hard-to-reverse decisions.
- **A throwaway spike** that tested the design's central claim and measured its development cost. It was reverted; nothing from it is committed. Its scripts and raw results are kept outside the repository, in the shared notes folder for this group of sessions.

## The design in brief

- **The Benos runtime reports; the devtools record.** Development builds of core, DOM, and the modules call a page-global hook, `__BENOS_DEVTOOLS_HOOK__`, at a fixed set of sites. The hook is installed by the extension before any page script runs, and it is what lets a panel opened at any moment see the whole tree.
- **Pull the structure, report the activity.** The kernel already links owners, nodes, and edges. The agent reads them through a small development-only adapter instead of mirroring them, and uses events only for what cannot be read afterwards: writes, runs, flushes, disposals. **Reads are not reported**: they are the hottest operation (about 3.4 ns each), and the edges already record what each computation read. At each run, the sources whose version changed are exactly the "why".
- **Four levels.** Detached (no hook: one flag check per instrumented site), installed (extension present, panel closed: one call per root, component, binding, signal, and effect created), connected (panel open: also writes, runs, flushes), recording (also timing and, optionally, a stack per write).
- **DOM node to binding.** The DOM reports each binding's target, kind, name, and source location just before it creates the render effect; the hook pairs the two.
- **Locations come from the compiler's development output**: `loc` on every binding, a wrapper that records where each component is used, and, if approved, labels such as `count` for `const count = signal(0)`.
- **Inspection never changes the app.** No edges created, no computed evaluated (a stale one shows as stale with an Evaluate action), no getter invoked, no write without an explicit action.
- **The extension**: a MAIN-world hook script and an isolated bridge at `document_start`, a background that routes ports and injects the agent on first connection, a Benos panel and an Elements sidebar, built for Chrome and Firefox from one Manifest V3 manifest.

## The central claim, tested

**Production bytes.** With thirteen development-only statements in core and three in the DOM, written as the design specifies, all **26** `packages/*/dist/js/*.production.js` files were byte-identical to the base build (SHA-256), and `pnpm size` was unchanged: core 4,583 / 4,608, core + DOM 11,854 / 12,032. The development bundles grew by 1,266 bytes (core) and 311 bytes (DOM), unminified.

**Development cost.** The kernel benchmark's workloads against development builds, each variant in its own Node process, interleaved, 15 rounds. Node 26.10.0, macOS arm64, load average 3.0–3.8 during the run. Median [min–max] in milliseconds, ratio against the base development build:

| Workload                                          | Base development    | Detached                   | Installed (empty calls)    | Connected (empty sink)     |
| ------------------------------------------------- | ------------------- | -------------------------- | -------------------------- | -------------------------- |
| Signal read (1,000,000)                           | 3.42 [3.40–3.47]    | 3.43 [3.40–3.51] 1.002×    | 3.42 [3.40–3.54] 0.999×    | 3.43 [3.40–4.25] 1.001×    |
| Computed chain write + read (100,000)             | 13.70 [13.59–14.59] | 12.96 [12.83–14.18] 0.946× | 13.62 [13.53–14.49] 0.994× | 13.70 [13.64–14.36] 1.000× |
| 1,000-effect fanout write (100)                   | 6.10 [5.93–7.73]    | 6.20 [6.00–6.32] 1.016×    | 6.32 [6.16–6.44] 1.036×    | 6.39 [6.31–6.61] 1.048×    |
| Dynamic dependency switch (100,000)               | 19.42 [19.18–20.19] | 19.56 [19.33–20.46] 1.007× | 20.03 [19.80–21.11] 1.032× | 20.15 [19.88–20.89] 1.038× |
| Create and dispose 1,000 signal/effect pairs (50) | 12.99 [11.54–18.59] | 13.43 [11.98–18.44] 1.034× | 12.77 [11.13–17.44] 0.983× | 13.01 [11.51–19.64] 1.001× |

Detached is within the spreads on every workload, which is the plan's rule. Calls that do nothing already cost about 3–5% on write-heavy workloads, so these columns are a floor for the installed and connected levels, not their cost; DT-8b measures the real hook. An earlier 7-round run on the same machine was noisier (the creation workload at 1.16× detached with spreads of 11.8–23.6 ms against the base's 12.7–18.6 ms), so the 15-round run is the one reported. The creation workload is too noisy to resolve a few percent, so DT-8b measures creation with rows.

## Decisions for you

1. **The core and DOM change.** Add the development-only hook at the sites in [section 1.4](../architecture/devtools.md#14-instrumented-sites): 0 production bytes in every package, proven by a hash comparison of every production file against the base build on each change, a permanent test that no production bundle contains the hook's name, and the size checks. Development bundles grow by an estimated 2–3 KB (core) and 1–2 KB (DOM) unminified. This is the change to core that plan.md says is raised before it is added; DT-8b cannot start without it.
2. **The default level and the cost budgets.** I recommend recording from page load whenever the extension is enabled for the site (the installed level), so the panel can open at any moment without a reload, with these budgets measured in DT-8b: detached within the spreads of base development (median ratio at most 1.02); installed at most **1.10×** base development on row creation at 1,000 and 10,000 rows; connected and recording reported without a budget, with the panel responsive at 10,000 rows. If the installed level is over budget, the fallback is record-on-open: nothing recorded until a panel first connects, and "Reload and inspect" for a page already running.
3. **"Read" is not an event.** plan.md lists read among the hook's events. The design gets the same information from the dependency edges and, at each run, the sources whose version changed, and leaves the read path without even a flag check. I recommend accepting this change to the plan's wording.
4. **Package layout and publishing.** `packages/devtools` as `@benosjs/devtools` (the hook, the agent, the protocol types, a test transport) and `packages/devtools-extension` (the extension), both **private** in this track: the agent is bundled into the extension, and npm still has 13 Benos packages. The hook's global name and interface are documented as internal, not a supported API for third parties. The alternative is to publish `@benosjs/devtools` as a 14th package now, which makes its exports public API.
5. **The compiler's development output.** I recommend both: (a) locations: `loc` on every binding and template slot, and a module-local `__benos_loc` wrapper that records where each component is used; (b) labels: after `const count = signal(0)` and the other Benos factories, a call that names the node `count` for the panel. Production output does not change. (b) is the more visible change, since it adds a statement after each such declaration in development output; without it, unnamed state shows as `signal#14` unless the app passes `name`.
6. **Where the extension runs.** I recommend local development hosts only by default (`localhost`, `127.0.0.1`, `[::1]`, `*.localhost`, any port), with other origins enabled one at a time from the panel through an optional permission. The alternative is all sites, as React DevTools does, which brings the broad "read and change all your data" warning and a slower store review.
7. **How the agent reaches the page.** I recommend injecting it on the first panel connection, so pages nobody inspects carry only the hook. The alternative is to bundle it into the always-on content script, which is simpler but parses it on every matched page.
8. **The panel is a Benos application**, compiled with `@benosjs/vite`. I recommend it for dogfooding; the alternative is plain DOM.
9. **Explicit actions.** Editing a signal (user signals only, a JSON value or `undefined`, with a confirmation), evaluating a stale computed, invoking a getter, and module actions such as refetching or invalidating a query. Nothing else in the panel writes to the page. Please confirm this list.
10. **Firefox testing.** Playwright cannot load extensions in Firefox. I propose testing the agent and the panel in Chromium, Firefox, and WebKit through an in-process transport, the extension in Chromium through Playwright, and the extension in Firefox with `web-ext lint` in CI plus a recorded manual smoke run at 8f.
11. **Minimum browsers: Chrome 121 and Firefox 128**, the floors for MAIN-world content scripts and one manifest serving both browsers. They are confirmed against real builds in DT-8c.

## Open questions

- **The installed level's real cost** at 10,000 rows. The spike measured empty calls; DT-8b measures the hook's actual recording, which decides decision 2's fallback.
- **Resolving write sites.** The agent reads the inline source map of the one module a stack frame points to, from the page's own origin, when the user expands that frame. In Chrome, `devtools.inspectedWindow.getResources()` can read what the page already loaded without a request, but Firefox does not support it. DT-8d picks one or both.
- **Jumping to a component's definition in Firefox.** Chrome's `inspect(fn)` in `inspectedWindow.eval` opens a function in the Sources panel; Firefox's support for it is checked in DT-8c. Without it, Firefox shows the `loc` text only.
- **The release.** A release carrying the hook and the compiler's new development output is a minor version (0.8.0) by the project's pattern; that is decided at 8f with the rest of the release.

## Checks run

- `pnpm install` and `pnpm build` in the new checkout; `pnpm size` matches the 0.7.2 release numbers.
- The spike: build, SHA-256 of all 26 production files against the base, `pnpm size`, the development-mode benchmark above (7 rounds, then 15), then the sources reverted with `git checkout` and the base rebuilt, whose production hashes again matched.
- Prettier on the three new documents. No tests ran: no code changed.

## Next

On approval, with the decisions above: DT-8b. Build the hook in core and DOM, the compiler's development output as decided, `@benosjs/devtools` with the agent, the production proof script, and the development-mode measurements against the approved budgets. Stop at `dt-8b.md` before any panel work.

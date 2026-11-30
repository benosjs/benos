# Benos final version: the plan to lead every comparison

**Status:** direction approved on 2026-11-29 ("lets start with the phases"). Phase 9 is underway: its brief is [measure-plan.md](./measure-plan.md). Each later phase still needs its own approval. Once a phase is approved, it gets its own brief (`docs/<track>-plan.md`) and checkpoints, the same way Phases 7 and 8 did. When this plan and [plan.md](./plan.md) disagree, plan.md wins until this plan is merged into it.

**Goal:** Benos 1.0 leads Solid, Svelte, Vue, and React on every axis people use to choose a framework:

- client speed
- server speed
- memory
- bundle size
- features
- developer tooling
- stability
- documentation
- ecosystem

## 0. What "better in every way" has to mean

The goal is only useful if every part of it can be checked. This plan therefore turns it into a **scorecard** (section 2). Each dimension has a measured number today, a target, and the phase that owns it. A dimension counts as "won" only when the target holds under the standard measurement rules in section 3, against the **current** version of every competitor on the day it is measured.

Three things to be honest about from the start:

1. **Competitors move.** Solid 2.0 became Solid's `latest` release on 2026-11-17 and has never been measured against Benos. Every target below is relative to the best competitor on the day of measurement, not to the numbers recorded in November.
2. **Some axes pull against each other.** For example, Phase 7 made rows faster but grew core + DOM by 339 bytes. The way to get both speed and size is to have the compiler remove what an app doesn't use. Where a phase can't have both, it reports the trade-off and you decide (the existing rule for size caps).
3. **Adoption can't be engineered.** Downloads, contributors, and third-party libraries are outcomes. Phase 17 works on what drives them, and tracks leading indicators instead of promising results.

## 1. Where Benos starts (2026-11-29)

These figures come from the comparison report `reports/benos-vs-frameworks-2026-11-29.pdf` (in the Benos folder, outside this repository) and the result files it cites. Pinned competitor versions: Solid 1.9.15, Svelte 5.57.1, Vue 3.5.43, React 19.3.0.

| Area                     | Benos today                                                     | Best competitor                   | Source and date                                                       |
| ------------------------ | --------------------------------------------------------------- | --------------------------------- | --------------------------------------------------------------------- |
| Row operations (geomean) | 1.21× Solid                                                     | Solid 1.00×; Svelte 1.20×         | `release-0.7.2-frameworks-2026-11-07.json`                            |
| Create / replace 1k rows | 1.35× / 1.27× Solid (slowest of the five)                       | Solid                             | same                                                                  |
| Clear rows               | 1.47× Solid                                                     | Solid                             | same                                                                  |
| Partial update           | **0.93× Solid (fastest of the five)**                           | Benos                             | same                                                                  |
| Sortable table mount     | 1.60–1.67× Solid                                                | Solid                             | `release-0.7.2-sort-check-r{1,2}-2026-11-07.json`                     |
| Sortable table sort      | 1.08–1.10× Solid                                                | Solid                             | same                                                                  |
| Retained memory per row  | 67.5 objects vs Solid's 26.5 (2.5×)                             | Solid                             | `benchmarks/README.md`, Phase 7 (2026-11-05)                          |
| GC, create 10k rows      | ~100 ms vs Solid's 39 ms                                        | Solid                             | same                                                                  |
| Server `renderToString`  | 17–23× Solid (1k rows); HTML 2× the size                        | Solid                             | `docs/ssr-findings.md` (2026-10-31)                                   |
| Signals kernel           | 1.06–1.80× Preact; faster than Solid's core on 4 of 5 workloads | Preact Signals, Alien Signals     | `benchmarks/README.md` guard (2026-11-05) and kernel run (2026-09-30) |
| JFB app bundle (gzip)    | 12,559 B (1.96× Solid)                                          | Solid 6,413 B                     | built 2026-11-29                                                      |
| Core + DOM (gzip)        | 11,854 B                                                        | —                                 | `pnpm size`, 2026-11-29                                               |
| Meta-framework           | none                                                            | Next, SvelteKit, Nuxt, SolidStart | `docs/ssr-findings.md`                                                |
| Devtools                 | Phase 8 at DT-8c, unreleased                                    | React DevTools, Vue DevTools      | `benos-devtools` branch                                               |
| Ecosystem                | one maintainer, 13 packages                                     | React                             | —                                                                     |

Where Benos is already ahead or close:

- partial updates
- select, swap, and remove (beats Svelte, Vue, and React)
- create 10k rows (beats React by about 40%)
- the reactive kernel (beats Solid's core on 4 of 5 workloads)
- bundle size (beats Svelte, Vue, and React)
- first-party router, query, forms, async, and streaming, where the others rely on third-party libraries

## 2. The scorecard: targets for 1.0

"Fastest competitor" means the best result among the current releases of Solid, Svelte, Vue, and React, measured in the same interleaved rounds. "≤ 1.00×" means Benos's median is at or below that competitor's median, and its spread overlaps or beats theirs.

| #   | Dimension                                                        | Today                     | 1.0 target                                                       | Phase  |
| --- | ---------------------------------------------------------------- | ------------------------- | ---------------------------------------------------------------- | ------ |
| S1  | JFB row operations, geomean                                      | 1.21× Solid 1.9           | ≤ 1.00× fastest competitor                                       | 11     |
| S2  | Every one of the nine row operations                             | 0.93–1.47×                | ≤ 1.05× fastest competitor on each                               | 11     |
| S3  | JFB memory cases (ready, run 1k, run 10k, replace, clear)        | not measured              | ≤ 1.00× fastest competitor                                       | 9, 11  |
| S4  | JFB startup (Lighthouse: time to interactive, total byte weight) | not measured              | ≤ 1.00× fastest competitor                                       | 9, 12  |
| S5  | Sortable table mount and sort                                    | 1.60× / 1.08× Solid       | ≤ 1.00× Solid; also beat Svelte, Vue, React tables               | 11     |
| S6  | Retained objects per row                                         | 2.5× Solid                | ≤ 1.0× Solid                                                     | 11     |
| S7  | Server `renderToString`, 1k and 5k rows                          | 17–23× Solid              | ≤ 1.00× fastest competitor                                       | 10     |
| S8  | Server HTML size                                                 | 2× Solid                  | ≤ 1.10× smallest competitor                                      | 10     |
| S9  | Streaming: first byte, and requests per second under load        | Benos only                | ≤ 1.00× fastest meta-framework on the same page                  | 10, 13 |
| S10 | Hydration time and JS shipped for a content page                 | 1.8 ms claim (Chromium)   | ≤ 1.00× best; zero JS for static parts (islands)                 | 10, 13 |
| S11 | Signals kernel                                                   | 1.06–1.80× Preact         | ≤ 1.00× Preact and Alien on all five workloads                   | 11     |
| S12 | JFB app bundle (gzip)                                            | 1.96× Solid               | ≤ 1.00× Solid                                                    | 12     |
| S13 | Hello-world bundle (gzip)                                        | not measured              | ≤ smallest competitor                                            | 12     |
| S14 | Meta-framework features                                          | none                      | matches SvelteKit and SolidStart on the checklist in Phase 13    | 13     |
| S15 | Devtools                                                         | unreleased                | matches React and Vue DevTools; adds "why did this update"       | 8, 15  |
| S16 | Type safety end to end (route → loader → query → form → action)  | partial (flagship sketch) | no string keys anywhere; `tsc` catches every broken link         | 13, 15 |
| S17 | UI components                                                    | 19                        | ≥ shadcn/ui's catalog, accessible in three engines               | 14     |
| S18 | Interop and migration                                            | migration guide only      | run React components inside Benos; codemods from React and Solid | 16     |
| S19 | Stability                                                        | 0.x                       | 1.0 semver promise, LTS policy, deprecation windows              | 18     |
| S20 | Ecosystem indicators                                             | baseline                  | tracked quarterly; see Phase 17                                  | 17     |

## 3. Rules for every phase

These are the rules Phases 7 and 8 already ran under, now applied to the whole plan:

- **One brief per phase, one checkpoint per step, a stop for approval at every step.** The next checkpoint records your exact words. Nothing is merged, tagged, published, or pushed without your explicit go-ahead. Commits and pull requests carry no AI attribution lines.
- **Measurement protocol:**
  - production builds, interleaved rounds with the framework order rotated, median plus [min–max] for every row
  - two warmups and at least seven measured rounds
  - start only when the machine is quiet: one-minute load average below 3, nothing else above half a core, no stray Chrome renderers, and ports 4173–4175 free
  - builds measured in different sessions are never compared; re-run them in the same rounds
- **Competitors at their current versions**, upgraded at the start of each performance phase and recorded in every result file.
- **No public API change and no change to the guarantees in `docs/architecture/`** without raising it first. Server output, markers, and hydration stay byte-for-byte compatible unless a phase's approved design changes them, in which case every SSR and streaming suite is updated in the same step.
- **Size caps:** any increase is proposed with its byte cost, its measured gain, and the alternative considered. You decide.
- **Kernel guard** stays within 2× Preact at every step, and Phase 11 tightens it.
- **Development-only code** uses the build-time `process.env.NODE_ENV !== 'production'` form, and the production-unchanged proof from Phase 8 runs on every phase that touches core or DOM.
- **Honest outcomes.** A target that can't be reached without breaking a rule is reported as missed, with what it would take, as Phase 7 did.

## 4. Phases

Phase 8 (devtools) is in progress. This plan starts at Phase 9 and keeps plan.md's numbering.

```
Phase 8  Devtools (in progress) ─────────────┐
Phase 9  Measure against current versions ───┼──> Phase 11 Compiled components (needs 8 merged: same core/DOM files)
Phase 10 Server rendering at Solid's speed ──┼──> Phase 13 Benos Start (meta-framework)
                                             └──> Phase 12 Size
Phase 14 Blocks & UI   Phase 15 Developer experience   Phase 16 Interop & migration
Phase 17 Ecosystem (runs alongside from Phase 9 on)    Phase 18 1.0
```

Phase 9 can start now: it only touches benchmarks. Phase 10 mostly touches `@benosjs/server` and the compiler's server output, so it can run alongside Phase 8. Phase 11 waits for Phase 8 to merge, because both change core and DOM.

---

### Phase 8 — Devtools (in progress, unchanged)

Finish 8c–8f as written in [plan.md](./plan.md#phase-8--benos-devtools--planned). DT-8c (59c5071) is waiting for your approval. Its exit criteria stay as written. Phase 15 builds on them.

---

### Phase 9 — Measure against current versions

**Why first:** every later target is relative to current competitors, and the current Solid has never been measured. Without this phase, the other phases would be optimizing against an outdated baseline.

**Targets:** none to beat. This phase produces scorecard v1: every row in section 2 measured against current versions.

**Steps:**

- **9a — Upgrade and port the adapters.**
  - Svelte, Vue, and React at their latest versions.
  - Solid 2.x adapters for the JFB app, the sortable table, the SSR page, and the kernel comparison. They use Solid 2's own stable toolchain (`@solidjs/web` 2.0.4, `@solidjs/vite-plugin` 3.0.1, `@solidjs/compiler` 2.0.3), and the SSR page is compiled by Solid's server compiler instead of being hand-lowered.
  - Solid 1.9.x stays as a second column for one release, so the jump between Solid versions is visible.
- **9b — Fill the gaps in the benchmark set.**
  - Sortable-table adapters for Svelte, Vue, and React.
  - Server benchmarks for all four: Svelte `render`, Vue `renderToString`, React `renderToString` and `renderToPipeableStream`, Solid `renderToString` and `renderToStream`, all on the same page as `bench:ssr`.
  - A hydration benchmark.
  - The JFB memory and startup cases.
- **9c — The official driver.** Run krausest's js-framework-benchmark driver with a Benos entry, so the numbers are comparable to the public leaderboard. Prepare the upstream pull request; submitting it is your step.
- **9d — Scorecard v1.** One table in `benchmarks/README.md` with every scorecard row, its source file, date, and versions, plus a regenerated PDF report (`reports/build-report.mjs`).

**Exit:** every row in section 2 has a current number with its source. The phases below may re-rank their candidates based on it.

---

### Phase 10 — Server rendering at Solid's speed

**Gap:** 17–23× slower than Solid's `renderToString`, with HTML twice the size. This is Benos's largest gap.

**Cause** (from `docs/ssr-findings.md`): Benos renders on the server through the client's reactive machinery. Every dynamic position creates an owner, a slot, an effect, and marker nodes, and only then is the tree serialized. Solid's compiler emits string-concatenating templates.

**Targets:**

| Workload                        | Today             | Target                                                       |
| ------------------------------- | ----------------- | ------------------------------------------------------------ |
| `renderToString`, 1k rows       | 17–23× Solid      | ≤ 1.00× fastest competitor                                   |
| `renderToString`, 5k rows       | 36–42 ms (~40×)   | ≤ 1.00× fastest competitor                                   |
| HTML size                       | 2× Solid          | ≤ 1.10× smallest competitor                                  |
| Streaming first byte, dashboard | 104 ms            | no regression; shell sent before loaders where status allows |
| Hydration claim                 | 1.8 ms (Chromium) | no regression                                                |

**Steps:**

- **10a — Attribution.** Profile the 1k and 5k pages and split the time into node allocation, owners and effects, serialization, markers, and GC (29% of the 5k profile in 0.6.0).
- **10b — Design: a server output mode for the compiler.**
  - One analysis, two outputs. The server output is string templates, with holes only for dynamic values.
  - Static subtrees become constant strings. Suspense boundaries and resources are the only places that keep reactive owners.
  - Write it into `docs/architecture/ssr.md`, covering the byte compatibility of markers and the hydration claim.
- **10c — Shorter markers.**
  - Drop the text marker (the open RP-7c-1 decision) and use compact item markers.
  - Encode positions so hydration can find a node without wrapping every dynamic text.
  - Target: HTML within 10% of Solid's.
- **10d — Eager serialization while streaming.** Write settled subtrees to the stream as strings as they finish, rather than building nodes first. This is the roadmap item in [roadmap.md](./roadmap.md).
- **10e — Verification.** Interleaved benchmarks against all four servers from Phase 9, the full SSR, streaming, and hydration suites in three browsers, the dashboard SSR suite, and a pull request.

**Risks:** the client and server outputs drift apart. The mitigation is one analysis feeding both outputs, plus a parity test suite that renders every fixture both ways and compares the hydrated DOM.

---

### Phase 11 — Compiled components: rows, tables, and the kernel

**Gap:**

- create and replace 1k rows: 1.35× and 1.27× Solid
- create 10k: 1.29×; append: 1.17×; clear: 1.47×
- table mount: about 1.6×
- retained objects per row: 2.5× Solid's
- kernel: up to 1.80× Preact

**Cause** (from [RP-7d](./checkpoints/rp-7d.md)): each row creates records Solid never makes:

- a component descriptor and a copy of its props
- the list entry and its accessor closures
- a template instance's values array and binding records

Small increments are used up (about 1% each). The redesign is to compile a component's template and bindings together, so a row needs none of these records.

**Targets:**

| Workload                                           | Today             | Target                                         |
| -------------------------------------------------- | ----------------- | ---------------------------------------------- |
| Create 1k / replace 1k / create 10k / append 1k    | 1.17–1.35×        | ≤ 1.00× fastest competitor                     |
| Clear rows                                         | 1.47×             | ≤ 1.00× fastest competitor                     |
| Update, select, swap, remove                       | 0.93–1.28×        | ≤ 1.00× fastest competitor on each             |
| Sortable table mount / sort                        | 1.60× / 1.08×     | ≤ 1.00× Solid, and ahead of Svelte, Vue, React |
| Retained objects / arrays / closures per row       | 67.5 total        | ≤ Solid's                                      |
| GC, create 10k and table mount 10k                 | ~100 / ~200 ms    | ≤ Solid's                                      |
| Kernel: reads, chain, fanout, switch, equal writes | 1.06–1.80× Preact | ≤ 1.00× Preact and Alien                       |

**Steps:**

- **11a — Baseline.** Re-run the 7a attribution on the post-Phase-8 build against Solid 2 (from Phase 9), across all nine operations and the table, with per-category time and retained allocations.
- **11b — Design: compiled components.** Write it into `docs/architecture/performance.md`. Candidates to evaluate, not conclusions:
  - The compiler inlines a component's template and bindings at its call site inside `<For>`. Props become direct reads and need no descriptor or copy.
  - `<For>` rows hold item and index in fields read by compiled code, with no accessor closures. Fuse the ForEntry and DomRange records (0.3.0 candidate 6).
  - Binding records are replaced by compiled update functions that close over DOM nodes.
  - Owners are created only for rows that register cleanups, context, or error boundaries.
  - Phase 7 candidates 6 and 7: computations linked into their owner without a `Set`, and no disposer closure for internal effects. These need a decision about the core size cap.
  - Kernel: dependency links without per-edge objects for small dependency counts, and one effect tier where semantics allow.
- **11c — Implement in increments.** One approved change at a time, each with the full measurement set, its byte cost, and its allocation change. Keep only measured, repeatable gains.
- **11d — Verification.** Three browsers, three operating systems, the SSR and hydration parity suite from Phase 10, the kernel guard tightened to ≤ 1.25× Preact, `benchmarks/README.md` updated against all four frameworks, and a pull request.

**Rules specific to this phase:**

- Run-once component semantics, ownership, and disposal order stay as documented.
- Anything that changes when user code runs is raised before it is built.
- `optimization: 'none'` and `'safe'` keep identical behavior.

---

### Phase 12 — Smallest bundle

**Gap:** the JFB app is 12,559 B gzip, against Solid's 6,413 B. Phase 7 and the 0.7.2 fixes added about 1.3 KB of code paths the app no longer sheds.

**Targets:**

- JFB app ≤ Solid's size.
- Hello world ≤ the smallest competitor.
- Core + DOM cap lowered back below 11,520 B.
- Full client stack (core, DOM, async, router, query, forms) below 25,200 B, measured for the same app built with each competitor's equivalent libraries.

**Steps:**

- **12a — Attribution.** For each app (hello world, JFB, dashboard, gallery), work out which bytes belong to which feature, and which of those features the app actually uses.
- **12b — Design: the compiler decides what ships.**
  - Feature flags the compiler sets from what the app actually uses: portals, error boundaries, delegated events, hydration paths, live ranges.
  - Split DOM entry points so tree-shaking can drop whole subsystems.
  - Smaller identifiers for internal properties in production builds.
  - Compiled output that reuses one helper per shape instead of per site.
- **12c — Implement and measure.** Every change reports its byte change per app and confirms that no speed result from Phase 11 regresses.
- **12d — Verification**, the size table in `benchmarks/README.md`, and a pull request.

**Conflict rule:** when a byte saving costs speed (or the reverse), the step reports both numbers and you choose. The default leans toward speed for the runtime and toward size for unused features.

---

### Phase 13 — Benos Start: the meta-framework

**Gap:** no file-based routing, `<head>` management, server actions, event replay before hydration, deployment adapters, or `--ssr` starter. Next, SvelteKit, Nuxt, and SolidStart all have these.

**Benos's advantage to build on:**

- The router, query, forms, and streaming are first-party and already typed end to end.
- The status line is resolved before streaming, so 404s and redirects keep their HTTP meaning.
- Data crosses the wire only through codecs you declare.

**Feature checklist (target: everything SvelteKit and SolidStart have, plus the extras marked ★):**

| Feature                                               | Today            | Target                                                                     |
| ----------------------------------------------------- | ---------------- | -------------------------------------------------------------------------- |
| File-based routes, layouts, error and not-found pages | code routes only | file routes generated into today's typed routes                            |
| `<head>` and metadata, streamed                       | none             | per-route head, deduplicated, streamed                                     |
| Server functions and form actions                     | none             | typed server functions; progressively enhanced forms with `@benosjs/forms` |
| Event replay before hydration                         | none             | capture and replay clicks and inputs                                       |
| ★ Islands / partial hydration                         | none             | static subtrees ship zero JS (builds on Phase 10's server output)          |
| ★ End-to-end types                                    | partial          | route → loader → query → form → action with no string keys                 |
| Static export and incremental regeneration            | none             | per-route `prerender` and `revalidate`                                     |
| Adapters                                              | Node handler     | Node, Bun, Deno, Cloudflare, Vercel, Netlify, static                       |
| Middleware, cookies, sessions, CSRF                   | none             | first-party, secure by default                                             |
| Images, fonts, environment variables                  | none             | Vite-based helpers                                                         |
| `create-benos --ssr` / `--start`                      | none             | starter with tests, lint, and deployment                                   |

**Steps:**

- **13a** — Design (`docs/architecture/start.md`).
- **13b** — File routes and head management.
- **13c** — Server functions and actions.
- **13d** — Islands and event replay.
- **13e** — Adapters and static export.
- **13f** — Starter, documentation, and the dashboard rebuilt on Benos Start.
- **13g** — Benchmarks against SvelteKit, SolidStart, Nuxt, and Next on the same app (first byte, requests per second, JS shipped, Lighthouse), then a pull request.

---

### Phase 14 — Blocks and UI

**Gap:** 19 registry components, against shadcn/ui's much larger catalog. Blocks are not built yet.

**Targets:**

- Component catalog at least equal to shadcn/ui's.
- Blocks for authentication, dashboards, settings, data tables, marketing pages, and checkout.
- A virtualized data grid that beats TanStack Table + Virtual in the same benchmark.
- Charts.
- Every component accessible in Chromium, Firefox, and WebKit, with RTL and dark mode.

**Steps:**

- **14a** — Gap list against shadcn/ui and the most-used community kits.
- **14b** — Components, in batches of five to eight, same as the U4 batches.
- **14c** — The data grid with virtualization, benchmarked against TanStack.
- **14d** — Blocks built on the router, forms, and Benos Start.
- **14e** — Gallery, documentation, and a registry release.

---

### Phase 15 — Developer experience beyond the others

**Builds on Phase 8.** React DevTools shows component re-renders. Benos can show something no other framework's devtools show: the exact chain from a DOM change back to the signal write and its source line.

**Targets:**

- **Devtools:** time-travel through recorded writes, a performance profiler per computation, leak detection (effects outliving their owners), and panels for router, query, forms, async, SSR, and Benos Start.
- **Editor:** a VS Code extension and TypeScript plugin that flag destructured props, missing keys, and reads outside tracking as you type, with quick fixes.
- **Errors:** an overlay with source-mapped component stacks, plus a link from each diagnostic to its documentation page.
- **HMR** that preserves signal state across edits.
- **Testing:** `@benosjs/testing` with render, events, async helpers, and fake timers for resources.
- **Documentation:** an interactive tutorial and a playground, plus `llms.txt` and versioned documentation.

**Steps:**

- **15a** — Design.
- **15b** — Devtools recorder and profiler.
- **15c** — Editor tooling.
- **15d** — HMR state preservation.
- **15e** — Testing library.
- **15f** — Tutorial and playground.
- **15g** — Validation on the dashboard and the flagship app, recorded in `docs/dx-findings.md`.

---

### Phase 16 — Interop and migration

**Why:** the biggest barrier to adoption is the code people already have.

**Targets:**

- Render React components inside Benos (and Benos inside React), with event and context bridging.
- Custom-element output for any Benos component.
- Codemods from React and Solid that convert most components without manual edits, measured on open-source apps.
- Migration guides for Vue and Svelte.

**Steps:**

- **16a** — Design (`docs/architecture/interop.md`).
- **16b** — React bridge.
- **16c** — Custom elements.
- **16d** — Codemods, measured on three real open-source apps per source framework.
- **16e** — Guides and pull request.

---

### Phase 17 — Ecosystem and adoption (runs alongside from Phase 9 on)

**What can be done:**

- **Showcase apps.** A RealWorld app, a Hacker News reader, the dashboard, and the flagship app, all deployed, with the source linked from the documentation.
- **Public evidence.** Submit to the official js-framework-benchmark (Phase 9c). Publish each phase's results with the raw data.
- **Governance.**
  - An RFC process.
  - A contribution guide with "good first issue" labelling.
  - A security policy with a reporting address.
  - Co-maintainers for each package, so the project no longer depends on one person.
- **Libraries and integrations.** Official integrations for the most common needs: auth providers, i18n, analytics, Tailwind, Storybook, Playwright, Vitest.
- **Community.** A discussion forum or chat, release posts, and talks.

**Leading indicators, tracked quarterly and not promised:**

- npm weekly downloads for `@benosjs/core`
- GitHub stars and contributors
- third-party packages depending on Benos
- open-issue response time
- documentation traffic

---

### Phase 18 — Benos 1.0

**Entry criteria:** scorecard rows S1–S16 met, or each miss explicitly accepted by you with its reason recorded. S17–S20 tracked.

**Steps:**

- **18a — API freeze.** Review every public export and deprecate what will not be kept.
- **18b — Stability policy.** Semver promise, LTS window, supported browsers and Node versions, deprecation timelines.
- **18c — Migration guide from 0.x**, with codemods for any renamed APIs.
- **18d — Final scorecard.**
  - Every row re-measured against the then-current versions of all four competitors in one session.
  - Published in `benchmarks/README.md` and as a PDF report.
- **18e — Release.** The usual flow: release pull request, tag, verification run, your approval of the `release` environment, npm checks, starter health, GitHub release, and a documentation pull request.

## 5. Order, effort, and what to decide now

| Order | Phase                  | Can start          | Size estimate                               |
| ----- | ---------------------- | ------------------ | ------------------------------------------- |
| 1     | 8 Devtools (finish)    | now (DT-8c review) | 3 steps left                                |
| 2     | 9 Measure              | now, in parallel   | small–medium (Solid 2 ports are most of it) |
| 3     | 10 Server rendering    | now, in parallel   | large: compiler server output               |
| 4     | 11 Compiled components | after 8 merges     | largest: compiler and DOM redesign          |
| 5     | 12 Size                | after 11           | medium                                      |
| 6     | 13 Benos Start         | after 10           | largest by surface area                     |
| 7     | 14, 15, 16             | after 13 starts    | medium each; can overlap                    |
| 8     | 17 Ecosystem           | alongside, from 9  | ongoing                                     |
| 9     | 18 1.0                 | when scorecard met | medium                                      |

**Decisions for you before anything starts** (the direction and Phase 9 were approved on 2026-11-29):

1. **Approve this plan as the direction**, or name the phases to drop or reorder. If approved, plan.md gets a short "Road to 1.0" section that points here.
2. **Phase 9 now?** It touches benchmarks only and needs a quiet machine. Solid 2's toolchain is stable, so there is no release candidate to wait for.
3. **Phase 10 alongside Phase 8?** They touch different packages. Phase 11 waits for Phase 8 either way.
4. **Size-cap stance for Phases 11 and 12:** lean toward speed for the runtime and toward size for unused features (the default above), or set a hard byte ceiling.

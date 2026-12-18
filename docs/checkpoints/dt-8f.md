# DT-8f — Validation and release preparation

**Status:** built under the user's authorization of 2026-12-11 to finish the plan without further stops: "keep going until you finish our plan for benos merge whenever needed and after finishing do a final release". Finished on 2026-12-17: `origin/main` (Phase 10 server rendering with hydration protocol 2, Phase 17 governance) is merged into the branch, the branch is pushed, and a pull request is open against `main`; it is not merged here.

## Delivered

- **Validation on the dashboard**: `scripts/devtools-session.mjs` loads the unpacked extension in Chromium, opens the dashboard's dev server, reloads once with bindings recorded from load, records a session of ordinary use (projects, a project page with an edit, the 5,000-row records table filtered, sorted, and reversed, settings, back to the overview), and reads the report, the slowest flushes with their chains, the warned flushes, and every module panel. What it found, and what changed because of it, is [devtools-findings.md](../devtools-findings.md).
- **Fixes from the findings**: three, each tested (details in the findings):
  - The recorder describes a flush's writes, its runs of 0.5 ms or longer, and every run of a flush with at most 500 runs when the flush ends, so rows disposed later keep their names in the report and the chains (`packages/devtools/src/recorder.ts`).
  - Development builds of the router name the router's signals and each match's params, search, and data signals (`router.location`, `router.params /projects/:id`, …), so a navigation's trigger is no longer `signal#12 written` (`packages/router/src/index.ts`, behind the router's existing `devtoolsBuild && devtools` guard; production bundles unchanged). Test: `module-router.test.ts`, "names the router's own signals in recorded triggers".
  - A write from a render effect is reported only when the written signal already has subscribers. Opening a project page created the activity query's entry during render and set its state signals before anything read them, which raised three false warnings. Tests: `recorder.test.ts`, the existing render-write case (now with a reader) and "does not warn when a render effect writes a signal nothing reads".
- **Documentation**: [devtools.md](../devtools.md), the user guide (install, every panel, limits, privacy); the extension README's store-submission section (permissions, data use, source code, the `innerHTML` lint warning, the manual check); [architecture/devtools.md](../architecture/devtools.md) updated through 6.4; [plan.md](../plan.md) and [devtools-plan.md](../devtools-plan.md) statuses; CHANGELOG entries under 0.8.1.
- **Store packages**: `node packages/devtools-extension/scripts/build.mjs` writes `benos-devtools-chrome-0.8.1.zip` and `benos-devtools-firefox-0.8.1.zip`. The private `@benosjs/devtools` and `@benosjs/devtools-extension` packages move to 0.8.1 with the other packages, so the extension's version matches the release it ships with.

## Checks run on the final branch

Run on 2026-12-17 on the branch after merging `origin/main` at `24fb2c8` (Phase 10 server rendering with hydration protocol 2, and Phase 17 governance; the only conflict was the Phase 8/Phase 10 sections of `docs/plan.md`, resolved by keeping both):

- `pnpm install` and `pnpm build`: clean.
- `pnpm lint` (ESLint and Prettier) and `pnpm typecheck:types` (including the extension's typecheck): clean.
- `pnpm test`: **1,128 tests in 96 files pass**, including the packed consumer project.
- `node scripts/check-production-unchanged.mjs origin/main`: **all 25 runtime production bundles are byte-identical to `24fb2c8`** (and, before the merge, to the phase's base `0510817`). The router's new names are development-only.
- `pnpm size`: unchanged from `main` (core 4,583; core + DOM 11,854; async 2,084; query 3,744; forms 2,888; router 6,899; hydrate 4,048; server 8,906).
- Browser suites, Chromium (Playwright 1.63): **193 passed**, the whole suite, including the devtools agent and extension specs on the dashboard and the hydration fixture after the protocol 2 merge.
- Browser suites, Firefox and WebKit, for the devtools agent, devtools extension, hydrate, stream, and dashboard specs: **50 passed, 18 skipped** (the extension specs, which run only in Chromium).
- The dashboard session (`scripts/devtools-session.mjs`) on the fixed branch: 34 flushes, 0 dropped records, 0 render-write warnings (3 before the fix), every navigation's trigger named; see [devtools-findings.md](../devtools-findings.md).
- After `main` gained the Vite 8.4.4 bump (`712ff1f`), it was merged too (no conflicts) and the checks were run again: build, lint, and typecheck clean; `pnpm test` 1,128 passed; the Chromium browser suite 193 passed; the 25 production bundles byte-identical to `712ff1f`.
- `node packages/devtools-extension/scripts/build.mjs`: `benos-devtools-chrome-0.8.1.zip` and `benos-devtools-firefox-0.8.1.zip`.

## Not verified

- **The panel inside real DevTools**, in Chrome and in Firefox: every panel is tested as the extension's own page, which reaches the inspected tab through the background exactly as DevTools does, but Playwright cannot open DevTools. The first manual load in Chrome and Firefox is the first step of the store submission checklist.
- **The extension in Firefox**: Playwright cannot load Firefox extensions. The agent runs in Firefox in the browser suites; `web-ext lint` passed at DT-8c and should be rerun on the final package (it needs `web-ext` from npm, which this step did not install).
- **Store submission** itself, which needs the maintainer's developer accounts.

## Decisions for you

1. **Store submission**: confirm the Firefox add-on id `devtools@benosjs.dev` (it cannot change after the first upload), then submit the two packages with the listing text in the extension README.
2. **`web-ext lint` in CI**: still recommended against as a dependency for one lint; run it by hand before each store upload.
3. **Recording cost**: recording is opt-in, and on the dashboard's slowest flush (recreating 5,000 rows, 16,004 runs) the recorder's own time was 114 ms on top of 234 ms, about 1.5×. Making it cheaper (fewer per-run kernel reads) is possible later.
4. **The layout's params on every navigation** (finding 4): the router sets a kept match's params to a new, equal object on every commit, so readers of a layout's params rerun on every navigation. Recommended: skip the write when the new params are shallow-equal to the current ones, in a later router change, since it changes production bytes (a few bytes in `@benosjs/router`, cap 7,168, now 6,899). Not done in this phase, whose rule is byte-identical production output.

# ST-13g — Benchmark, final checks, and the pull request

**Status:** Phase 13 step 13g, under the standing approval of 2026-12-11.
The pull request is opened for the parent session to merge; nothing is
published.

## Benchmark

`benchmarks/start/`: the same list page (1,000 rows from a server loader and
a counter) in Benos Start, SvelteKit 3.5.3, and SolidStart 2.2.5, each a
production build on its Node server; `pnpm bench:start`. Two warmups and
seven interleaved, rotated rounds. Loaded machine (load average 3.1 on 8
cores), so the ratios are indicative. Raw file:
`benchmarks/results/start-2026-12-17.json`; table in
[benchmarks/README.md](../../benchmarks/README.md#benos-start-against-sveltekit-and-solidstart-phase-13-2026-12-17).

| Framework   | First byte (ms)  | Requests/s    | HTML (gzip) | JS shipped (gzip) |
| ----------- | ---------------- | ------------- | ----------- | ----------------- |
| Benos Start | 1.49 [1.43–2.17] | 535 [464–558] | 14,991 B    | 25,213 B          |
| SvelteKit   | 1.42 [1.29–2.23] | 950 [783–977] | 13,858 B    | 36,081 B          |
| SolidStart  | 1.65 [1.27–1.72] | 783 [740–807] | 20,969 B    | 35,546 B          |

- **JS shipped:** Benos Start ships the least, 0.70× SvelteKit and 0.71×
  SolidStart.
- **First byte:** level (1.05× SvelteKit, 0.90× SolidStart).
- **Throughput: missed.** 0.56× SvelteKit and 0.68× SolidStart. The cost is
  the page render itself, the Phase 10 server renderer (scorecard S7, still
  4–6× the fastest `renderToString`, moved to Phase 11's compiler server
  output). Benos Start adds the data script and the head on top.
- **Not measured:** Next.js and Nuxt (not set up), Lighthouse (no Lighthouse
  runner in this environment). Recorded as follow-ups.

## Scorecard

- **S14 (meta-framework features):** every row of the Phase 13 checklist has
  a shipped, tested implementation: file routes with layouts, error and
  not-found pages; streamed, deduplicated head; typed server functions and
  progressively enhanced actions; event replay; islands; end-to-end types
  with no string keys; prerendering and revalidation; seven adapters;
  middleware, cookies, sessions, and CSRF on by default; images, fonts, and
  environment variables; `create-benos --ssr`. Gaps against SvelteKit and
  SolidStart are listed below.
- **S16 (types end to end):** route → loader → page → form → action has no
  string keys; `examples/start-demo/types/checks.tsx` proves the errors.
  Typed search params for file routes remain open.

## Checks

Run after merging `origin/main` (Phase 10's protocol 2, Phase 17's
governance docs, and the Vite 8.4.4 bump, which Benos Start's own manifests
now follow):

- `pnpm install`, `pnpm build`, `tsc -b`, `pnpm lint`, `pnpm typecheck:types`.
- `pnpm test`: 74 files, 825 passed, 1 skipped (the Bun adapter case; Bun is
  not installed here, the CI job "Server on Bun" has it). Benos Start's own
  share: 9 files and 57 tests in `packages/start/tests` (codec, cookies and
  sessions, matching and prerender paths, file routes and plugin
  transforms, head, replay, the handler, and the client hydrating the
  handler's pages), `tests/start-adapters.test.ts` (every adapter's build,
  run), and `tests/create-benos-ssr.test.ts` (packed packages, `--ssr`
  scaffold, install, build, typecheck, test, lint, served pages).
- `packages/create-benos` CLI tests: 18 passed.
- `examples/start-demo` browser suite (Chromium, under the shared lock):
  12 passed. The development server was also driven in Chromium (pages,
  islands, navigation, forms).
- `pnpm size` (start 3,410 / 3,584 B; client 3,436 / 3,584 B; islands
  926 / 1,024 B), `check:packed`, `check:public-imports`,
  `check:doc-examples`, `check:jsx-types`, `check:engines`,
  `registry:check`.
- The root browser suites were not rerun: this phase changes no code in
  core, DOM, router, server, or the compiler.

`check:engines` now skips `benchmarks/start/`: SolidStart 2 requires
Node 24, and the benchmark apps are standalone installs that Benos does not
ship.

## Follow-ups (not made here)

- **Router:** a URL navigation API (Benos Start wraps the history instead),
  and response statuses from loaders.
- **Hydrate:** a "claim complete" callback (Start uses the root's `onMount`).
- **Forms:** setting field issues from a server `fail()`.
- **Router status span:** in development the server logs that the router's
  live-region text changed during setup; it comes from the router, not
  Start.
- **Typed search params** for file routes.
- **Benchmarks:** Next.js and Nuxt, Lighthouse, and a quiet-machine rerun.
- **Dashboard on Benos Start** (see ST-13f).

## Open decisions for the owner

1. **First publish of `@benosjs/start`** is manual, and it then needs adding
   to the release workflow, the release-tag check, and the published-version
   check. `create-benos --ssr` depends on it being published.
2. **Rebuild the dashboard on Benos Start or keep both** (ST-13f).
   Recommended: keep the dashboard as the code-routes benchmark app; the
   start demo is the meta-framework example.
3. **Forms field mapping** (ST-13c). Recommended: `form.setIssues()` in a
   later phase.

# ST-13f — `create-benos --ssr`, documentation, and the demo app

**Status:** Phase 13 step 13f, under the standing approval of 2026-12-11.

## What changed

- **`create-benos --ssr`** scaffolds `packages/create-benos/template-ssr`: a
  Benos Start app with a layout, a notes page (server loader, `<Form>` action
  with a `fail()` path), a prerendered about page, `_404` and `_error`
  views, unit tests for the loader and action, ESLint and Prettier, and the
  Node adapter with comments on the others. `--ssr` with `--ui` is refused
  for now (the UI starter replaces a client-only `main.tsx`); the message
  says to run `benos init` afterwards.
- **Documentation:** `docs/start.md` (the guide), `packages/start/README.md`,
  and the architecture document's 13b–13e refinements.
- **`examples/start-demo`:** layouts, a nested projects section with a
  revalidated list and prerendered details, todos with three actions, server
  functions, middleware with a session, an island on the home page and an
  islands route, error and not-found views. `types/checks.tsx` holds
  compile-time checks that broken links, wrong params, unknown actions, and
  wrong data types are errors.

## Deviation

The brief's 13f line in Benos-final-version.md says "the dashboard rebuilt on
Benos Start". The dashboard is also the code-routes, client-rendered
benchmark app used by Phases 5–10 and its SSR suite; rebuilding it would
change those measurements. The start demo covers the same features
(layouts, loaders, forms, streaming, nested routes) instead, and the
dashboard stays as it is. Recorded as an open decision: rebuild the
dashboard on Benos Start in a later phase, or keep both.

## Tests

- `examples/start-demo/tests/start.spec.ts` (Playwright, Chromium, the built
  app on the Node adapter, port 4210): see ST-13g for the run.
- `tests/create-benos-ssr.test.ts`: packs every package, scaffolds with
  `--ssr`, installs the archives, runs `build`, `typecheck`, `test`, and
  `lint`, starts `node dist/server/index.js`, and checks a page, the
  prerendered page, and a form post.
- `packages/create-benos/tests/cli.test.mjs`: `--ssr` scaffold and the
  `--ssr --ui` refusal.

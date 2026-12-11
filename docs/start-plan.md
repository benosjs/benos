# Phase 13 brief — Benos Start

**Branch:** `feat/start`, cut from `origin/main` at `0510817`, in the
`benos-start` checkout.

**Approval:** the user authorized autonomous work on the road-to-1.0 plan
with "keep going until you finish our plan for benos merge whenever needed
and after finishing do a final release" (2026-12-11). Under that approval
this phase runs its steps back to back, writes a checkpoint per step, and
opens a pull request at the end. The pull request is merged by the parent
session, not by this one.

## Goal

Close scorecard row S14 ("Meta-framework features") as far as one phase can,
and move S16 ("Type safety end to end") forward: a new package,
`@benosjs/start`, that turns a folder of route files into a server-rendered,
streamed, hydrated Benos app with typed links, server loaders, form actions,
server functions, islands, static export, and deployment adapters. It is
built only on the public APIs of `@benosjs/server`, `@benosjs/dom/hydrate`,
`@benosjs/router`, `@benosjs/forms`, `@benosjs/query`, and `@benosjs/vite`.

The feature checklist is the one in
[Benos-final-version.md, Phase 13](./Benos-final-version.md#phase-13--benos-start-the-meta-framework).

## Constraints

- No change to `packages/core`, `packages/dom`, `packages/server`,
  `packages/compiler`, `packages/async`, or `packages/router`. Anything Benos
  Start needs from them is written down as a follow-up and worked around in
  `@benosjs/start`.
- No public API change elsewhere; server output and hydration markers are
  whatever `@benosjs/server` produces (Phase 10's protocol 2 once PR #50
  merges). Benos Start never parses or rewrites those markers.
- `@benosjs/start` is not added to the release workflow, the release-tag
  check, or the published-version check: a new npm package needs a manual
  first publish, which happens at release time.
- Browser suites in the root Playwright config use ports 4173–4175 and a
  shared lock. Benos Start's own servers use ports 4200–4299.
- Honest outcomes: an item that can't be built and tested well in this phase
  is left out and listed in the final checkpoint.

## Steps

| Step | Delivers                                                                                                                                             | Checkpoint     |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| 13a  | Design in `docs/architecture/start.md`                                                                                                               | `st-13a.md`    |
| 13b  | Package skeleton, Vite plugin, file routes → typed routes, `.benos/routes.d.ts`, server handler, client entry, `<Head>` and route `head`             | `st-13b.md`    |
| 13c  | Server loaders over a data endpoint, `*.server.ts` server functions, route `actions` and `<Form>`, middleware, cookies, sessions, CSRF, environment  | `st-13c.md`    |
| 13d  | Event replay before hydration, `island()` and islands routes                                                                                         | `st-13d.md`    |
| 13e  | Adapters (Node, Bun, Deno, Cloudflare, Vercel, Netlify, static), `prerender`, `revalidate`, `<Image>` and font preload                               | `st-13e.md`    |
| 13f  | `create-benos --ssr` starter, `docs/start.md`, `examples/start-demo` with browser tests                                                              | `st-13f.md`    |
| 13g  | Benchmark against SvelteKit and SolidStart (Next and Nuxt if feasible) on one list page, final checks, pull request                                  | `st-13g.md`    |

Each step is one commit with its checkpoint. Tests land with the code they
cover.

## Verification before the pull request

`pnpm build`, `pnpm test`, `pnpm typecheck:types`, `pnpm check:public-imports`,
`pnpm check:packed`, `pnpm check:doc-examples`, `pnpm lint`, `pnpm size`,
`tsc -b`, the root browser suites (under the shared lock), and the
start-demo browser suite. When PR #50 has merged, the branch is rebased onto
`origin/main` before these run.

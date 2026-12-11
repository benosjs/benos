# Phase 16 brief — Interop and migration

**Branch:** `feat/interop`, cut from `origin/main` at 0510817.
**Approval:** the user authorized autonomous work on the road-to-1.0 plan on
2026-12-11: "keep going until you finish our plan for benos merge whenever
needed and after finishing do a final release". Under that approval each
step below is committed with its checkpoint without stopping; the pull
request is opened against `main` and merged by the parent session, not here.

## Why

From [Benos-final-version.md](./Benos-final-version.md#phase-16--interop-and-migration):
the biggest barrier to adoption is the code people already have. Phase 16
lets that code run next to Benos, and gives tools and guides to move it.

## Targets

- Render React components inside Benos and Benos components inside React,
  with event and context bridging.
- Custom-element output for any Benos component.
- Codemods from React and Solid that convert most components without manual
  edits, measured on open-source apps.
- Migration guides for Vue and Svelte.

## Steps

| Step | Delivers                                                                                                                                                                                                                | Checkpoint                       |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| 16a  | `docs/architecture/interop.md`: both bridge directions, props as signals, children, events, context in both directions, SSR, custom elements, and the framework hooks a later phase could add.                          | `docs/checkpoints/io-16a.md`     |
| 16b  | `@benosjs/react`: `fromReact` (React inside Benos), `toReact` (Benos inside React), `bridgeContext`; React and react-dom as peer dependencies; Vitest + happy-dom tests; README; size reported.                         | `docs/checkpoints/io-16b.md`     |
| 16c  | `@benosjs/elements`: `defineElement(name, Component, { props, shadow, styles })` with attribute and property reflection, upgrade of early properties, and cleanup on disconnect; Playwright tests in all three engines. | `docs/checkpoints/io-16c.md`     |
| 16d  | `@benosjs/codemod`: a CLI over a Babel 8 AST transform, `react` and `solid` modes, with a per-component report; conversion rates measured on three open-source apps per source framework.                               | `docs/checkpoints/io-16d.md`     |
| 16e  | Vue and Svelte guides, the React guide updated for the bridge and codemod, CHANGELOG, and wiring of the three packages into build, size, public imports, packed metadata, release lists and the release workflow.       | `docs/checkpoints/io-16e.md`, PR |

## Constraints

- `packages/core`, `packages/dom`, `packages/server`, `packages/compiler` and
  `packages/vite` are not modified; other sessions are changing them. The
  bridge uses the same private hooks `@benosjs/async` and `@benosjs/router`
  already use (`@benosjs/core/internal`, `@benosjs/dom/internal`). Anything
  that would need a new framework hook is designed in interop.md and listed
  as a follow-up.
- No public API change to existing packages. The three new packages are
  additive and ship at the monorepo's current version, 0.8.1.
- Size: the new packages get their own reported budgets; the existing caps
  for core, DOM and the other packages are unchanged.
- Browser tests take the shared lock and use ports 4173–4175 only while they
  run.
- No AI attribution in commits or the pull request.

## Risks

- **React timing.** React renders asynchronously; the bridge must not tear
  down a React root while React is rendering. Mitigation: nested React
  islands render as portals into the nearest React tree, and only top-level
  roots are unmounted, after React finishes its commit.
- **Codemod corpus.** Real apps may need network access to clone. If cloning
  fails, realistic fixture corpora are used and the checkpoint says so.
- **First publish.** npm trusted publishing needs the package to exist, so
  the three new packages need a one-time manual publish, as async and router
  did in 0.4.0. Recorded as a decision in io-16e.

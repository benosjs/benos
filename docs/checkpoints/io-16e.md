# IO-16e — Guides, release wiring and pull request

**Status:** Complete; pull request opened against `main`, not merged.
Approval: the user authorized autonomous work on the road-to-1.0 plan on
2026-12-11 ("keep going until you finish our plan for benos merge whenever
needed and after finishing do a final release"). This step was finished by a
second session after the first was stopped with its work uncommitted; that
work was reviewed and kept.

## Delivered

- **Guides.**
  - [vue-migration.md](../vue-migration.md): concepts and template
    mappings, a component side by side, lists, conditions and forms,
    `provide`/`inject` as context, and moving incrementally with
    `defineElement` inside a running Vue app.
  - [svelte-migration.md](../svelte-migration.md): the same for Svelte 5
    runes, snippets and stores, with `defineElement` for incremental moves.
  - [react-migration.md](../react-migration.md): moving one component at a
    time with `fromReact`/`toReact` (Vite set-up for both JSX transforms,
    children, context, events, the client-only rule) and the codemod.
  - Every TSX example in the three guides is compiled in both modes and
    type-checked by `check:doc-examples` (the Vue and Svelte guides are new
    entries in it).
- **Reference.** `@benosjs/react`, `@benosjs/elements` and
  `@benosjs/codemod` sections in [api-reference.md](../api-reference.md);
  interop in the architecture index; guide links in the README; a Phase 16
  section in [roadmap.md](../roadmap.md) and [plan.md](../plan.md).
- **Release wiring.** The three packages are in `scripts/build.mjs`, the
  size check, `release.yml` (publish steps after `@benosjs/pixel`),
  `check-release-tag.mjs` (17 packages), `verify-published-versions.mjs`,
  `check-packed-metadata.mjs` (`@benosjs/codemod` as a CLI package), the
  `benos info` package list (`react`, `elements`; the codemod is a CLI run
  with `npx`, not an app dependency), and the release checklist, which gains
  a first-publish section and the three packages in the manual lists.
- **Fixes found while writing the guides.**
  - `@benosjs/react`: React islands among Benos children passed to a React
    component now render as portals inside that React component, so they see
    its React context (a `Tabs`/`Tab` pair wrapped separately works). New
    test. `fromReact` now returns a function typed as returning
    `JSX.Element`, so a wrapped component can be used directly in JSX; it
    still extends `Component`.
  - `@benosjs/codemod`: DOM event props on elements are renamed to Benos's
    spelling (`onKeyDown` → `onKeydown`, `onDoubleClick` → `onDblClick`,
    `onPointerDownCapture` → `onPointerdownCapture`) in both React and Solid
    mode; component props keep their names. Two new tests. A rename never
    adds a TODO, so the IO-16d conversion rates are unchanged.
- **CHANGELOG** `[0.8.1]`: an "Interop and migration (Phase 16)" section, and
  "Changed" now says seventeen packages.
- Merged `origin/main` at 24fb2c8 (Phase 10 server rendering with hydration
  protocol 2, Phase 17 governance docs) without conflicts.

## Verification

After the merge with `origin/main` at 24fb2c8, on 2026-12-17:

| Check                                                                                                                 | Result                                              |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `pnpm install`, `pnpm build`                                                                                          | passed                                              |
| `pnpm lint` (ESLint + Prettier)                                                                                       | passed                                              |
| `pnpm typecheck:types`, gallery and dashboard `tsc`                                                                   | passed                                              |
| `pnpm test` (Vitest)                                                                                                  | 807 passed in 72 files                              |
| `check:doc-examples`                                                                                                  | 67 files compiled in both modes and type-checked    |
| `check:packed`                                                                                                        | 17 publishable packages                             |
| `check:public-imports`, `check:jsx-types`, `check:engines`, `registry:check`, `pixel:catalog:check`, `check:flagship` | passed                                              |
| `size`                                                                                                                | `react` 1,671 / 2,048 B, `elements` 1,287 / 1,536 B |
| Playwright, Chromium, every spec                                                                                      | 184 passed                                          |
| `audit:template`                                                                                                      | fails on `main` too: Vite advisory, fixed by #53    |

Firefox and WebKit were not run in this session (their builds could not be
downloaded in time); `elements.spec.ts` passed in all three engines at
IO-16c, and nothing it covers changed since. CI runs all three.

## Decisions for review

1. **First publish of the three new packages.** npm trusted publishing
   needs a package to exist, and a hand publish of 0.8.1 would make the
   workflow's own 0.8.1 publish fail. Recommended (and written into the
   release checklist): after merging, publish a `0.8.1-init.0` placeholder
   of each by hand under the `init` dist-tag, configure trusted publishing,
   then let the 0.8.1 release publish the real versions with provenance.
   The alternative is to drop the three from the 0.8.1 workflow and publish
   them by hand without provenance. This is the owner's manual step; this
   session did not publish anything.
2. **Codemod target missed** (from IO-16d): 37% of React and 48% of Solid
   components convert without manual edits, against "most". Recommended:
   accept for this phase and take router mapping and whole-project hook
   conversion as follow-ups (IO-16d lists the expected gains).
3. **No Vue or Svelte codemod.** Templates and `.svelte` files differ too
   much from JSX for a reliable mechanical conversion; the guides and
   `defineElement` cover incremental moves instead.
4. **Still open from 16a–16c:** the private `internal` hooks (follow-up 2),
   event order of Benos delegated handlers inside React (follow-up 1),
   client-only rendering across the boundary (follow-up 3), and the size
   budgets of 2,048 B (`react`) and 1,536 B (`elements`).

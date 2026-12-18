# ST-13a — Benos Start design

**Status:** Phase 13 step 13a, on `feat/start` in the `benos-start` checkout.

**Approval:** the user authorized autonomous work on the plan with "keep
going until you finish our plan for benos merge whenever needed and after
finishing do a final release" (2026-12-11). This step and the ones after it
run under that approval; the parent session merges the pull request.

**What changed:** documentation only.

- `docs/start-plan.md`: the phase brief (goal, constraints, steps, checks).
- `docs/architecture/start.md`: the design, covering entries, file routes and
  their types, server loaders, the document and head, server functions and
  actions, middleware/cookies/sessions/CSRF/environment, event replay,
  islands, prerendering and revalidation, adapters, deviations, and
  follow-ups for other packages.
- `docs/architecture/README.md` links it.

## Decisions taken in this step

1. **Loaders are server-only.** Code routes run loaders in the browser too;
   a meta-framework's loaders read databases and secrets, so Start runs them
   on the server and ships their results (first load: embedded; navigation:
   one data request per navigation).
2. **One wire codec** for loader data, action data, and server functions, so
   the browser sees the server's types (`Date`, `Map`, `Set`, `undefined`,
   `BigInt` survive).
3. **Types through `Register` augmentation** in a generated
   `.benos/routes.d.ts`; route refs are imported from
   `@benosjs/start/routes`.
4. **`create-benos --ssr`**, because `--start` is taken.
5. **`<Head>` takes props**, not children.
6. **Islands are opt-in per route** (`export const islands = true`).

## Follow-ups recorded (not made)

- Router: navigate to a raw URL; set response status from a loader.
- Hydrate: a "claim complete" callback.

## Next

13b: the package skeleton, the Vite plugin, file routes, the handler, the
client entry, and head management.

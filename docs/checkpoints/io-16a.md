# IO-16a — Interop design

**Status:** Complete. Approval: the user authorized autonomous work on the
road-to-1.0 plan on 2026-12-11 ("keep going until you finish our plan for
benos merge whenever needed and after finishing do a final release").

## Delivered

- [Phase 16 brief](../interop-plan.md): targets, steps, constraints, risks.
- [Interop design](../architecture/interop.md):
  - `fromReact` (React inside Benos): one `display: contents` host, root
    mode or portal mode chosen automatically, props read by one Benos effect,
    lazy Benos children mounted under the call site's owner.
  - `toReact` (Benos inside React): mounted once per React mount, one signal
    per prop written in one batch per commit, React children rendered as
    portals of the outer React tree.
  - Context both ways: automatic across nested layers, `bridgeContext` at a
    boundary, and the remount rule for a changed React value.
  - Events: native DOM bubbling both ways, with the documented order for
    Benos delegated handlers inside React.
  - SSR: client only, the server renders the empty host.
  - `defineElement`: typed attribute parsing, reflection, early-property
    upgrade, shadow or light DOM, slots, styles, microtask-deferred disposal
    on disconnect.
  - Codemod scope and the definition of "converted without manual edits".
  - Four framework hooks listed as follow-ups instead of being added.

## Decisions for review

1. **Private hooks.** The bridge uses `@benosjs/core/internal` and
   `@benosjs/dom/internal`, as async and router do. Follow-up 2 would make
   this public.
2. **Event order inside React.** Benos delegated handlers inside a React tree
   run after React ancestors. Fixing it needs follow-up 1 (a delegation root
   option on `render`), which changes `@benosjs/dom`.
3. **Client only.** Server rendering across the boundary is follow-up 3.

## Verification

Documentation only; `pnpm exec prettier --check` passes on the new files.

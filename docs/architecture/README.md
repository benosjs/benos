# Architecture

Benos targets Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` for development
tooling. This is the intersection of the supported dependency engine ranges;
Node 24.8 does not meet the 24.x floor. Its TypeScript output target is ES2022.

Phase 1 kernel designs (required for v0.1):

- [Reactivity](./reactivity.md): signals, computed values, tracking, and graph lifetime.
- [Scheduling](./scheduling.md): write, batch, render-effect, and user-effect order.
- [Ownership](./ownership.md): roots, disposal, context, and error routing.

Phase 2 designs (designed now, built later):

- [Async](./async.md): resources, Suspense, transitions, cancellation, and race handling. Implemented in 0.4.0.
- [Router](./router.md): typed routes, loaders, navigation, focus, and scrolling. Implemented in 0.4.0.
- [Query](./query.md): typed query cache, mutations, invalidation, retries, optimistic updates, and route loader integration. Implemented for 0.5.0.
- [Forms](./forms.md): form models, identity-aware editable copies, Standard Schema validation, mutation binding, and accessible fields. Implemented for 0.5.0.
- [SSR](./ssr.md): server rendering, serialization, hydration, and streaming. String rendering and hydration shipped in 0.6.0; `renderToStream`, progressive hydration, and the server fast path are the 0.7.0 contract.
- [Interop](./interop.md): React inside Benos and Benos inside React (`@benosjs/react`), custom elements (`@benosjs/elements`), and the React and Solid codemods (`@benosjs/codemod`). Implemented in Phase 16.
- [Start](./start.md): Benos Start, the meta-framework: file routes, server loaders, actions, server functions, islands, event replay, and adapters. Phase 13.
- [Risks](./risks.md): the ten principal technical and adoption risks with mitigation gates.

The Phase 3 kernel and Phase 4 renderer/compiler are implemented and guarded by production-build comparisons in CI. Phase 4 design is documented in [components.md](./components.md), [renderer.md](./renderer.md), and [compiler.md](./compiler.md). Phase 5a development diagnostics and the `@benosjs/eslint-plugin` props rule are implemented; the Phase 2 features remain outside v0.1.

## Optional UI system (designed for v0.2.0)

The UI-system scope and phase status are maintained in [docs/ui-plan.md](../ui-plan.md). U0 and U1 are complete. U2 is stopped at the public Zag ID contract gate; no primitive implementation has been started.

- [Primitive adapter](./ui-primitives.md): Zag machines, Benos ownership, prop normalization, and optional imports.
- [Theming](./ui-theming.md): logo-derived palette, proposed semantic tokens, CSS, color modes, and RTL.
- [Registry](./ui-registry.md): item format, immutable versioned payloads, dependency resolution, and benos.json.
- [CLI](./ui-cli.md): command behavior, safe conflicts/updates, and cross-platform manager detection.

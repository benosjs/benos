# ST-13b — Package, plugin, file routes, handler, client, head

**Status:** Phase 13 step 13b, on `feat/start` in the `benos-start` checkout,
under the standing approval of 2026-12-11 ("keep going until you finish our
plan for benos merge whenever needed and after finishing do a final
release"). The parent session merges the pull request.

**Commit note.** The source of steps 13b–13e is one module graph (the handler
routes pages, data, actions, and functions; the client hydrates, replays, and
revalidates), so it landed as one commit with the four checkpoints instead of
one commit per step. Each checkpoint lists what its step delivered.

## What changed

- **New package `@benosjs/start`** (`packages/start`), version 0.8.1 like the
  rest, with entries `.`, `./vite`, `./server`, `./client`, `./islands`,
  `./routes`, `./node`, and `./adapters/*`. It is in `scripts/build.mjs`,
  `tsconfig.json`, `scripts/check-size.mjs`, and
  `scripts/check-packed-metadata.mjs`. It is **not** in the release
  workflow, the release-tag check, or the published-version check: a new npm
  package needs the owner's manual first publish.
- **Vite plugin** (`start()` from `@benosjs/start/vite`, which includes
  `@benosjs/vite`): scans `src/routes/`, resolves `@benosjs/start/routes` to a
  generated module per environment (client loaders read embedded data or the
  data endpoint; server loaders run the module's `loader`), writes
  `.benos/routes.d.ts`, `.benos/entry-client.js`, and
  `.benos/entry-islands.js`, serves pages through the handler in development
  (Vite's runnable SSR environment), and on `vite build` builds client and
  server through `buildApp`.
- **File routes** (`plugin/scan.ts`, `plugin/generate.ts`): `index`,
  `[param]`, `[...splat]`, `_layout`, `_error`, top-level `_404`; conflicting
  paths, missing default exports, and key clashes are build errors.
- **Typed routes:** `.benos/routes.d.ts` augments `Register` with the route
  tree (loader data through `LoaderData<typeof import(...)>`) and each page's
  actions. `tsc` on `examples/start-demo` checks `Link` params, loader data,
  `Form` action names, and `actionData` types.
- **Handler** (`createHandler`): streams pages with `renderToStream`
  (hydration protocol 2 from `@benosjs/server`, untouched), resolves status
  and redirects before the first byte, embeds loader data, serves
  `/_benos/data/<path>/_.json`.
- **Client** (`startClient`): hydrates `#app` (or renders), feeds loaders,
  updates head tags on navigation.
- **Head:** route `head` exports and `<Head>`, deduplicated by key with
  in-place replacement (so `charset` stays first), rendered before the body,
  kept in step in the browser.

## Decisions taken

1. **Loader context in a class instance.** The router freezes a plain-object
   context; the request event changes during the render.
2. **Router created inside the render function,** so its signals belong to
   the request (the development warning about module-level signals is gone).
3. **Head replacement in place** rather than moving the replaced tag to the
   end.

## Tests

`packages/start/tests/routes.test.ts`, `match.test.ts`, `head.test.ts`,
`codec.test.ts`, and the page and data-endpoint parts of `handler.test.ts`.

## Next

13c: loaders over the data endpoint, server functions, actions, middleware,
cookies, sessions, CSRF, environment.

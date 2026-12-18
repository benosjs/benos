# Developer experience findings (Phase 15)

Findings recorded while building and using Phase 15's tools, per the plan's
step 15g.

## A Suspense boundary that falls back remounts its content and fetches again

Found while testing `@benosjs/testing`'s `controlledLoader` (2026-12-11). When
a resource read with `read()` inside visible `<Suspense>` content changes its
key outside a transition, the boundary disposes the content and stages it
again (`packages/async/src/index.ts`, `observe`). The disposed resource's
request is aborted, and the remounted component starts a second request for
the same key: two requests, and any local state in the content resets.

This matches the documented behavior ("without a transition, the boundary
would switch back to its fallback"), but the second request is waste. Options
for a later change to `@benosjs/async`: keep the content mounted but held (as
hydration already does with `hold()`) and reveal it when its tokens settle, or
let a remounted resource adopt an in-flight request for the same key from its
predecessor. Both change when user code runs, so they are raised first.
`controlledLoader.resolve` settles every pending request for a key, so tests
pass either way.

## Template ids collide when the same file is compiled twice

Found while building the tutorial (2026-12-11). The compiler names a template
`<file>:<position>`, and the DOM runtime caches template prototypes by that id
per document (`packages/dom/src/index.ts`, `templatePrototypes` and
`directTemplatePrototypes`). Two different sources compiled under the same file
name reuse the first one's prototype: the tutorial's lesson 5 rendered into
lesson 1's `<button>`. Apps never compile two sources under one name, and
today's Vite integration reloads the page on edits, so nothing ships broken.
Hot module replacement that keeps the page (15d) must not reuse stale
prototypes: in development the id should include a hash of the template's
markup. The tutorial gives each compile its own file name.

## New packages need a first manual publish

npm only allows trusted publishing on a package that already exists
(`docs/release-checklist.md`). `@benosjs/testing` is new, so its first version
must be published by a maintainer (or a placeholder version published to set up
trusted publishing) before the release workflow can publish it.

# ST-13d — Event replay and islands

**Status:** Phase 13 step 13d, under the standing approval of 2026-12-11.
Landed in the same commit as 13b, 13c, and 13e (see ST-13b).

## What changed

- **Event replay** (`replay.ts`): an inline head script (about 0.6 kB, before
  any module) captures `click`, `input`, `change`, and `<Form>` submits;
  `replayEvents()` runs from the root's `onMount` once hydration has claimed
  the page (and after every island on an islands page), removes the
  listeners, and dispatches the queue. Links, labels, summaries,
  checkboxes, radios, and submit buttons are not replayed; their native
  effect already happened. A `<Form>` submit is prevented and replayed with
  `requestSubmit(submitter)`.
- **Islands:** `island(Component)` (the plugin adds a stable id per call
  site). On a route with `islands = true` the handler renders with
  `renderToString`, each island as its own root (`i0`, `i1`, …) inside
  `<benos-island data-props>`, and the page loads only
  `@benosjs/start/islands` plus the islands' chunks: no router, no page
  code. Elsewhere an island renders inline.

## Decision taken

- **`startIslands` is its own entry** (`@benosjs/start/islands`, 926 B gzip
  with core, DOM, and hydrate external) rather than part of the client entry,
  so an islands page never pulls the router in.

## Tests

`replay.test.ts` (queueing rules, replay order, removed elements), the
islands parts of `handler.test.ts` (splicing, assets, entry choice), and in
the browser: a click and typing before hydration are replayed, a form
submitted before hydration is replayed through `fetch` without a reload, and
the islands page loads `islands-*.js` and no client, router, layout, or page
chunk while both counters work.

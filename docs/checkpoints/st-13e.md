# ST-13e — Adapters, prerendering, revalidation, images, fonts

**Status:** Phase 13 step 13e, under the standing approval of 2026-12-11.
Landed in the same commit as 13b, 13c, and 13d (see ST-13b).

## What changed

- **Adapters** (`@benosjs/start/adapters/<name>`): `node` (`node:http`
  through `@benosjs/start/node`, static files and prerendered pages first,
  `PORT`/`HOST`, optional `trustProxy`), `bun` (`Bun.serve`), `deno`
  (`Deno.serve`), `cloudflare` (fetch module plus `dist/wrangler.json` with
  static assets and `nodejs_compat`), `vercel` (Build Output API v3, one
  streaming Node function), `netlify` (Frameworks API function with
  `path: '/*'`, `preferStatic`), `static` (every page prerendered plus
  `404.html`; actions and server functions fail the build). Production
  server bundles include their dependencies.
- **Prerendering:** `prerender = true` pages (dynamic ones through
  `entries`) are rendered after the server build into
  `dist/client/<path>/index.html` with their data file.
- **Revalidation:** `revalidate = seconds` caches 200 GET pages per URL in the
  handler; stale entries are served while one background render (through
  `platform.waitUntil` when there is one) replaces them; responses that set
  cookies are not cached.
- **`<Image>`** (required size and alt, lazy by default, `priority` preloads)
  and **`preloadFont()`**.

## Verification

`tests/start-adapters.test.ts` builds `examples/start-demo` with each adapter
and runs the output: the Node server and Deno (installed here) as processes
on an ephemeral port (pages, prerendered page, assets with their content
type, 404, data endpoint); the Cloudflare module's `fetch`, the Vercel
function behind `node:http`, and the Netlify function called directly; the
static export with `404.html` and no server; and the static export refusing
an app with actions. Bun is not installed here and its case is skipped; the
CI job "Server on Bun" can run it.

## Not verified

Deploys to the real platforms (Cloudflare, Vercel, Netlify) need accounts
and were not attempted; the outputs follow each platform's documented
layout and are exercised through their calling conventions.

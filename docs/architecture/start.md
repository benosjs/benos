# Benos Start

`@benosjs/start` is Benos's meta-framework: a Vite plugin that turns
`src/routes/` into typed router routes, a Web `Request → Response` handler
that renders them with `@benosjs/server`, a client entry that hydrates them
with `@benosjs/dom/hydrate`, and adapters that package the handler for a
runtime. This document is the step 13a design; later steps refine it, and
each refinement is marked with the step that made it.

Benos Start uses only public APIs of the other packages. It never reads or
writes hydration markers: whatever `@benosjs/server` emits (protocol 1 today,
protocol 2 after Phase 10) is what the browser claims.

## 1. Package and entries

| Entry                            | Runs in         | Contents                                                                                                       |
| -------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------- |
| `@benosjs/start`                 | browser, server | `<Head>`, `<Form>`, `island()`, `<Image>`, `preloadFont()`, `redirect()`, `fail()`, `notFound()`, `actionData` |
| `@benosjs/start/vite`            | Node (build)    | `start(options)`: the Vite plugin, which includes `@benosjs/vite`                                              |
| `@benosjs/start/server`          | server          | `createHandler(app)`, `getRequestEvent()`, cookies, `session()`, `defineMiddleware()`, `env`                   |
| `@benosjs/start/client`          | browser         | `startClient(app)`: hydrate or render, head updates, event replay                                              |
| `@benosjs/start/islands`         | browser         | `startIslands(modules)`: the islands route entry, with no router (13d)                                         |
| `@benosjs/start/routes`          | both            | `routes`: the generated route references (resolved by the plugin; typed by `.benos/routes.d.ts`)               |
| `@benosjs/start/node`            | Node, Bun       | `serve()`, `nodeListener()`, `toRequest()`, `sendResponse()`: `node:http` around the handler (13e)             |
| `@benosjs/start/adapters/<name>` | build           | `node`, `bun`, `deno`, `cloudflare`, `vercel`, `netlify`, `static`                                             |

The server entry is the only one that imports `node:async_hooks` (for
`getRequestEvent()`). Importing `@benosjs/start/server` from browser code is a
build error, not a silent bundle.

## 2. File routes

`src/routes/` maps to paths:

| File                   | Path / role                                        |
| ---------------------- | -------------------------------------------------- |
| `index.tsx`            | `/` (the directory's own path)                     |
| `about.tsx`            | `/about`                                           |
| `projects/[id].tsx`    | `/projects/:id`                                    |
| `[...rest].tsx`        | `/*rest` (catch-all, lowest rank)                  |
| `_layout.tsx`          | layout for its directory and below, via `<Outlet>` |
| `_error.tsx`           | error view for the routes of its directory subtree |
| `_404.tsx` (top level) | the router's `notFound` view, answered with 404    |

A route module may export:

- `default`: the page component (lazy loaded, one chunk per route);
- `loader`: server loader, `(event) => data`;
- `head`: `HeadInput` or `({ params, data }) => HeadInput`;
- `actions`: `{ [name]: (event) => result }` for form POSTs;
- `prerender`: `true`, and `entries` (`() => params[]`) for dynamic routes;
- `revalidate`: seconds for the response cache;
- `islands`: `true` to ship only island JavaScript for this route.

The plugin scans the folder and generates a virtual module per environment
that builds today's router tree with `route()` and `mountRoute()`:

- a directory with `_layout.tsx` becomes `mountRoute(route(dir), { lazy, children })`;
  its `index.tsx` becomes an `index: true` child with its own reference;
- a directory without a layout contributes its routes to the parent's
  children, with full paths;
- `_error.tsx` is imported eagerly (the router's `error` option is
  synchronous) and attached to every page and nested layout in its subtree
  that has no nearer `_error.tsx`;
- `_404.tsx` is imported eagerly and becomes the router's `notFound`.

Route ids are short stable hashes of the file path.

### Types with no string keys

The plugin writes `.benos/routes.d.ts`, which augments
`@benosjs/start`'s `Register` interface:

```ts
declare module '@benosjs/start' {
  interface Register {
    routes: {
      index: RouteRef<'/', never, LoaderData<typeof import('../src/routes/index')>>
      projects: {
        index: RouteRef<'/projects', never, …>
        id: RouteRef<'/projects/:id', never, …>
      }
    }
    actions: { '/todos': typeof import('../src/routes/todos')['actions'] }
  }
}
```

`import { routes } from '@benosjs/start/routes'` is then typed:
`<Link to={routes.projects.id} params={{ id }}>` checks the param name,
`routes.projects.id.match().data()` has the loader's return type, and
`<Form route={routes.todos} action="add">` accepts only an action that
route exports. Renaming a file renames its key, so `tsc` reports every stale
link. File names map to keys: `index` → `index`, `[id]` → `id`,
`[...rest]` → `rest`, `about-us` → `aboutUs`.

### Search params (deviation)

File routes have no search codec: the router's codec must exist when
`route()` runs, and route modules load lazily. Loaders read the query from
`event.url` instead. Typed search params for file routes are a follow-up.

## 3. Loaders run on the server (refinement)

In today's code routes a loader runs wherever the router runs, so a
server-rendered page runs it again in the browser unless it goes through a
query with an `ssr` codec. Benos Start makes route loaders server-only:

- **Server:** the generated loader imports the route module, calls
  `loader(event)` with params, the request, cookies, and locals, and records
  the encoded result (or error) for the page.
- **Browser, first load:** the generated loader returns the recorded result
  from the page's `<script type="application/json" id="__benos_data">`, so
  hydration commits the same data without a request.
- **Browser, navigation:** the generated loader fetches
  `/_benos/data<path>/_.json`, which runs every loader of the destination's
  branch on the server once (one request per navigation, shared by the
  branch's loaders).

Loader data, action data, and server-function arguments and results cross
the wire through one small codec that keeps `undefined`, `Date`, `Map`,
`Set`, `BigInt`, and non-finite numbers, and rejects class instances, so the
browser type is the server type.

A loader may throw `redirect(location)` (answered 302 for a document, or
followed by the client router), `notFound()` (404 through the nearest
`_error.tsx`), or any error (500 through the nearest `_error.tsx`; the message
is hidden in production).

## 4. Document, head, and streaming

The handler renders with `renderToStream`. Its promise resolves once the
router's loaders have settled and the shell is ready, so the status, the
redirect, the head, and the loader data are all known before the first byte:

```
<!doctype html><html><head>
  head tags · stylesheets · modulepreloads · loader data · replay script · entry
</head><body><div id="app">  …shell…patches…  </div></body></html>
```

Head entries come from the matched routes' `head` exports (outer first) and
from `<Head>` components rendered during setup. They are deduplicated by key:
`title`; `meta` by `name`, `property`, `http-equiv`, or `charset`; `link` by
`rel` + `href` (or an explicit `key`); `script` by `src` or `key`. The deeper
or later entry wins and takes the earlier one's place, so `charset` stays
first (13b). Server tags carry `data-bh`; on every committed client
navigation the client recomputes the list and replaces the managed tags.

`<Head>` takes props (`title`, `meta`, `link`, `script`), not children: JSX
children are rendered nodes in Benos, and a head entry is data.

## 5. Server functions and actions

Any module named `*.server.ts` (or `.server.js`) is server-only. In the
client build the plugin replaces it with stubs: each exported function
becomes `serverFunction("<hash>")`, which POSTs the encoded arguments to
`/_benos/fn/<hash>` and decodes the result. The hash is derived from the file
path and export name; the server bundle registers the real functions under
the same hashes. Types come from the real module, so the stub is typed with
no generated code. Inside a server function, `getRequestEvent()` gives the
request, cookies, and locals.

Route `actions` handle form POSTs. `<Form route action>` renders
`<form method="post" action="?_action=name">` with a CSRF token field:

- **Without JavaScript** the browser posts; the action runs. A `redirect()`
  or a plain success answers **303** (post/redirect/get, back to the page by
  default); `fail(status, data)` re-renders the page with that status, and
  `actionData(routes.x)` returns `data` during that render.
- **With JavaScript** `<Form>` submits with `fetch` and the same encoding,
  follows a redirect through the router, revalidates the page's loaders after
  a success, and exposes the failure data without a reload. When it is given
  a `@benosjs/forms` form, it validates on the client first and maps
  `fail(…, { issues })` onto the form's fields.

## 6. Middleware, cookies, sessions, CSRF, environment

- `src/middleware.ts` exports `default` (one or an array of
  `(event, next) => Response`). Middleware runs for every request the handler
  receives, data and function endpoints included.
- `event.cookies` reads the request's cookies and queues `Set-Cookie`;
  defaults are `Path=/`, `HttpOnly`, `SameSite=Lax`, and `Secure` on https.
- `session({ secret })` is middleware that keeps `event.locals.session` in a
  signed cookie (HMAC-SHA-256 through WebCrypto; the signature is checked in
  constant time; tampered cookies are dropped).
- CSRF is on by default for every non-GET/HEAD/OPTIONS request: a present
  `Origin` must equal the request's origin (or a configured trusted origin);
  a missing `Origin` requires a double-submit token (`_csrf` field or
  `x-benos-csrf` header matching the `benos_csrf` cookie). `<Form>` and the
  server-function stubs send the token. Failure answers 403.
- `BENOS_PUBLIC_*` variables are exposed to the client through
  `import.meta.env`; `env(name)` on the server reads the rest from the
  runtime (`process.env`, `Deno.env`, or a platform's bindings).

## 7. Event replay

A small inline script in the head (before any module) captures `click`,
`input`, `change`, and `submit` in the capture phase until hydration ends:

- `submit` on a `<Form>` (`data-benos-form`) is prevented and replayed with
  `requestSubmit(submitter)`;
- `input` and `change` are replayed as new events on the same element (the
  claim keeps node identity and the typed value);
- `click` is replayed on elements that are not links, labels, or form
  controls with a native activation (checkbox, radio, submit), whose effect
  already happened natively.

The client entry replays the queue from the root's `onMount`, which
`hydrate` runs only after the claim is complete (router loaders and lazy
routes included), and then removes the listeners.

## 8. Islands

`island(Component)` marks a component as an island; the plugin gives it a
stable id. On a normal page it renders inline and hydrates with the page. On
a route with `export const islands = true`:

- the server renders the page with `renderToString`; each island renders as
  `<benos-island>` with its encoded props, and its content is rendered as its
  own root (`rootId` `i0`, `i1`, …) and spliced in;
- the page loads only the islands entry (core, DOM, hydrate) and the chunks
  of the islands it contains; each island hydrates as its own root. No
  router, no page component code.

Props must be encodable; functions and children are not passed to islands.

## 9. Prerendering and revalidation

- `prerender = true` routes are rendered at build time (after the server
  build) to `<path>/index.html`, plus their data file for client navigation.
  A dynamic route lists its params with `entries`.
- `revalidate = seconds` caches a route's 200 GET responses (no
  `Set-Cookie`) in the handler, keyed by URL: fresh entries are served from
  the cache, stale ones are served while one background render replaces
  them. The cache is per handler instance.

## 10. Adapters

An adapter supplies a server entry (bundled with the app, so the output has
no `node_modules` dependency) and an `adapt()` step that lays out files:

| Adapter      | Output                                                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `node`       | `dist/server/index.js` (`node:http`, static files from `dist/client`)                                                         |
| `bun`        | `dist/server/index.js` (`Bun.serve`)                                                                                          |
| `deno`       | `dist/server/index.js` (`Deno.serve`)                                                                                         |
| `cloudflare` | `dist/server/index.js` (a fetch module) and `dist/wrangler.json` with static assets and `nodejs_compat`                       |
| `vercel`     | `.vercel/output` (Build Output API v3: `config.json`, `static/`, `functions/index.func`)                                      |
| `netlify`    | `.netlify/v1` (Frameworks API: `functions/benos-start` with `config.path = '/*'` and `preferStatic`), `dist/client` published |
| `static`     | every route prerendered into `dist/client`, plus `404.html`; actions and server functions are rejected                        |

## 10a. Refinements made while building (13b–13e)

- **The router's loader context is frozen** when it is a plain object, so the
  server passes the request event inside a small class instance.
- **The router is created inside the render function**, so its signals belong
  to the server request.
- **URL navigation.** The router navigates only to route references. The
  client wraps the browser history with `visit(url)`, which moves the history
  and notifies the router's listener as a back/forward would; redirects with
  query strings and revalidation go through it without a page load.
- **CSRF tokens on cacheable pages.** Prerendered and revalidated pages are
  rendered without a per-visitor token (one cached page is served to
  everyone); their forms rely on the `Origin` check. The token travels in the
  page's data script, so the cookie stays `HttpOnly`.
- **Islands entry.** `startIslands()` lives in `@benosjs/start/islands`, not
  the client entry, so an islands page never loads the router.
- **Server bundle layout.** The SSR build has two inputs: `handler.js` (the app
  and its handler, used by the prerenderer) and `index.js` (the adapter's
  entry). In a production build every dependency is bundled
  (`resolve.noExternal`).
- **Generated entries.** `.benos/entry-client.js` and `.benos/entry-islands.js`
  are real files, so the client manifest has stable keys for them.

## 11. Deviations from the step brief

- The starter flag is `create-benos --ssr`, because `--start` already means
  "start the dev server" in `create-benos`.
- Netlify uses the function's `config.path` with `preferStatic` instead of a
  `_redirects` file: it routes every path to the function after static files,
  which is what the redirect would do.
- Loaders are server-only (section 3).
- `<Head>` is props-based (section 4).
- Islands are opt-in per route; a prerendered route is not an islands route
  unless it says so.

## 12. Follow-ups for other packages

Written down here, not made: Benos Start works around each.

- **Router:** a URL navigation (`router.navigateUrl(href)`) would let Start
  follow redirects with query strings without a full page load; a way to set
  arbitrary response statuses from a loader would replace Start's own status
  bookkeeping.
- **Hydrate:** a promise or callback for "claim complete" would replace the
  root `onMount` used for event replay.

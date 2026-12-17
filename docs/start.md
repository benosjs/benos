# Benos Start

Benos Start (`@benosjs/start`) is Benos's meta-framework. A folder of route
files becomes a server-rendered, streamed, hydrated app with typed links,
server loaders, form actions, server functions, islands, prerendering, and
deployment adapters. It is a Vite plugin plus a Web `Request → Response`
handler, built on `@benosjs/router`, `@benosjs/server`, and
`@benosjs/dom/hydrate`.

The design is in [architecture/start.md](./architecture/start.md).

## Start a project

```sh
npm create benos@latest my-app -- --ssr
```

Or add it to a Vite project:

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import { start } from '@benosjs/start/vite'
import node from '@benosjs/start/adapters/node'

export default defineConfig({
  plugins: [start({ adapter: node() })],
})
```

`start()` includes `@benosjs/vite`; do not add it twice. Add the generated
route types to `tsconfig.json`:

```json
{ "include": ["src", ".benos/routes.d.ts"] }
```

| Command                     | What it does                                                       |
| --------------------------- | ------------------------------------------------------------------ |
| `vite`                      | Development server: pages render on the server, modules hot reload |
| `vite build`                | Client and server builds, prerendering, then the adapter's output  |
| `node dist/server/index.js` | The built app on the Node adapter (`PORT`, `HOST`)                 |

The plugin writes `.benos/` (route types and the generated entries). Keep it
out of version control.

## Routes

Files in `src/routes/` are routes:

| File                   | Path or role                                            |
| ---------------------- | ------------------------------------------------------- |
| `index.tsx`            | `/` (its directory's own path)                          |
| `about.tsx`            | `/about`                                                |
| `projects/[id].tsx`    | `/projects/:id`                                         |
| `docs/[...path].tsx`   | `/docs/*path` (one or more segments)                    |
| `_layout.tsx`          | layout for its directory and below; render `<Outlet />` |
| `_error.tsx`           | error view for its directory and below                  |
| `_404.tsx` (top level) | the not-found page, answered with 404                   |

Files and folders starting with `_` (other than the ones above), test files,
and `*.server.ts` modules are not routes. A route module's default export is
the page component. It may also export:

| Export       | Meaning                                                                  |
| ------------ | ------------------------------------------------------------------------ |
| `loader`     | `(event) => data`, run on the server before the page renders             |
| `head`       | Head tags, or `({ params, data }) => tags`                               |
| `actions`    | Named form actions, `{ name: (event) => result }`                        |
| `prerender`  | `true` to render at build time (`entries` lists a dynamic page's params) |
| `revalidate` | Seconds to cache the page in the server                                  |
| `islands`    | `true` to ship only island JavaScript for this page                      |

## Typed routes

`import { routes } from '@benosjs/start/routes'` is the app's route tree.
Keys follow file names: `index.tsx` is `index`, `[id].tsx` is `id`,
`about-us.tsx` is `aboutUs`, folders nest, and a folder's layout is
`$layout`. There are no string keys: renaming a file renames its key, and
`tsc` reports every link that went stale.

```tsx
import { Link } from '@benosjs/router'
import { routes } from '@benosjs/start/routes'

export default function Nav() {
  return (
    <nav>
      <Link to={routes.index}>Home</Link>
      <Link to={routes.projects.id} params={{ id: 'signals' }}>
        Signals
      </Link>
    </nav>
  )
}
```

`params` is checked against the path, and `routes.projects.id.match().data()`
has the loader's return type.

## Loaders

A loader runs on the server only, with the request event. Its result is
embedded in the page for hydration; on client navigation the router fetches
the destination's loader results in one request
(`/_benos/data/<path>/_.json`).

```tsx
import { notFound } from '@benosjs/start'
import type { LoaderEvent } from '@benosjs/start'
import { routes } from '@benosjs/start/routes'
import { findProject } from '../../lib/db.server.js'

export async function loader(event: LoaderEvent<'/projects/:id'>) {
  const project = await findProject(event.params.id)
  if (!project) throw notFound(`No project ${event.params.id}`)
  return project
}

export default function Project() {
  const project = routes.projects.id.match().data
  return <h1>{project().name}</h1>
}
```

The event has `request`, `url`, `params`, `cookies`, `locals`, `platform`,
`signal`, and `setHeader()`. Query strings are read from `event.url`.

Data crosses the wire through one codec that keeps `undefined`, `Date`,
`Map`, `Set`, `BigInt`, `NaN`, `Infinity`, and `-0`, so the browser sees the
types the server returned. Class instances, functions, and cycles are
rejected with the path of the bad value.

A loader may throw `redirect(location)` (302 for a page request; the router
follows it on navigation), `notFound()` or `new StartError(status, message)`
(that status, rendered by the nearest `_error.tsx`), or any other error (500;
the message is shown only by the development server).

## Head

A route's `head` export and `<Head>` set title, meta, link, and script tags.
Tags are deduplicated by key: `title`; `meta` by name, property, http-equiv,
or charset; `link` by rel and href (canonical by rel alone); `script` by src.
Deeper routes win over layouts, and `<Head>` wins over route exports. The
server renders the head before the body streams; in the browser it follows
navigation.

```tsx
import { Head } from '@benosjs/start'

export const head = {
  title: 'Projects',
  meta: [{ name: 'description', content: 'All projects' }],
}

export default function Projects() {
  return (
    <section>
      <Head title="Projects (3)" />
      <h1>Projects</h1>
    </section>
  )
}
```

A `head` function receives `{ params, data }`. Read it through its
parameter rather than destructuring it, as with component props.

## Actions and forms

A route's `actions` handle form posts. `<Form route action>` renders a real
`<form method="post">`, so it works without JavaScript:

```tsx
import { actionData, fail, Form, redirect } from '@benosjs/start'
import type { ActionEvent } from '@benosjs/start'
import { routes } from '@benosjs/start/routes'
import { addTodo } from '../lib/db.server.js'

export const actions = {
  async add(event: ActionEvent<'/todos'>) {
    const text = String(event.formData.get('text') ?? '').trim()
    if (text.length < 3)
      return fail(422, { text, message: 'Write at least three characters.' })
    await addTodo(text)
  },
  done() {
    return redirect('/todos?done=1', 303)
  },
}

export default function Todos() {
  const failure = actionData(routes.todos)
  return (
    <Form route={routes.todos} action="add">
      <input name="text" value={failure()?.text ?? ''} />
      <button type="submit">Add</button>
      <p role="alert">{failure()?.message}</p>
    </Form>
  )
}
```

- **Without JavaScript**, a success or redirect answers 303 (back to the page
  by default) and `fail(status, data)` renders the page again with that
  status; `actionData(route)` returns the data during that render.
- **With JavaScript**, `<Form>` submits with `fetch`, follows redirects through
  the router, revalidates the page's loaders after a success, resets the
  form, and updates `actionData(route)` on failure without a reload.
  `onResult` receives every outcome.

`action` accepts only names the route's module exports, and
`actionData(routes.todos)` has the type of the data passed to `fail()`.

`callAction(route, name, values)` runs an action from code. It is how a
`@benosjs/forms` form saves: build its `save` mutation on `callAction`, and
pass the form to `<Form form={form}>` so it validates in the browser first.
A `fail()` result rejects with `ActionFailedError`, whose `data` the form's
`message` option can show.

## Server functions

Any module named `*.server.ts` runs only on the server. Import its exports
from browser code and call them like functions:

```ts
// src/lib/stats.server.ts
import { getRequestEvent } from '@benosjs/start/server'

export async function getStats() {
  const { locals } = getRequestEvent()
  return { visits: await countVisits(locals), at: new Date() }
}
```

In the browser build each export becomes a stub that posts its encoded
arguments to `/_benos/fn/<id>` and decodes the result, so the call keeps its
types. A thrown error arrives as a `StartError`; a thrown `redirect()`
navigates. Importing `@benosjs/start/server` from browser code is a build
error.

## Middleware, cookies, sessions, CSRF

`src/middleware.ts` exports one middleware or a list. Each runs for every
request (pages, data, actions, and server functions):

```ts
import { defineMiddleware, session } from '@benosjs/start/server'

export default defineMiddleware([
  session({ secret: process.env.SESSION_SECRET! }),
  async (event, next) => {
    const response = await next()
    response.headers.set('x-frame-options', 'DENY')
    return response
  },
])
```

- `event.cookies` reads request cookies and queues `Set-Cookie`. Defaults:
  `Path=/`, `HttpOnly`, `SameSite=Lax`, and `Secure` over https.
- `session({ secret })` keeps `event.locals.session` in a signed cookie
  (HMAC-SHA-256, checked in constant time; tampered cookies are dropped).
  The data is readable by the client; do not store secrets in it. Pass an
  array of secrets to rotate them.
- CSRF protection is on for every request that is not GET, HEAD, or OPTIONS.
  A present `Origin` must be the app's own (or one of `csrf.trustedOrigins`);
  without `Origin`, the double-submit token must match its cookie. `<Form>`
  and the server-function stubs send the token. A refused request gets 403.
  Prerendered and revalidated pages carry no per-visitor token: their forms
  rely on the `Origin` check, which every current browser sends.

Type `event.locals` by augmenting `Locals`:

```ts
declare module '@benosjs/start' {
  interface Locals {
    user?: { id: string }
  }
}
```

## Environment variables

Variables named `BENOS_PUBLIC_*` (and `VITE_*`) are in the browser's
`import.meta.env`. Read the rest on the server with `env(name)` from
`@benosjs/start/server`: it checks the platform's bindings (such as a
Cloudflare Worker's `env`), then `process.env` or `Deno.env`.

## Event replay

The page's head carries a small inline script that captures clicks, input,
changes, and `<Form>` submits that happen before the page is interactive.
Once hydration finishes they are dispatched again, so a fast user's first
click is not lost. Clicks on links, labels, checkboxes, radios, and submit
buttons are not replayed: the browser already acted on them.

## Islands

`island(Component)` marks a component that hydrates on its own:

```tsx
import { signal } from '@benosjs/core'
import { island } from '@benosjs/start'

function CounterView(props: { start: number }) {
  const count = signal(props.start)
  return (
    <button type="button" onClick={() => count.set(count() + 1)}>
      {count()}
    </button>
  )
}

export const Counter = island(CounterView)
```

On a route that exports `islands = true`, only islands ship JavaScript: the
page loads the islands entry (core, DOM, hydration) and the chunks of the
islands it contains, with no router and no page code. Each island renders as
its own root inside `<benos-island>` and hydrates alone. Elsewhere an island
renders and hydrates with the page like any component. Island props must be
encodable data; children and functions are not passed.

## Prerendering and caching

- `export const prerender = true` renders the page at build time into
  `dist/client/<path>/index.html`, with its data file for client navigation.
  A dynamic page lists its params: `export const entries = () => [{ id: 'a' }]`.
  Adapters serve these files before the handler.
- `export const revalidate = 60` caches the page's 200 responses in the
  handler for 60 seconds per URL. A stale entry is served while one
  background render replaces it. Responses that set cookies are not cached,
  and a cached page must not depend on who is asking.

## Images and fonts

```tsx
import { Image, preloadFont } from '@benosjs/start'
import hero from './hero.jpg'
import inter from './inter.woff2?url'

export const head = { link: [preloadFont(inter)] }

export default function Landing() {
  return <Image src={hero} width={1200} height={600} alt="Benos" priority />
}
```

`<Image>` requires a size (no layout shift) and alt text, loads lazily with
async decoding, and for `priority` images loads eagerly with high priority
and a preload link in the head. `preloadFont()` returns a preload link with
the font type and `crossorigin`.

## Adapters

| Adapter                              | Output and how to run it                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------------------- |
| `@benosjs/start/adapters/node`       | `node dist/server/index.js` (`PORT`, `HOST`); `node({ trustProxy: true })` behind a proxy |
| `@benosjs/start/adapters/bun`        | `bun dist/server/index.js`                                                                |
| `@benosjs/start/adapters/deno`       | `deno run --allow-net --allow-read --allow-env dist/server/index.js`                      |
| `@benosjs/start/adapters/cloudflare` | `wrangler deploy -c dist/wrangler.json` (static assets plus a Worker, `nodejs_compat`)    |
| `@benosjs/start/adapters/vercel`     | `.vercel/output` (Build Output API v3); `vercel deploy --prebuilt`                        |
| `@benosjs/start/adapters/netlify`    | `.netlify/v1/functions`; set `publish = "dist/client"`                                    |
| `@benosjs/start/adapters/static`     | every page prerendered into `dist/client`, plus `404.html`                                |

The server bundle includes its dependencies, so the output runs without
`node_modules`. The static adapter fails the build if the app has actions or
server functions. `@benosjs/start/node` exports `nodeListener` and `serve`
for custom Node servers.

## Limits

- File routes have no typed search params: the router's search codec must
  exist before the route module loads. Read `event.url` in loaders.
- The router has no URL navigation, so Benos Start follows redirects and
  revalidates through its own history wrapper.
- Event replay replays events, not their timing; a replayed click runs after
  hydration, not before.

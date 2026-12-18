# ST-13c — Server functions, actions, middleware, cookies, sessions, CSRF

**Status:** Phase 13 step 13c, under the standing approval of 2026-12-11.
Landed in the same commit as 13b, 13d, and 13e (see ST-13b).

## What changed

- **Wire codec** (`codec.ts`): JSON plus `undefined`, `Date` (invalid too),
  `Map`, `Set`, `BigInt`, `NaN`, `±Infinity`, `-0`; class instances,
  functions, symbols, and cycles are rejected with the value's path;
  `__proto__` keys stay data; output is inert inside `<script>`.
- **Server functions:** `*.server.ts` exports become `serverFunction(id)`
  stubs in the browser build (ids from the file path and export name); the
  server registers the real functions. `/_benos/fn/<id>` decodes arguments,
  runs inside the request (`getRequestEvent()`), and encodes the result, a
  redirect, or a sanitized error. Importing `@benosjs/start/server` or
  `@benosjs/start/node` from browser code is a build error.
- **Actions and `<Form>`:** `POST ?_action=name` runs the page module's
  action. Without JavaScript: 303 after a success or redirect, or a re-render
  with the `fail()` status and `actionData(route)`. With JavaScript: JSON
  outcome, redirects through the router, loaders revalidated, form reset,
  `actionData` updated. `callAction()` runs an action from code (for a
  `@benosjs/forms` `save` mutation); `<Form form={...}>` validates through a
  forms model first.
- **Middleware** (`src/middleware.ts`), **cookies** (secure defaults),
  **sessions** (`session({ secret })`: HMAC-SHA-256 signed cookie, constant-time
  verify, key rotation), **CSRF** (Origin check, double-submit token when
  Origin is missing; 403), **environment** (`BENOS_PUBLIC_*` in the client,
  `env()` on the server reading platform bindings first).

## Decisions taken

1. **URL navigation through a history wrapper.** The router only navigates
   to route references; a redirect to `/todos?cleared=1` and revalidation go
   through `visit(url)` on a wrapped history that notifies the router's
   listener. Recorded as a router follow-up.
2. **The CSRF token travels in the data script**, so its cookie stays
   `HttpOnly`.
3. **Cacheable pages carry no token** (prerendered or `revalidate` pages are
   shared by every visitor); their forms rely on the Origin check.

## Open decision for the owner

- **Forms field mapping.** `@benosjs/forms` has no public way to set field
  issues from outside, so a server `fail(422, { issues })` reaches the form
  as its save error, not per-field errors. Recommended: a small
  `form.setIssues()` in `@benosjs/forms` in a later phase (not done here: the
  brief forbids public API changes elsewhere).

## Tests

`handler.test.ts` (actions with and without JavaScript, CSRF matrix, server
functions, environment, middleware order, sessions, thrown redirects),
`cookies.test.ts`, `codec.test.ts`; the start-demo browser suite covers the
enhanced forms, the no-JavaScript forms, the redirect with a query string,
and server functions.

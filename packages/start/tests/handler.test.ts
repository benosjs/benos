// The request handler end to end, with a hand-built app shaped like the
// generated routes module: pages, loaders over the request event, head,
// actions, server functions, middleware, CSRF, caching, and islands.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { dynamicChild, jsx, type Child } from '@benosjs/dom'
import { createRouter, mountRoute, Outlet, route } from '@benosjs/router'
import type { RouterHistory } from '@benosjs/router'
import { decode, encode } from '../src/codec.js'
import {
  actionData,
  fail,
  Form,
  Head,
  island,
  notFound,
  redirect,
  type ActionEvent,
  type LoaderEvent,
} from '../src/index.js'
import {
  createHandler,
  env,
  getRequestEvent,
  serverLoad,
  session,
  type RouteModule,
  type StartApp,
} from '../src/server.js'

/** The value, or a thrown error when it is missing. */
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('Expected a value')
  return value
}

const ORIGIN = 'http://app.test'

const todos: string[] = []
const Counter = island(
  (props: { start: number }) =>
    jsx('button', { children: `Count ${props.start}` }),
  'icounter',
)

const modules: Record<string, () => Promise<RouteModule>> = {
  layout: async () => ({
    default: () =>
      jsx('div', {
        class: 'layout',
        children: [
          jsx('nav', { children: 'Nav' }),
          jsx(Outlet as () => Child, {}),
        ],
      }),
    head: { title: 'App', meta: [{ name: 'description', content: 'Layout' }] },
  }),
  home: async () => ({
    default: () => {
      const data = refs.home.match().data
      return jsx('main', {
        children: [
          jsx(Head as (props: object) => Child, {
            meta: [{ name: 'description', content: 'From Head' }],
          }),
          jsx('h1', { children: dynamicChild(() => `Hello ${data().name}`) }),
          jsx('p', { children: dynamicChild(() => data().when.toISOString()) }),
        ],
      })
    },
    loader: (event: LoaderEvent<'/'>) => ({
      name: event.url.searchParams.get('name') ?? 'Ada',
      when: new Date(0),
      locals: Object.keys(event.locals),
    }),
    head: ({ data }) => ({
      title: `Home of ${(data as { name: string }).name}`,
    }),
  }),
  project: async () => ({
    default: () =>
      jsx('p', {
        children: dynamicChild(
          () => `Project ${refs.project.match().params().id}`,
        ),
      }),
    loader: (event: LoaderEvent<'/projects/:id'>) => {
      if (event.params.id === 'missing') throw notFound('No such project')
      if (event.params.id === 'old') throw redirect('/projects/new')
      if (event.params.id === 'boom')
        throw new Error('database password is hunter2')
      return { id: event.params.id }
    },
  }),
  todos: async () => ({
    default: () => {
      const failure = actionData(refs.todos as { path: '/todos' })
      return jsx(Form as (props: object) => Child, {
        route: refs.todos,
        action: 'add',
        children: [
          jsx('input', { name: 'text' }),
          jsx('p', {
            class: 'failure',
            children: dynamicChild(
              () =>
                (failure() as { message?: string } | undefined)?.message ?? '',
            ),
          }),
        ],
      })
    },
    actions: {
      add: (event: ActionEvent) => {
        const text = String(event.formData.get('text') ?? '')
        if (text.length < 3) return fail(422, { message: 'Too short', text })
        todos.push(text)
        return { count: todos.length, at: new Date(0) }
      },
      go: () => redirect('/projects/1', 303),
      crash: () => {
        throw new Error('secret detail')
      },
    },
  }),
  cached: async () => ({
    default: () => jsx('p', { children: `Rendered ${++renders}` }),
    revalidate: 1,
  }),
  islands: async () => ({
    default: () =>
      jsx('section', {
        children: [
          jsx('h1', { children: 'Static' }),
          jsx(Counter, { start: 3 }),
          jsx(Counter, { start: 7 }),
        ],
      }),
    islands: true,
  }),
}
let renders = 0

const loader = (id: string) => (context: never) =>
  serverLoad(id, must(modules[id]), context)
const refs = {
  layout: route('/'),
  home: route('/', { loader: loader('home') }),
  project: route('/projects/:id', { loader: loader('project') }),
  todos: route('/todos'),
  cached: route('/cached'),
  islands: route('/islands'),
}

const ErrorView = (props: { error: unknown }) =>
  jsx('p', {
    class: 'error',
    children: props.error instanceof Error ? props.error.message : 'error',
  })

function createApp(extra: Partial<StartApp> = {}): StartApp {
  return {
    pages: [
      { id: 'home', pattern: '/', branch: ['layout', 'home'] },
      {
        id: 'project',
        pattern: '/projects/:id',
        branch: ['layout', 'project'],
      },
      { id: 'todos', pattern: '/todos', branch: ['layout', 'todos'] },
      { id: 'cached', pattern: '/cached', branch: ['layout', 'cached'] },
      { id: 'islands', pattern: '/islands', branch: ['layout', 'islands'] },
    ],
    modules,
    createRouter(history: RouterHistory, context: unknown) {
      const lazy = (id: string) => () =>
        must(modules[id])() as Promise<{ default: () => Child }>
      return createRouter({
        history,
        context,
        notFound: () => jsx('h1', { children: 'Nothing here' }),
        routes: [
          mountRoute(refs.layout, {
            lazy: lazy('layout'),
            error: ErrorView,
            children: [
              mountRoute(refs.home, {
                index: true,
                lazy: lazy('home'),
                error: ErrorView,
              }),
              mountRoute(refs.project, {
                lazy: lazy('project'),
                error: ErrorView,
              }),
              mountRoute(refs.todos, { lazy: lazy('todos'), error: ErrorView }),
              mountRoute(refs.cached, {
                lazy: lazy('cached'),
                error: ErrorView,
              }),
              mountRoute(refs.islands, {
                lazy: lazy('islands'),
                error: ErrorView,
              }),
            ],
          }),
        ],
      })
    },
    functions: {
      fecho: async () => async (value: unknown) => ({
        value,
        path: getRequestEvent().url.pathname,
      }),
      fboom: async () => async () => {
        throw new Error('hidden internals')
      },
      fgo: async () => async () => {
        throw redirect('/todos')
      },
      fenv: async () => async (name: string) => env(name),
    },
    assets: {
      entry: '/assets/client.js',
      preload: ['/assets/shared.js'],
      css: ['/assets/app.css'],
      routes: { home: { js: ['/assets/home.js'], css: ['/assets/home.css'] } },
      islandsEntry: '/assets/islands.js',
      islandsPreload: ['/assets/hydrate.js'],
      islands: { icounter: { js: ['/assets/counter.js'], css: [] } },
    },
    ...extra,
  }
}

async function get(
  handler: (request: Request) => Promise<Response>,
  path: string,
  init: RequestInit = {},
) {
  const response = await handler(new Request(ORIGIN + path, init))
  return { response, text: await response.text() }
}

afterEach(() => {
  vi.restoreAllMocks()
  todos.length = 0
})

describe('pages', () => {
  it('renders the document with head, assets, data, replay script, and hydration markers', async () => {
    const handler = createHandler(createApp())
    const { response, text } = await get(handler, '/?name=Grace')
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe(
      'text/html; charset=utf-8',
    )
    expect(
      text.startsWith(
        '<!doctype html><html lang="en"><head><meta charset="utf-8" data-bh="meta:charset">',
      ),
    ).toBe(true)
    // The deepest head wins: route head over layout head, <Head> last.
    expect(text).toContain('<title data-bh="title">Home of Grace</title>')
    expect(text).toContain(
      '<meta name="description" content="From Head" data-bh="meta:name:description">',
    )
    expect(text).not.toContain('content="Layout"')
    expect(text).toContain(
      '<link rel="stylesheet" href="/assets/app.css"><link rel="stylesheet" href="/assets/home.css">',
    )
    expect(text).toContain('<link rel="modulepreload" href="/assets/home.js">')
    expect(text).toContain(
      '<script type="module" async src="/assets/client.js" data-benos-entry></script>',
    )
    expect(text).toContain('self.__benos_replay')
    expect(text).toContain('<!--benos:0:2-->')
    expect(text).toContain('<h1><!--b-->Hello Grace<!--/b--></h1>')
    const data = JSON.parse(
      must(
        /<script type="application\/json" id="__benos_data">(.*?)<\/script>/.exec(
          text,
        )?.[1],
      ),
    )
    expect(data.url).toBe('/')
    expect(data.entries.home.d.when).toEqual({
      $t: 'D',
      v: '1970-01-01T00:00:00.000Z',
    })
    expect(data.csrf).toMatch(/^[\w-]{24}$/)
    expect(response.headers.get('set-cookie')).toBe(
      `benos_csrf=${data.csrf}; Path=/; HttpOnly; SameSite=Lax`,
    )
  })

  it('answers 404 for unknown pages and through the error view for notFound()', async () => {
    const handler = createHandler(createApp())
    const unknown = await get(handler, '/nowhere')
    expect(unknown.response.status).toBe(404)
    expect(unknown.text).toContain('Nothing here')
    const missing = await get(handler, '/projects/missing')
    expect(missing.response.status).toBe(404)
    expect(missing.text).toContain('<p class="error">No such project</p>')
  })

  it('hides 5xx messages outside development', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const production = await get(createHandler(createApp()), '/projects/boom')
    expect(production.response.status).toBe(500)
    expect(production.text).not.toContain('hunter2')
    expect(production.text).toContain('Internal error')
    const dev = await get(
      createHandler(createApp({ dev: true })),
      '/projects/boom',
    )
    expect(dev.text).toContain('hunter2')
  })

  it('redirects from a loader before any byte is sent', async () => {
    const { response } = await get(createHandler(createApp()), '/projects/old')
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/projects/new')
  })

  it('answers HEAD without a body and other methods with 405', async () => {
    const handler = createHandler(createApp())
    const head = await get(handler, '/', { method: 'HEAD' })
    expect(head.response.status).toBe(200)
    expect(head.text).toBe('')
    const put = await get(handler, '/', {
      method: 'PUT',
      headers: { origin: ORIGIN },
    })
    expect(put.response.status).toBe(405)
  })
})

describe('data endpoint', () => {
  it('runs the branch loaders once and encodes their results', async () => {
    const handler = createHandler(createApp())
    const { response, text } = await get(
      handler,
      '/_benos/data/_.json?name=Lin',
    )
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    const body = JSON.parse(text)
    expect(Object.keys(body.entries)).toEqual(['home'])
    expect(body.entries.home.d.name).toBe('Lin')
  })

  it('reports redirects, errors, and unknown pages', async () => {
    const handler = createHandler(createApp())
    expect(
      JSON.parse((await get(handler, '/_benos/data/projects/old/_.json')).text),
    ).toEqual({ redirect: '/projects/new' })
    const missing = JSON.parse(
      (await get(handler, '/_benos/data/projects/missing/_.json')).text,
    )
    expect(missing.entries.project.e).toEqual({
      status: 404,
      message: 'No such project',
    })
    expect(
      (await get(handler, '/_benos/data/nope/_.json')).response.status,
    ).toBe(404)
  })
})

describe('actions', () => {
  const post = (
    body: Record<string, string>,
    extra: Record<string, string> = {},
  ) => ({
    method: 'POST',
    body: new URLSearchParams(body),
    headers: { origin: ORIGIN, ...extra },
  })

  it('answers a form post with 303 back to the page', async () => {
    const { response } = await get(
      createHandler(createApp()),
      '/todos?_action=add&x=1',
      post({ text: 'Write docs' }),
    )
    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe('/todos?x=1')
    expect(todos).toEqual(['Write docs'])
  })

  it('re-renders a failure with its status and the action data', async () => {
    const { response, text } = await get(
      createHandler(createApp()),
      '/todos?_action=add',
      post({ text: 'no' }),
    )
    expect(response.status).toBe(422)
    expect(text).toContain('<p class="failure"><!--b-->Too short<!--/b--></p>')
    expect(text).toContain(
      '"action":{"route":"/todos","name":"add","data":{"message":"Too short","text":"no"}}',
    )
    expect(text).toContain(
      '<form method="post" action="?_action=add" data-benos-form=""><input type="hidden" name="_csrf"',
    )
  })

  it('answers JSON to the enhanced form', async () => {
    const handler = createHandler(createApp())
    const script = { 'x-benos-action': '1' }
    const ok = JSON.parse(
      (
        await get(
          handler,
          '/todos?_action=add',
          post({ text: 'Ship it' }, script),
        )
      ).text,
    )
    expect(ok).toEqual({
      type: 'success',
      data: { count: 1, at: { $t: 'D', v: '1970-01-01T00:00:00.000Z' } },
    })
    const failed = JSON.parse(
      (await get(handler, '/todos?_action=add', post({ text: '' }, script)))
        .text,
    )
    expect(failed).toEqual({
      type: 'failure',
      status: 422,
      data: { message: 'Too short', text: '' },
    })
    const moved = await get(handler, '/todos?_action=go', post({}, script))
    expect(JSON.parse(moved.text)).toEqual({
      type: 'redirect',
      location: '/projects/1',
    })
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const crashed = await get(handler, '/todos?_action=crash', post({}, script))
    expect(crashed.response.status).toBe(500)
    expect(JSON.parse(crashed.text)).toEqual({
      error: { status: 500, message: 'Internal error' },
    })
    const unknown = await get(
      handler,
      '/todos?_action=toString',
      post({}, script),
    )
    expect(unknown.response.status).toBe(404)
  })

  it('redirects a plain post with 303', async () => {
    const { response } = await get(
      createHandler(createApp()),
      '/todos?_action=go',
      post({}),
    )
    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe('/projects/1')
  })
})

describe('CSRF', () => {
  const form = (
    headers: Record<string, string>,
    body: Record<string, string> = { text: 'abcd' },
  ) => ({
    method: 'POST',
    body: new URLSearchParams(body),
    headers,
  })

  it('accepts the same origin and trusted origins, refuses others', async () => {
    const handler = createHandler(
      createApp({ csrf: { trustedOrigins: ['https://admin.test'] } }),
    )
    expect(
      (await get(handler, '/todos?_action=add', form({ origin: ORIGIN })))
        .response.status,
    ).toBe(303)
    expect(
      (
        await get(
          handler,
          '/todos?_action=add',
          form({ origin: 'https://admin.test' }),
        )
      ).response.status,
    ).toBe(303)
    expect(
      (
        await get(
          handler,
          '/todos?_action=add',
          form({ origin: 'https://evil.test' }),
        )
      ).response.status,
    ).toBe(403)
    expect(
      (await get(handler, '/todos?_action=add', form({ origin: 'null' })))
        .response.status,
    ).toBe(403)
  })

  it('needs the double-submit token when the Origin header is missing', async () => {
    const handler = createHandler(createApp())
    expect(
      (await get(handler, '/todos?_action=add', form({}))).response.status,
    ).toBe(403)
    const cookie = { cookie: 'benos_csrf=token123' }
    expect(
      (
        await get(
          handler,
          '/todos?_action=add',
          form(cookie, { text: 'abcd', _csrf: 'wrong' }),
        )
      ).response.status,
    ).toBe(403)
    expect(
      (
        await get(
          handler,
          '/todos?_action=add',
          form(cookie, { text: 'abcd', _csrf: 'token123' }),
        )
      ).response.status,
    ).toBe(303)
    expect(
      (
        await get(
          handler,
          '/todos?_action=add',
          form({ ...cookie, 'x-benos-csrf': 'token123' }),
        )
      ).response.status,
    ).toBe(303)
  })

  it('can be turned off', async () => {
    const handler = createHandler(createApp({ csrf: false }))
    expect(
      (await get(handler, '/todos?_action=add', form({}))).response.status,
    ).toBe(303)
    expect(
      (await get(handler, '/')).response.headers.get('set-cookie'),
    ).toBeNull()
  })
})

describe('server functions', () => {
  const call = (
    handler: (request: Request) => Promise<Response>,
    id: string,
    body: string,
  ) =>
    get(handler, `/_benos/fn/${id}`, {
      method: 'POST',
      body,
      headers: { origin: ORIGIN },
    })

  it('decodes arguments, runs inside the request, and encodes the result', async () => {
    const handler = createHandler(createApp())
    const { response, text } = await call(
      handler,
      'fecho',
      encode([new Map([[1, new Date(5)]])]),
    )
    expect(response.status).toBe(200)
    expect(decode(text)).toEqual({
      r: { value: new Map([[1, new Date(5)]]), path: '/_benos/fn/fecho' },
    })
  })

  it('reports errors, redirects, unknown ids, and malformed input', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const handler = createHandler(createApp())
    const boom = await call(handler, 'fboom', '[]')
    expect(boom.response.status).toBe(500)
    expect(decode(boom.text)).toEqual({
      e: { status: 500, message: 'Internal error' },
    })
    expect(decode((await call(handler, 'fgo', '[]')).text)).toEqual({
      redirect: '/todos',
    })
    expect((await call(handler, 'nope', '[]')).response.status).toBe(404)
    expect((await call(handler, 'hasOwnProperty', '[]')).response.status).toBe(
      404,
    )
    expect((await call(handler, 'fecho', '{')).response.status).toBe(400)
    expect((await call(handler, 'fecho', '{"a":1}')).response.status).toBe(400)
    expect((await get(handler, '/_benos/fn/fecho')).response.status).toBe(405)
  })

  it('reads environment variables from the platform first', async () => {
    const handler = createHandler(createApp())
    process.env.BENOS_TEST_VALUE = 'from-process'
    const request = (platformEnv?: Record<string, unknown>) =>
      handler(
        new Request(`${ORIGIN}/_benos/fn/fenv`, {
          method: 'POST',
          body: '["BENOS_TEST_VALUE"]',
          headers: { origin: ORIGIN },
        }),
        platformEnv ? { env: platformEnv } : {},
      ).then(
        async (response) => decode<{ r: unknown }>(await response.text()).r,
      )
    expect(await request()).toBe('from-process')
    expect(await request({ BENOS_TEST_VALUE: 'bound' })).toBe('bound')
    delete process.env.BENOS_TEST_VALUE
  })
})

describe('middleware and sessions', () => {
  it('runs middleware in order around every request and keeps sessions', async () => {
    const order: string[] = []
    const handler = createHandler(
      createApp({
        middleware: [
          session({ secret: 's'.repeat(32) }),
          async (event, next) => {
            order.push(`in ${event.url.pathname}`)
            ;(event.locals as Record<string, unknown>).user = 'ada'
            const response = await next()
            order.push('out')
            response.headers.set('x-mw', '1')
            return response
          },
          async (event, next) => {
            if (event.url.pathname === '/blocked')
              return new Response('no', { status: 401 })
            ;(event.locals.session as { update(data: object): void }).update({
              seen: true,
            })
            return next()
          },
        ],
      }),
    )
    const home = await get(handler, '/')
    expect(home.response.headers.get('x-mw')).toBe('1')
    expect(home.text).toContain('"locals":["session","user"]')
    const cookies = home.response.headers.getSetCookie()
    expect(cookies.some((cookie) => cookie.startsWith('benos_session='))).toBe(
      true,
    )
    expect(cookies.some((cookie) => cookie.startsWith('benos_csrf='))).toBe(
      true,
    )
    expect((await get(handler, '/blocked')).response.status).toBe(401)
    expect(order).toEqual(['in /', 'out', 'in /blocked', 'out'])
  })

  it('turns a thrown redirect into a response', async () => {
    const handler = createHandler(
      createApp({
        middleware: () => {
          throw redirect('/login', 307)
        },
      }),
    )
    const { response } = await get(handler, '/')
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe('/login')
  })
})

describe('revalidate', () => {
  it('serves cached pages, then stale ones while one render refreshes them', async () => {
    renders = 0
    let now = 1_000_000
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const handler = createHandler(createApp())
    const first = await get(handler, '/cached')
    expect(first.response.headers.get('x-benos-cache')).toBe('miss')
    expect(first.text).toContain('Rendered 1')
    // A cacheable page carries no CSRF token or cookie.
    expect(first.response.headers.get('set-cookie')).toBeNull()
    const hit = await get(handler, '/cached')
    expect(hit.response.headers.get('x-benos-cache')).toBe('hit')
    expect(hit.text).toContain('Rendered 1')
    now += 2000
    const waits: Promise<unknown>[] = []
    const stale = await handler(new Request(`${ORIGIN}/cached`), {
      waitUntil: (promise) => waits.push(promise),
    })
    expect(stale.headers.get('x-benos-cache')).toBe('stale')
    expect(await stale.text()).toContain('Rendered 1')
    await Promise.all(waits)
    const fresh = await get(handler, '/cached')
    expect(fresh.text).toContain('Rendered 2')
    expect(fresh.response.headers.get('x-benos-cache')).toBe('hit')
  })
})

describe('islands', () => {
  it('renders each island as its own root and loads only the islands entry', async () => {
    const { response, text } = await get(createHandler(createApp()), '/islands')
    expect(response.status).toBe(200)
    expect(text).toContain(
      '<benos-island data-i="i0" data-island="icounter" data-props="{&quot;start&quot;:3}"><!--benos:i0:2--><button>Count 3</button><!--/benos:i0--></benos-island>',
    )
    expect(text).toContain('data-i="i1"')
    expect(text).toContain(
      '<script type="module" async src="/assets/islands.js" data-benos-entry></script>',
    )
    expect(text).toContain(
      '<link rel="modulepreload" href="/assets/counter.js">',
    )
    expect(text).not.toContain('/assets/client.js')
    expect(text).not.toContain('/assets/shared.js')
  })

  it('renders an island inline on a normal page', async () => {
    const Inline = island(
      (props: { n: number }) => jsx('b', { children: props.n }),
      'iinline',
    )
    const element = Inline({ n: 4 }) as unknown as {
      kind: string
      props: { n: number }
    }
    expect(element.kind).toBe('component')
    expect(element.props).toEqual({ n: 4 })
    expect(() => island(() => null)).toThrow(
      /needs the Benos Start Vite plugin/,
    )
  })
})

// @vitest-environment happy-dom
// The client entry against the real handler: a page rendered by
// createHandler is hydrated by startClient with the loader data from the
// page, then client navigation, URL navigation, and revalidation fetch from
// the data endpoint through the same handler.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dynamicChild, jsx, type Child } from '@benosjs/dom'
import { createRouter, Link, mountRoute, Outlet, route } from '@benosjs/router'
import type { RouterHistory } from '@benosjs/router'
import {
  clientLoad,
  navigateTo,
  revalidate,
  startClient,
  whenHydrated,
  type ClientApp,
} from '../src/client.js'
import { Head } from '../src/index.js'
import { createHandler, serverLoad, type StartApp } from '../src/server.js'

/** The value, or a thrown error when it is missing. */
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('Expected a value')
  return value
}

const ORIGIN = 'http://app.test'
let loads = 0

function build(side: 'server' | 'client') {
  const load = side === 'server' ? serverLoad : clientLoad
  type Module = {
    default: () => Child
    loader?: (event: never) => unknown
    head?: unknown
  }
  const modules: Record<string, () => Promise<Module>> = {
    layout: async () => ({
      default: () =>
        jsx('div', {
          children: [
            jsx(Link as (props: object) => Child, {
              to: refs.project,
              params: { id: '7' },
              children: 'Project 7',
            }),
            jsx(Outlet as () => Child, {}),
          ],
        }),
      head: { title: 'App' },
    }),
    home: async () => ({
      default: () => {
        const data = refs.home.match().data
        return jsx('h1', {
          children: dynamicChild(
            () => `Hello ${data().name} (${data().loads})`,
          ),
        })
      },
      loader: (event: { url: URL }) => ({
        name: event.url.searchParams.get('name') ?? 'Grace',
        loads: ++loads,
        when: new Date(0),
      }),
      head: { title: 'Home' },
    }),
    project: async () => ({
      default: () => {
        const data = refs.project.match().data
        return jsx('main', {
          children: [
            jsx(Head as (props: object) => Child, {
              meta: [{ name: 'description', content: 'A project' }],
            }),
            jsx('h1', {
              children: dynamicChild(
                () => `Project ${data().id} at ${data().when.getTime()}`,
              ),
            }),
          ],
        })
      },
      loader: (event: { params: { id: string } }) => ({
        id: event.params.id,
        when: new Date(42),
      }),
      head: (input: { data: { id: string } | undefined }) => ({
        title: `Project ${input.data?.id}`,
      }),
    }),
  }
  const loader = (id: string) => (context: never) =>
    load(id, must(modules[id]), context)
  const refs = {
    layout: route('/'),
    home: route('/', {
      loader: loader('home') as never,
    }) as unknown as ReturnType<
      typeof route<'/', never, { name: string; loads: number; when: Date }>
    >,
    project: route('/projects/:id', {
      loader: loader('project') as never,
    }) as unknown as ReturnType<
      typeof route<'/projects/:id', never, { id: string; when: Date }>
    >,
  }
  const lazy = (id: string) => () =>
    must(modules[id])() as Promise<{ default: () => Child }>
  const app = {
    pages: [
      { id: 'home', pattern: '/', branch: ['layout', 'home'] },
      {
        id: 'project',
        pattern: '/projects/:id',
        branch: ['layout', 'project'],
      },
    ],
    modules,
    refs,
    createRouter: (history: RouterHistory, context: unknown) =>
      createRouter({
        history,
        context,
        routes: [
          mountRoute(refs.layout, {
            lazy: lazy('layout'),
            children: [
              mountRoute(refs.home, { index: true, lazy: lazy('home') }),
              mountRoute(refs.project, { lazy: lazy('project') }),
            ],
          }),
        ],
      }),
  }
  return app
}

const dataRequests: string[] = []
let dispose: (() => void) | undefined

beforeEach(() => {
  loads = 0
  dataRequests.length = 0
  const handler = createHandler({
    ...(build('server') as unknown as StartApp),
    assets: { entry: '/client.js', preload: [], css: [], routes: {} },
  })
  vi.stubGlobal('fetch', async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input), ORIGIN)
    dataRequests.push(url.pathname + url.search)
    return handler(new Request(url, init))
  })
  ;(
    window as unknown as { happyDOM: { setURL(url: string): void } }
  ).happyDOM.setURL(`${ORIGIN}/?name=Ada`)
  return async () => {
    dispose?.()
    dispose = undefined
    vi.unstubAllGlobals()
  }
})

afterEach(() => {
  document.head.replaceChildren()
  document.body.replaceChildren()
})

async function serverPage(path: string): Promise<void> {
  const response = await fetch(path)
  const html = await response.text()
  const head = must(/<head>([\s\S]*)<\/head>/.exec(html)?.[1])
  const body = must(/<body>([\s\S]*)<\/body>/.exec(html)?.[1])
  // Module scripts do not run here; the test starts the client itself.
  document.head.innerHTML = head.replace(
    /<script\b(?![^>]*application\/json)[\s\S]*?<\/script>/g,
    '',
  )
  document.body.innerHTML = body
  dataRequests.length = 0
}

const settle = () => new Promise((done) => setTimeout(done, 20))
async function until(check: () => boolean): Promise<void> {
  for (let i = 0; i < 100 && !check(); i++) await settle()
  expect(check()).toBe(true)
}
const heading = () => document.querySelector('h1')?.textContent ?? ''

describe('startClient', () => {
  it('hydrates with the embedded loader data, without a data request', async () => {
    await serverPage('/?name=Ada')
    const serverHeading = document.querySelector('h1')
    expect(heading()).toBe('Hello Ada (1)')
    dispose = startClient(build('client') as unknown as ClientApp)
    await new Promise<void>((done) => whenHydrated(done))
    expect(heading()).toBe('Hello Ada (1)')
    // Hydration claimed the server's element.
    expect(document.querySelector('h1')).toBe(serverHeading)
    expect(dataRequests).toEqual([])
    expect(loads).toBe(1)
  })

  it('navigates with one data request per page and updates the head', async () => {
    await serverPage('/?name=Ada')
    dispose = startClient(build('client') as unknown as ClientApp)
    await new Promise<void>((done) => whenHydrated(done))
    ;(document.querySelector('a') as HTMLAnchorElement).click()
    await until(() => heading() === 'Project 7 at 42')
    expect(dataRequests).toEqual(['/_benos/data/projects/7/_.json'])
    await until(() => document.title === 'Project 7')
    expect(
      document.head
        .querySelector('meta[name="description"]')
        ?.getAttribute('content'),
    ).toBe('A project')
    expect(location.pathname).toBe('/projects/7')
  })

  it('follows a URL with a query string through the router and revalidates', async () => {
    await serverPage('/?name=Ada')
    dispose = startClient(build('client') as unknown as ClientApp)
    await new Promise<void>((done) => whenHydrated(done))
    const marker = document.querySelector('h1')
    navigateTo('/?name=Lin')
    await until(() => heading() === 'Hello Lin (2)')
    expect(location.search).toBe('?name=Lin')
    expect(dataRequests).toEqual(['/_benos/data/_.json?name=Lin'])
    // The page was not reloaded: the layout's link is the same element.
    expect(document.querySelector('h1')).toBe(marker)
    await revalidate()
    await until(() => heading() === 'Hello Lin (3)')
    expect(dataRequests).toEqual([
      '/_benos/data/_.json?name=Lin',
      '/_benos/data/_.json?name=Lin',
    ])
  })
})

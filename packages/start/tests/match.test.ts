import { describe, expect, it } from 'vitest'
import { createMatcher, formatPattern } from '../src/match.js'
import { dataPath, prerenderPaths } from '../src/paths.js'

describe('page matching', () => {
  const match = createMatcher([
    { id: 'splat', pattern: '/*rest', branch: ['splat'] },
    { id: 'param', pattern: '/projects/:id', branch: ['param'] },
    { id: 'new', pattern: '/projects/new', branch: ['new'] },
    { id: 'home', pattern: '/', branch: ['home'] },
  ])

  it('ranks static over param over splat and decodes params', () => {
    expect(match('/projects/new')?.page.id).toBe('new')
    expect(match('/Projects/New/')?.page.id).toBe('new')
    expect(match('/projects/a%20b')).toEqual({
      page: { id: 'param', pattern: '/projects/:id', branch: ['param'] },
      params: { id: 'a b' },
    })
    expect(match('/a/b/c')?.params).toEqual({ rest: 'a/b/c' })
    expect(match('/')?.page.id).toBe('home')
    expect(match('/projects/%E0')?.params).toEqual({ id: '%E0' })
  })

  it('formats patterns and data paths', () => {
    expect(formatPattern('/projects/:id', { id: 'a/b' })).toBe(
      '/projects/a%2Fb',
    )
    expect(formatPattern('/docs/*path', { path: 'a b/c' })).toBe(
      '/docs/a%20b/c',
    )
    expect(() => formatPattern('/projects/:id', {})).toThrow(
      /Missing route parameter id/,
    )
    expect(dataPath('/')).toBe('/_benos/data/_.json')
    expect(dataPath('/projects/1/')).toBe('/_benos/data/projects/1/_.json')
  })

  it('lists prerendered paths, expanding dynamic pages through entries', async () => {
    const app = {
      pages: [
        { id: 'a', pattern: '/', branch: ['a'] },
        { id: 'b', pattern: '/p/:id', branch: ['b'] },
        { id: 'c', pattern: '/q/:id', branch: ['c'] },
        { id: 'd', pattern: '/live', branch: ['d'] },
      ],
      modules: {
        a: async () => ({ prerender: true }),
        b: async () => ({
          prerender: true,
          entries: async () => [{ id: '1' }, { id: '2' }],
        }),
        c: async () => ({ prerender: true }),
        d: async () => ({}),
      },
    }
    expect(await prerenderPaths(app)).toEqual({
      paths: ['/', '/p/1', '/p/2'],
      skipped: ['/q/:id'],
    })
    expect((await prerenderPaths(app, true)).paths).toEqual([
      '/',
      '/p/1',
      '/p/2',
      '/live',
    ])
  })
})

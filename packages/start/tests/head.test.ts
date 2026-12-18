// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { applyHeadTags, renderHeadTags } from '../src/head.js'
import { DEFAULT_HEAD, resolveHead } from '../src/shared.js'
import { preloadFont } from '../src/index.js'

describe('head tags', () => {
  it('deduplicates by key, later and deeper entries winning in place', () => {
    const tags = resolveHead([
      DEFAULT_HEAD,
      {
        title: 'Layout',
        meta: [
          { name: 'description', content: 'outer' },
          { property: 'og:title', content: 'Layout' },
        ],
        link: [
          { rel: 'canonical', href: '/a' },
          { rel: 'icon', href: '/icon.svg' },
        ],
        script: [{ src: '/analytics.js', async: true }],
      },
      {
        title: 'Page',
        meta: [{ name: 'description', content: 'inner' }, { charset: 'utf-8' }],
        link: [{ rel: 'canonical', href: '/b' }],
        script: [
          { src: '/analytics.js', async: true },
          { content: 'window.x = "</script>"', key: 'inline' },
        ],
      },
    ])
    expect(tags.map((tag) => tag.key)).toEqual([
      'meta:charset',
      'meta:name:viewport',
      'title',
      'meta:name:description',
      'meta:property:og:title',
      'link:canonical',
      'link:icon:/icon.svg',
      'script:/analytics.js',
      'script:inline',
    ])
    const html = renderHeadTags(tags)
    expect(html).toContain('<title data-bh="title">Page</title>')
    expect(html).toContain(
      '<meta name="description" content="inner" data-bh="meta:name:description">',
    )
    expect(html).toContain(
      '<script src="/analytics.js" async data-bh="script:/analytics.js"></script>',
    )
    expect(html).toContain(
      '<script data-bh="script:inline">window.x = "<\\/script>"</script>',
    )
    expect(html).not.toContain('content="outer"')
  })

  it('escapes attribute and title text', () => {
    const html = renderHeadTags(
      resolveHead([
        { title: '<b>&', meta: [{ name: 'x', content: '"><script>' }] },
      ]),
    )
    expect(html).toContain('<title data-bh="title">&lt;b&gt;&amp;</title>')
    expect(html).toContain('content="&quot;&gt;&lt;script&gt;"')
  })

  it('updates the document head in place, keeping unchanged tags', () => {
    document.head.innerHTML =
      renderHeadTags(
        resolveHead([
          DEFAULT_HEAD,
          { title: 'One', meta: [{ name: 'description', content: 'one' }] },
        ]),
      ) + '<link rel="preconnect" href="https://cdn.test">'
    const viewport = document.head.querySelector(
      '[data-bh="meta:name:viewport"]',
    )
    applyHeadTags(
      document,
      resolveHead([
        DEFAULT_HEAD,
        { title: 'Two', link: [{ rel: 'canonical', href: '/two' }] },
      ]),
    )
    expect(document.title).toBe('Two')
    expect(document.head.querySelector('[data-bh="meta:name:viewport"]')).toBe(
      viewport,
    )
    expect(
      document.head.querySelector('[data-bh="meta:name:description"]'),
    ).toBeNull()
    expect(
      document.head
        .querySelector('link[rel="canonical"]')
        ?.getAttribute('href'),
    ).toBe('/two')
    // Tags the head manager does not own stay.
    expect(document.head.querySelector('link[rel="preconnect"]')).not.toBeNull()
  })

  it('builds font preload links', () => {
    expect(preloadFont('/fonts/inter.woff2?v=1')).toEqual({
      rel: 'preload',
      as: 'font',
      href: '/fonts/inter.woff2?v=1',
      crossorigin: 'anonymous',
      type: 'font/woff2',
    })
    expect(preloadFont('/a.bin', 'font/collection').type).toBe(
      'font/collection',
    )
    expect(preloadFont('/a.bin').type).toBeUndefined()
  })
})

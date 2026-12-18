import { formatPattern, type PageEntry } from './match.js'

export const DATA_PREFIX = '/_benos/data'
export const DATA_SUFFIX = '/_.json'
/** Set by the build's prerenderer: the page is rendered without a CSRF token. */
export const PRERENDER_HEADER = 'x-benos-prerender'

/** The data URL for a page path: `/projects/1` → `/_benos/data/projects/1/_.json`. */
export function dataPath(pathname: string): string {
  const normalized = pathname.replace(/\/+$/, '')
  return `${DATA_PREFIX}${normalized}${DATA_SUFFIX}`
}

interface PrerenderModule {
  prerender?: boolean
  entries?: () =>
    | readonly Record<string, string>[]
    | Promise<readonly Record<string, string>[]>
}

/**
 * The paths to prerender: every page whose module exports `prerender = true`
 * (or every page, with `all`). A dynamic page lists its params with
 * `entries`; without them it is skipped and reported in `skipped`.
 */
export async function prerenderPaths(
  app: {
    pages: readonly PageEntry[]
    modules: Readonly<Record<string, () => Promise<unknown>>>
  },
  all = false,
): Promise<{ paths: string[]; skipped: string[] }> {
  const paths: string[] = []
  const skipped: string[] = []
  for (const page of app.pages) {
    const module = (await app.modules[page.id]?.()) as
      PrerenderModule | undefined
    if (!module || (!all && module.prerender !== true)) continue
    if (!/[:*]/.test(page.pattern)) {
      paths.push(page.pattern)
      continue
    }
    const entries = module.entries ? await module.entries() : undefined
    if (!entries) {
      skipped.push(page.pattern)
      continue
    }
    for (const params of entries)
      paths.push(formatPattern(page.pattern, params))
  }
  return { paths: [...new Set(paths)], skipped }
}

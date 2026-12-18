/**
 * Page matching for the handler's data, action, and prerender paths. It ranks
 * and matches exactly as `@benosjs/router` does (static over param over
 * splat, segment by segment; case-insensitive; a splat needs at least one
 * segment), so the page the handler picks is the page the router renders.
 */

export interface PageEntry {
  /** The page's route id. */
  readonly id: string
  /** The router path, such as `/projects/:id`. */
  readonly pattern: string
  /** Route ids from the outermost layout to the page. */
  readonly branch: readonly string[]
}

interface Compiled {
  page: PageEntry
  segments: readonly string[]
  rank: readonly number[]
}

const segmentsOf = (path: string): string[] =>
  path === '/' ? [] : path.slice(1).split('/')

function compile(page: PageEntry): Compiled {
  const segments = segmentsOf(page.pattern)
  return {
    page,
    segments,
    rank: segments.map((segment) =>
      segment.startsWith('*') ? 1 : segment.startsWith(':') ? 2 : 3,
    ),
  }
}

function compare(a: Compiled, b: Compiled): number {
  for (let i = 0; i < Math.max(a.rank.length, b.rank.length); i++)
    if (a.rank[i] !== b.rank[i]) return (b.rank[i] ?? 0) - (a.rank[i] ?? 0)
  return 0
}

export interface PageMatch {
  page: PageEntry
  params: Record<string, string>
}

export type Matcher = (pathname: string) => PageMatch | null

export function createMatcher(pages: readonly PageEntry[]): Matcher {
  const compiled = pages.map(compile).sort(compare)
  return (pathname) => {
    const normalized = pathname.replace(/\/+$/, '') || '/'
    const raw = segmentsOf(normalized)
    outer: for (const entry of compiled) {
      const params: Record<string, string> = {}
      let index = 0
      for (const segment of entry.segments) {
        if (segment.startsWith('*')) {
          if (index === raw.length) continue outer
          params[segment.slice(1)] = raw
            .slice(index)
            .map((part) => safeDecode(part))
            .join('/')
          index = raw.length
          break
        }
        const part = raw[index]
        if (part === undefined) continue outer
        const decoded = safeDecode(part)
        if (segment.startsWith(':')) params[segment.slice(1)] = decoded
        else if (decoded.toLowerCase() !== segment.toLowerCase()) continue outer
        index++
      }
      if (index === raw.length) return { page: entry.page, params }
    }
    return null
  }
}

function safeDecode(part: string): string {
  try {
    return decodeURIComponent(part)
  } catch {
    return part
  }
}

/** Fills a pattern's params, encoding each segment, for prerendering and redirects. */
export function formatPattern(
  pattern: string,
  params: Readonly<Record<string, string>>,
): string {
  const parts = segmentsOf(pattern).map((segment) => {
    if (!segment.startsWith(':') && !segment.startsWith('*')) return segment
    const value = params[segment.slice(1)]
    if (!value)
      throw new Error(
        `Missing route parameter ${segment.slice(1)} for ${pattern}`,
      )
    return segment.startsWith('*')
      ? value.split('/').map(encodeURIComponent).join('/')
      : encodeURIComponent(value)
  })
  return '/' + parts.join('/')
}

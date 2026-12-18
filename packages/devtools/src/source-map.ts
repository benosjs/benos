import type { StackFrame } from './recording.js'

/**
 * Resolves a stack frame of the page to its original source through the
 * module's source map (docs/architecture/devtools.md, section 2). Runs only
 * when the user opens a write's frame, and reads only from the page's own
 * origin: the module, then its map (inline, as Vite serves them, or a URL).
 */
export interface ResolvedFrame {
  source: string
  line: number
  column: number
  name?: string
}

export interface RawMap {
  version: number
  sources: string[]
  sourceRoot?: string
  names?: string[]
  mappings: string
}

const BASE64 =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const DIGITS = new Map([...BASE64].map((char, index) => [char, index]))

/** Decodes one mappings segment's VLQ fields. */
function decodeSegment(segment: string): number[] {
  const values: number[] = []
  let value = 0
  let shift = 0
  for (const char of segment) {
    const digit = DIGITS.get(char)
    if (digit === undefined) throw new Error('Invalid source map')
    value += (digit & 31) << shift
    if (digit & 32) {
      shift += 5
      continue
    }
    values.push(value & 1 ? -(value >>> 1) : value >>> 1)
    value = 0
    shift = 0
  }
  return values
}

/**
 * The original position of a generated one (1-based line and column, as
 * stack frames print them): the last mapping on that line at or before the
 * column.
 */
export function originalPosition(
  map: RawMap,
  line: number,
  column: number,
): ResolvedFrame | null {
  const lines = map.mappings.split(';')
  let source = 0
  let originalLine = 0
  let originalColumn = 0
  let name = 0
  let best: ResolvedFrame | null = null
  for (let index = 0; index < lines.length && index < line; index++) {
    let generatedColumn = 0
    for (const segment of (lines[index] as string).split(',')) {
      if (!segment) continue
      const fields = decodeSegment(segment)
      generatedColumn += fields[0] ?? 0
      if (fields.length < 4) continue
      source += fields[1] as number
      originalLine += fields[2] as number
      originalColumn += fields[3] as number
      if (fields.length >= 5) name += fields[4] as number
      if (index !== line - 1 || generatedColumn > column - 1) continue
      const root = map.sourceRoot ? map.sourceRoot.replace(/\/?$/, '/') : ''
      best = {
        source: `${root}${map.sources[source] ?? ''}`,
        line: originalLine + 1,
        column: originalColumn + 1,
      }
      const named = fields.length >= 5 ? map.names?.[name] : undefined
      if (named) best.name = named
    }
  }
  return best
}

function decodeBase64(text: string): string {
  const binary = atob(text)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

/** The map a module's last `sourceMappingURL` comment names. */
export async function mapOf(
  code: string,
  moduleUrl: string,
  fetcher: (url: string) => Promise<string>,
): Promise<RawMap | null> {
  const matches = [...code.matchAll(/[#@]\s*sourceMappingURL=(\S+)/g)]
  const reference = matches.at(-1)?.[1]
  if (!reference) return null
  const inline = /^data:application\/json[^,]*?;base64,(.*)$/.exec(reference)
  const text = inline
    ? decodeBase64(inline[1] as string)
    : await fetcher(new URL(reference, moduleUrl).href)
  const map = JSON.parse(text) as RawMap
  if (typeof map.mappings !== 'string' || !Array.isArray(map.sources))
    return null
  return map
}

function sameOrigin(url: string): boolean {
  const origin = globalThis.location?.origin
  try {
    return origin !== undefined && new URL(url).origin === origin
  } catch {
    return false
  }
}

async function fetchText(url: string): Promise<string> {
  if (!sameOrigin(url)) throw new Error('Only the page’s own modules resolve')
  const response = await fetch(url, { credentials: 'same-origin' })
  if (!response.ok) throw new Error(`${response.status} for ${url}`)
  return response.text()
}

export async function resolveFrame(
  frame: StackFrame,
  fetcher: (url: string) => Promise<string> = fetchText,
): Promise<ResolvedFrame | null> {
  if (
    typeof frame !== 'object' ||
    frame === null ||
    typeof frame.url !== 'string' ||
    typeof frame.line !== 'number' ||
    typeof frame.column !== 'number'
  )
    throw new Error('Missing frame')
  const code = await fetcher(frame.url)
  const map = await mapOf(code, frame.url, fetcher)
  return map ? originalPosition(map, frame.line, frame.column) : null
}

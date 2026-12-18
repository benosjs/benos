import { signal } from '@benosjs/core'
import type { Preview } from '@benosjs/devtools'

/** The message of a rejected request, for an inline error. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  return 'The request failed'
}

/** Joins the truthy class names. */
export function cx(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(' ')
}

/** Equality for flat records such as `OwnerSummary` and `NodeSummary`. */
export function shallowEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  const keys = Object.keys(left)
  if (keys.length !== Object.keys(right).length) return false
  return keys.every((key) => Object.is(left[key], right[key]))
}

export function sameList(
  a: readonly string[] | null,
  b: readonly string[] | null,
): boolean {
  if (a === b) return true
  if (!a || !b || a.length !== b.length) return false
  return a.every((value, index) => value === b[index])
}

export function count(value: number): string {
  return value.toLocaleString('en-US')
}

export type EditParse =
  { ok: true; value: unknown } | { ok: false; message: string }

/** Parses the Edit field: a JSON value, or the word `undefined`. */
export function parseEditValue(text: string): EditParse {
  const trimmed = text.trim()
  if (trimmed === 'undefined') return { ok: true, value: undefined }
  if (trimmed === '')
    return { ok: false, message: 'Enter a JSON value, or undefined.' }
  try {
    return { ok: true, value: JSON.parse(trimmed) as unknown }
  } catch {
    return {
      ok: false,
      message: 'Not valid JSON. Strings need double quotes: "text".',
    }
  }
}

/** A JSON value equal to a preview, when the preview holds all of it. */
function jsonValue(preview: Preview): { value: unknown } | null {
  switch (preview.t) {
    case 'null':
      return { value: null }
    case 'boolean':
      return { value: preview.v }
    case 'number': {
      const value = Number(preview.v)
      return Number.isFinite(value) ? { value } : null
    }
    case 'string':
      return preview.length === undefined ? { value: preview.v } : null
    case 'object': {
      if (
        preview.summary !== undefined ||
        !Array.isArray(preview.entries) ||
        preview.more
      )
        return null
      if (preview.class !== 'Array' && preview.class !== 'Object') return null
      const entries: Array<[string, unknown]> = []
      for (const [key, entry] of preview.entries) {
        const inner = jsonValue(entry)
        if (!inner) return null
        entries.push([key, inner.value])
      }
      return {
        value:
          preview.class === 'Array'
            ? entries.map(([, value]) => value)
            : Object.fromEntries(entries),
      }
    }
    default:
      return null
  }
}

/** The text an Edit field starts with: the current value as JSON, if known. */
export function editText(preview: Preview | undefined): string {
  if (!preview) return ''
  if (preview.t === 'undefined') return 'undefined'
  const json = jsonValue(preview)
  return json ? JSON.stringify(json.value) : ''
}

/** The CSS class that colors a value, as a console does. */
export function previewClass(preview: Preview): string {
  switch (preview.t) {
    case 'string':
      return 'v-string'
    case 'number':
    case 'bigint':
      return 'v-number'
    case 'boolean':
      return 'v-keyword'
    case 'undefined':
    case 'null':
      return 'v-null'
    case 'symbol':
      return 'v-symbol'
    case 'function':
      return 'v-function'
    case 'getter':
    case 'cycle':
    case 'unreadable':
      return 'v-muted'
    default:
      return 'v-object'
  }
}

/** A value in one short token, as nested entries appear in a summary line. */
export function shortText(preview: Preview, limit = 40): string {
  switch (preview.t) {
    case 'undefined':
      return 'undefined'
    case 'null':
      return 'null'
    case 'boolean':
      return String(preview.v)
    case 'number':
    case 'bigint':
    case 'symbol':
      return String(preview.v)
    case 'string': {
      const text = String(preview.v)
      // The agent cut strings over 200 characters; `length` is the full one.
      return text.length > limit || preview.length !== undefined
        ? `"${text.slice(0, limit)}…"`
        : `"${text}"`
    }
    case 'function':
      return `ƒ ${String(preview.name)}`.trimEnd()
    case 'object':
      return objectLabel(preview, true)
    case 'getter':
      return '(…)'
    case 'cycle':
      return '[cycle]'
    case 'unreadable':
      return `‹${String(preview.reason)}›`
    default:
      return '‹unknown›'
  }
}

type ObjectPreview = Extract<Preview, { t: 'object' }>

/**
 * The head of an object's line: `Array(3)`, `Map(2)`, `Point`, or the
 * summary of a Date, Error, or DOM node. `short` is the form used inside
 * another value's line.
 */
export function objectLabel(preview: ObjectPreview, short = false): string {
  if (preview.summary !== undefined) return String(preview.summary)
  const name = String(preview.class)
  const sized =
    preview.size !== undefined ? `${name}(${String(preview.size)})` : name
  if (name === 'Array' || name === 'Map' || name === 'Set') return sized
  if (name === 'Object') return short ? '{…}' : ''
  return sized
}

/** Whether an object's line uses `[ ]` (arrays) or `{ }`. */
export function bracketsOf(preview: ObjectPreview): [string, string] {
  return preview.class === 'Array' ? ['[', ']'] : ['{', '}']
}

/** The separator between an entry's key and its value. */
export function entrySeparator(preview: ObjectPreview): string {
  return preview.class === 'Map' ? ' => ' : ': '
}

/** Whether a key is shown in a summary line (array and Set indices are not). */
export function showsKeys(preview: ObjectPreview): boolean {
  return preview.class !== 'Array' && preview.class !== 'Set'
}

/** Whether a triangle can open the object. */
export function expandable(preview: ObjectPreview): boolean {
  if (preview.summary !== undefined) return false
  if (!Array.isArray(preview.entries)) return true
  return preview.entries.length > 0 || Boolean(preview.more)
}

/**
 * Shortens source locations relative to the longest directory every location
 * seen so far shares (docs/architecture/devtools.md, section 2).
 */
export function createLocFormatter(): {
  see(loc: string | undefined): void
  format(loc: string): string
} {
  const prefix = signal<string | null>(null)
  const directoryOf = (loc: string): string => {
    const cut = Math.max(loc.lastIndexOf('/'), loc.lastIndexOf('\\'))
    return cut === -1 ? '' : loc.slice(0, cut + 1)
  }
  return {
    see(loc) {
      if (!loc) return
      const directory = directoryOf(loc)
      const current = prefix()
      if (current === null) {
        prefix.set(directory)
        return
      }
      let length = 0
      while (
        length < current.length &&
        length < directory.length &&
        current[length] === directory[length]
      )
        length++
      const shared = directoryOf(current.slice(0, length))
      if (shared !== current) prefix.set(shared)
    },
    format(loc) {
      const current = prefix()
      return current && loc.startsWith(current)
        ? loc.slice(current.length)
        : loc
    },
  }
}

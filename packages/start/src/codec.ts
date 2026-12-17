/**
 * The wire codec for loader data, action data, and server functions: JSON
 * plus the values JSON drops or changes (`undefined`, `Date`, `Map`, `Set`,
 * `BigInt`, non-finite numbers, `-0`). Class instances, functions, symbols,
 * and cycles are rejected, so what the browser decodes has the type the
 * server returned. Tagged values are objects with a `$t` key; a plain object
 * that has its own `$t` key is wrapped so it cannot be mistaken for a tag.
 */

type Tagged =
  | { $t: 'u' }
  | { $t: 'D'; v: string }
  | { $t: 'M'; v: [unknown, unknown][] }
  | { $t: 'S'; v: unknown[] }
  | { $t: 'B'; v: string }
  | { $t: 'N'; v: 'NaN' | 'Infinity' | '-Infinity' | '-0' }
  | { $t: 'O'; v: Record<string, unknown> }

function toWire(value: unknown, path: string, seen: Set<object>): unknown {
  switch (typeof value) {
    case 'undefined':
      return { $t: 'u' }
    case 'string':
    case 'boolean':
      return value
    case 'number':
      if (Number.isNaN(value)) return { $t: 'N', v: 'NaN' }
      if (value === Infinity) return { $t: 'N', v: 'Infinity' }
      if (value === -Infinity) return { $t: 'N', v: '-Infinity' }
      if (Object.is(value, -0)) return { $t: 'N', v: '-0' }
      return value
    case 'bigint':
      return { $t: 'B', v: value.toString() }
    case 'object':
      break
    default:
      throw new TypeError(`Cannot encode a ${typeof value} at ${path}`)
  }
  if (value === null) return null
  if (seen.has(value)) throw new TypeError(`Cannot encode a cycle at ${path}`)
  seen.add(value)
  try {
    if (Array.isArray(value)) {
      const out: unknown[] = []
      for (let index = 0; index < value.length; index++)
        out.push(toWire(value[index], `${path}[${index}]`, seen))
      return out
    }
    if (value instanceof Date) {
      const time = value.getTime()
      return {
        $t: 'D',
        v: Number.isNaN(time) ? 'Invalid' : value.toISOString(),
      }
    }
    if (value instanceof Map) {
      const entries: [unknown, unknown][] = []
      let index = 0
      for (const [key, item] of value) {
        entries.push([
          toWire(key, `${path}<key ${index}>`, seen),
          toWire(item, `${path}<value ${index}>`, seen),
        ])
        index++
      }
      return { $t: 'M', v: entries }
    }
    if (value instanceof Set) {
      const items: unknown[] = []
      let index = 0
      for (const item of value)
        items.push(toWire(item, `${path}<${index++}>`, seen))
      return { $t: 'S', v: items }
    }
    const prototype = Object.getPrototypeOf(value)
    if (prototype !== Object.prototype && prototype !== null)
      throw new TypeError(
        `Cannot encode a ${prototype?.constructor?.name ?? 'class'} instance at ${path}; return plain objects`,
      )
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(value))
      out[key] = toWire(
        (value as Record<string, unknown>)[key],
        `${path}.${key}`,
        seen,
      )
    return Object.hasOwn(out, '$t') ? { $t: 'O', v: out } : out
  } finally {
    seen.delete(value)
  }
}

function fromWire(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(fromWire)
  const record = value as Record<string, unknown>
  if (typeof record.$t === 'string') {
    const tagged = record as Tagged
    switch (tagged.$t) {
      case 'u':
        return undefined
      case 'D':
        return new Date(tagged.v === 'Invalid' ? NaN : tagged.v)
      case 'M':
        return new Map(
          tagged.v.map(([key, item]) => [fromWire(key), fromWire(item)]),
        )
      case 'S':
        return new Set(tagged.v.map(fromWire))
      case 'B':
        return BigInt(tagged.v)
      case 'N':
        return tagged.v === '-0' ? -0 : Number(tagged.v)
      case 'O':
        return decodeObject(tagged.v)
    }
  }
  return decodeObject(record)
}

function decodeObject(
  record: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(record)) {
    // JSON.parse never makes an own __proto__ setter call, but assigning
    // one here would: define it as data instead.
    if (key === '__proto__')
      Object.defineProperty(out, key, {
        value: fromWire(record[key]),
        enumerable: true,
        writable: true,
        configurable: true,
      })
    else out[key] = fromWire(record[key])
  }
  return out
}

/** Encodes a value to its wire JSON. Throws a TypeError naming the path of an unsupported value. */
export function encode(value: unknown): string {
  return JSON.stringify(toWire(value, '$', new Set()))
}

/** Decodes wire JSON produced by `encode`. */
export function decode<T = unknown>(text: string): T {
  return fromWire(JSON.parse(text)) as T
}

/** Encodes to wire form without stringifying, for embedding inside a larger JSON document. */
export function toWireValue(value: unknown): unknown {
  return toWire(value, '$', new Set())
}

/** Decodes a value already parsed from JSON. */
export function fromWireValue<T = unknown>(value: unknown): T {
  return fromWire(value) as T
}

/** JSON that is inert inside an HTML `<script>` element. */
export function scriptSafe(json: string): string {
  return json.replace(/[<\u2028\u2029]/g, (c) =>
    c === '<' ? '\\u003c' : c === '\u2028' ? '\\u2028' : '\\u2029',
  )
}

/** Attribute-safe text: escapes `&`, `"`, `<`, and `>`. */
export function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** Text-safe content: escapes `&`, `<`, and `>`. */
export function escapeText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

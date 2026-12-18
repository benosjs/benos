import type { Preview } from './protocol.js'

/**
 * Previews app values without running app code: no getters, `toString`,
 * `toJSON`, or iterators of user objects are called (docs/architecture/
 * devtools.md, section 3). A `Proxy` cannot be detected and may run its traps.
 */
export interface PreviewContext {
  /** Gives an object a handle the panel can expand later. */
  handle(value: object): string
  /** The devtools id of a Benos accessor's node, if `value` is one. */
  nodeId(value: unknown): string | undefined
}

export const STRING_LIMIT = 200
export const ENTRY_LIMIT = 50

const objectToString = Object.prototype.toString
const describe = Object.getOwnPropertyDescriptor
const mapSize = describe(Map.prototype, 'size')?.get
const setSize = describe(Set.prototype, 'size')?.get
const mapEntries = Map.prototype.entries
const setValues = Set.prototype.values

function className(value: object): string {
  try {
    const prototype = Object.getPrototypeOf(value) as object | null
    if (prototype === null) return 'Object'
    const constructor = describe(prototype, 'constructor')?.value as unknown
    if (typeof constructor === 'function') {
      const name = describe(constructor, 'name')?.value
      if (typeof name === 'string' && name) return name
    }
  } catch {
    // A proxy's getPrototypeOf trap may throw.
  }
  return objectToString.call(value).slice(8, -1)
}

/** A function's own `name`, read without invoking anything. */
function functionName(value: object): string {
  const name = describe(value, 'name')?.value
  return typeof name === 'string' ? name : ''
}

function nodeSummary(value: Node): string | undefined {
  if (typeof Node === 'undefined' || !(value instanceof Node)) return undefined
  if (value.nodeType === 1) {
    const element = value as Element
    const id = element.id ? `#${element.id}` : ''
    const classes =
      typeof element.className === 'string' && element.className.trim()
        ? `.${element.className.trim().split(/\s+/).join('.')}`
        : ''
    return `<${element.localName}${id}${classes}>`
  }
  if (value.nodeType === 3) return `#text ${JSON.stringify(value.nodeValue)}`
  if (value.nodeType === 8) return `<!--${value.nodeValue ?? ''}-->`
  return value.nodeName
}

function summary(value: object, kind: string): string | undefined {
  try {
    if (kind === 'Date') {
      const time = Date.prototype.getTime.call(value)
      return Number.isNaN(time)
        ? 'Invalid Date'
        : Date.prototype.toISOString.call(value)
    }
    if (kind === 'RegExp') return RegExp.prototype.toString.call(value)
    if (kind === 'Error') {
      const name = describe(value, 'name')?.value ?? className(value)
      const message = describe(value, 'message')?.value
      return typeof message === 'string'
        ? `${String(name)}: ${message}`
        : String(name)
    }
    if (kind === 'Promise') return 'Promise'
    return nodeSummary(value as Node)
  } catch {
    return undefined
  }
}

function tagOf(value: object): string {
  return objectToString.call(value).slice(8, -1)
}

/** How a Map key is shown, and matched again by `follow`. */
function keyLabel(key: unknown): string {
  if (typeof key === 'string') return key
  if (typeof key === 'symbol') return key.toString()
  if (typeof key === 'function') return `ƒ ${functionName(key)}`
  if (typeof key === 'object' && key !== null) return `{${className(key)}}`
  return String(key)
}

export function previewPrimitive(value: unknown): Preview | undefined {
  switch (typeof value) {
    case 'undefined':
      return { t: 'undefined' }
    case 'boolean':
      return { t: 'boolean', v: value }
    case 'number':
      return { t: 'number', v: Object.is(value, -0) ? '-0' : String(value) }
    case 'bigint':
      return { t: 'bigint', v: `${value}n` }
    case 'symbol':
      return { t: 'symbol', v: value.toString() }
    case 'string':
      return value.length > STRING_LIMIT
        ? { t: 'string', v: value.slice(0, STRING_LIMIT), length: value.length }
        : { t: 'string', v: value }
    default:
      return value === null ? { t: 'null' } : undefined
  }
}

/**
 * Previews `value` with `depth` levels of entries (1: the value's own
 * entries, each of them summarized without entries).
 */
export function preview(
  value: unknown,
  context: PreviewContext,
  depth = 1,
  seen: Set<object> = new Set(),
): Preview {
  const primitive = previewPrimitive(value)
  if (primitive) return primitive
  if (typeof value === 'function') {
    const node = context.nodeId(value)
    return node
      ? {
          t: 'function',
          name: functionName(value),
          handle: context.handle(value),
          node,
        }
      : {
          t: 'function',
          name: functionName(value),
          handle: context.handle(value),
        }
  }
  const object = value as object
  if (seen.has(object)) return { t: 'cycle' }
  const tag = tagOf(object)
  const kind =
    tag === 'Error' || tag === 'Date' || tag === 'RegExp' || tag === 'Promise'
      ? tag
      : className(object)
  const result: Extract<Preview, { t: 'object' }> = {
    t: 'object',
    class: kind,
    handle: context.handle(object),
  }
  const text = summary(object, tag)
  if (text !== undefined) result.summary = text
  try {
    if (tag === 'Map' && mapSize) result.size = mapSize.call(object) as number
    else if (tag === 'Set' && setSize)
      result.size = setSize.call(object) as number
    else if (Array.isArray(object)) result.size = object.length
  } catch {
    // Not a real Map or Set.
  }
  if (depth <= 0 || text !== undefined) return result
  seen.add(object)
  try {
    const entries: Array<[string, Preview]> = []
    let total = 0
    const add = (key: string, entry: Preview): void => {
      total++
      if (entries.length < ENTRY_LIMIT) entries.push([key, entry])
    }
    const child = (entry: unknown): Preview =>
      preview(entry, context, depth - 1, seen)
    if (tag === 'Map') {
      for (const [key, entry] of mapEntries.call(
        object as Map<unknown, unknown>,
      )) {
        add(keyLabel(key), child(entry))
        if (total > ENTRY_LIMIT) break
      }
    } else if (tag === 'Set') {
      let index = 0
      for (const entry of setValues.call(object as Set<unknown>)) {
        add(String(index++), child(entry))
        if (total > ENTRY_LIMIT) break
      }
    } else {
      for (const key of Reflect.ownKeys(object)) {
        if (Array.isArray(object) && key === 'length') continue
        const property = describe(object, key)
        if (!property) continue
        const name = typeof key === 'symbol' ? key.toString() : key
        if (property.get || property.set) add(name, { t: 'getter', name })
        else add(name, child(property.value))
      }
    }
    if (result.size !== undefined) total = Math.max(total, result.size)
    result.entries = entries
    if (total > entries.length) result.more = total - entries.length
  } catch (error) {
    return {
      t: 'unreadable',
      reason: error instanceof Error ? error.message : 'unreadable',
    }
  } finally {
    seen.delete(object)
  }
  return result
}

/**
 * Follows `path` from `root` through data properties and Map/Set entries
 * only. Returns `found: false` at an accessor, so expanding never invokes a
 * getter.
 */
export function follow(
  root: unknown,
  path: readonly string[],
): { found: true; value: unknown } | { found: false; reason: string } {
  let current = root
  for (const key of path) {
    if (
      (typeof current !== 'object' && typeof current !== 'function') ||
      current === null
    )
      return { found: false, reason: `no property ${key}` }
    const tag = tagOf(current)
    if (tag === 'Map') {
      let next: unknown
      let found = false
      for (const [entryKey, entry] of mapEntries.call(
        current as Map<unknown, unknown>,
      )) {
        if (keyLabel(entryKey) === key) {
          next = entry
          found = true
          break
        }
      }
      if (!found) return { found: false, reason: `no entry ${key}` }
      current = next
      continue
    }
    if (tag === 'Set') {
      const index = Number(key)
      let position = 0
      let found = false
      for (const entry of setValues.call(current as Set<unknown>)) {
        if (position++ === index) {
          current = entry
          found = true
          break
        }
      }
      if (!found) return { found: false, reason: `no entry ${key}` }
      continue
    }
    const property =
      describe(current, key) ??
      Reflect.ownKeys(current)
        .filter((own): own is symbol => typeof own === 'symbol')
        .map(
          (own) => [own.toString(), describe(current as object, own)] as const,
        )
        .find(([name]) => name === key)?.[1]
    if (!property) return { found: false, reason: `no property ${key}` }
    if (property.get || property.set)
      return { found: false, reason: `${key} is a getter` }
    current = property.value
  }
  return { found: true, value: current }
}

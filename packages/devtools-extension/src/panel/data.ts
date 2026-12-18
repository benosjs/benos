import type {
  BindingSummary,
  ElementInspection,
  Graph,
  NodeDetails,
  NodeSummary,
  OwnerDetails,
  OwnerSummary,
  Preview,
  RootSummary,
} from '@benosjs/devtools'

/**
 * Checks what the agent sends before the panel uses it. The agent runs in the
 * inspected page, so a hostile page can answer in its place: anything with
 * the wrong shape is dropped or replaced here, and the views render every
 * string as text.
 */

/** An owner as the tree shows it; roots also carry their kind and host. */
export type TreeSummary = OwnerSummary & {
  rootKind?: RootSummary['rootKind']
  host?: string
}

type Record_ = Record<string, unknown>

function isRecord(value: unknown): value is Record_ {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}

function list<T>(value: unknown, item: (entry: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return []
  const result: T[] = []
  for (const entry of value) {
    const checked = item(entry)
    if (checked !== null) result.push(checked)
  }
  return result
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : 0
}

/** Copies the optional string fields that are strings. */
function optional<T extends object>(
  target: T,
  source: Record_,
  keys: readonly string[],
): T {
  for (const key of keys) {
    const value = text(source[key])
    if (value !== undefined) (target as Record_)[key] = value
  }
  return target
}

export function preview(value: unknown): Preview {
  if (!isRecord(value) || typeof value.t !== 'string')
    return { t: 'unreadable', reason: 'invalid preview' }
  switch (value.t) {
    case 'undefined':
    case 'null':
    case 'cycle':
      return { t: value.t }
    case 'boolean':
      return { t: 'boolean', v: value.v === true }
    case 'number':
    case 'bigint':
    case 'symbol':
      return { t: value.t, v: String(value.v) }
    case 'string': {
      const result: Preview = { t: 'string', v: String(value.v) }
      if (typeof value.length === 'number') result.length = value.length
      return result
    }
    case 'function': {
      const result: Preview = {
        t: 'function',
        name: String(value.name ?? ''),
        handle: String(value.handle ?? ''),
      }
      const node = text(value.node)
      if (node) result.node = node
      return result
    }
    case 'getter':
      return { t: 'getter', name: String(value.name ?? '') }
    case 'unreadable':
      return { t: 'unreadable', reason: String(value.reason ?? 'unreadable') }
    case 'object': {
      const result: Extract<Preview, { t: 'object' }> = {
        t: 'object',
        class: String(value.class ?? 'Object'),
        handle: String(value.handle ?? ''),
      }
      const summary = text(value.summary)
      if (summary !== undefined) result.summary = summary
      if (typeof value.size === 'number') result.size = value.size
      if (Array.isArray(value.entries)) result.entries = entries(value.entries)
      const more = count(value.more)
      if (more) result.more = more
      return result
    }
    default:
      return { t: 'unreadable', reason: 'unknown preview' }
  }
}

export function entries(value: unknown): Array<[string, Preview]> {
  return list(value, (entry) =>
    Array.isArray(entry) && entry.length === 2
      ? [String(entry[0]), preview(entry[1])]
      : null,
  )
}

export function ownerSummary(value: unknown): TreeSummary | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null
  const kind = text(value.kind) ?? 'owner'
  const summary: TreeSummary = {
    id: value.id,
    kind,
    name: text(value.name) ?? kind,
    disposed: value.disposed === true,
    children: count(value.children),
  }
  optional(summary, value, ['control', 'key', 'loc', 'host'])
  if (
    value.rootKind === 'render' ||
    value.rootKind === 'root' ||
    value.rootKind === 'synthetic'
  )
    summary.rootKind = value.rootKind
  return summary
}

export function childrenPage(
  value: unknown,
): { total: number; children: TreeSummary[] } | null {
  if (!isRecord(value)) return null
  const children = list(value.children, ownerSummary)
  return { total: Math.max(count(value.total), children.length), children }
}

export function nodeSummary(value: unknown): NodeSummary | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null
  const kind =
    value.kind === 'state' ||
    value.kind === 'computed' ||
    value.kind === 'effect'
      ? value.kind
      : 'state'
  const summary: NodeSummary = {
    id: value.id,
    kernelId: typeof value.kernelId === 'number' ? value.kernelId : 0,
    kind,
    name: text(value.name) ?? value.id,
  }
  if (value.tier === 'render' || value.tier === 'user')
    summary.tier = value.tier
  optional(summary, value, ['loc', 'status'])
  if ('value' in value) summary.value = preview(value.value)
  if (typeof value.version === 'number') summary.version = value.version
  if (typeof value.live === 'boolean') summary.live = value.live
  if (typeof value.fresh === 'boolean') summary.fresh = value.fresh
  if (value.editable === true) summary.editable = true
  return summary
}

export function bindingSummary(value: unknown): BindingSummary | null {
  if (!isRecord(value)) return null
  const kind =
    value.kind === 'attribute' ||
    value.kind === 'text' ||
    value.kind === 'child' ||
    value.kind === 'event'
      ? value.kind
      : 'child'
  const binding: BindingSummary = {
    kind,
    target: text(value.target) ?? '?',
    reads: strings(value.reads),
  }
  optional(binding, value, ['node', 'name', 'element', 'loc'])
  return binding
}

export function ownerDetails(value: unknown): OwnerDetails | null {
  const summary = ownerSummary(value)
  if (!summary || !isRecord(value)) return null
  const details: OwnerDetails = {
    ...summary,
    boundary: value.boundary === true,
    pendingMounts: count(value.pendingMounts),
    signals: list(value.signals, nodeSummary),
    computations: list(value.computations, nodeSummary),
    bindings: list(value.bindings, bindingSummary),
    contexts: entries(value.contexts),
  }
  optional(details, value, ['parent', 'definition', 'propsHandle'])
  if (Array.isArray(value.props)) details.props = entries(value.props)
  return details
}

export function nodeDetails(value: unknown): NodeDetails | null {
  const summary = nodeSummary(value)
  if (!summary || !isRecord(value)) return null
  const details: NodeDetails = {
    ...summary,
    sources: strings(value.sources),
    subscribers: strings(value.subscribers),
  }
  optional(details, value, ['owner', 'createdIn'])
  const binding = bindingSummary(value.binding)
  if (binding) details.binding = binding
  if ('error' in value && value.error !== undefined)
    details.error = preview(value.error)
  return details
}

export function graph(value: unknown): Graph | null {
  if (!isRecord(value)) return null
  return {
    root: text(value.root) ?? '',
    nodes: list(value.nodes, nodeSummary),
    edges: list(value.edges, (edge) =>
      Array.isArray(edge) &&
      typeof edge[0] === 'string' &&
      typeof edge[1] === 'string'
        ? ([edge[0], edge[1]] as [string, string])
        : null,
    ),
  }
}

export function inspection(value: unknown): ElementInspection | null {
  if (!isRecord(value)) return null
  const result: ElementInspection = {
    element: text(value.element) ?? 'element',
    elementId: text(value.elementId) ?? '',
    bindings: list(value.bindings, bindingSummary),
  }
  const owner = text(value.owner)
  if (owner) result.owner = owner
  return result
}

/** The `values` event: node id → summary. */
export function values(value: unknown): NodeSummary[] {
  if (!isRecord(value)) return []
  const result: NodeSummary[] = []
  for (const [id, entry] of Object.entries(value)) {
    const summary = nodeSummary(entry)
    if (summary && summary.id === id) result.push(summary)
  }
  return result
}

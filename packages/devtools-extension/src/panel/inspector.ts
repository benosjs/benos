import {
  batch,
  computed,
  signal,
  untrack,
  type ReadonlySignal,
  type Signal,
} from '@benosjs/core'
import type {
  BindingSummary,
  Graph,
  HighlightTarget,
  Method,
  NodeDetails,
  NodeSummary,
  OwnerDetails,
  Preview,
} from '@benosjs/devtools'
import type { PanelConnection } from '../connection.js'
import * as data from './data.js'
import type { TreeSummary } from './data.js'
import {
  createLocFormatter,
  errorMessage,
  sameList,
  shallowEqual,
} from './format.js'

/** Children loaded per `tree.children` request. */
export const PAGE = 200
/** `tree.stale` events arriving closer together than this refresh once. */
export const STALE_DELAY = 100
/** How long a changed value stays marked. */
export const FLASH_MS = 900
/** Bindings listed before "Show all". */
export const BINDING_LIMIT = 200
/** Nodes looked up by id for one view, to name its links. */
export const LOOKUP_LIMIT = 100
/** Nodes kept for naming links and live values before unused ones go. */
export const NODE_CACHE = 2000

export interface TreeEntry {
  readonly id: string
  /** The owner above it in the tree; `null` for a root. */
  parent: string | null
  readonly summary: Signal<TreeSummary>
  readonly expanded: Signal<boolean>
  /** Loaded child ids, `null` until the first page arrives. */
  readonly children: Signal<readonly string[] | null>
  readonly total: Signal<number>
  readonly loading: Signal<boolean>
  readonly error: Signal<string | null>
}

/** One visible line of the owner tree. */
export type TreeRow =
  | { type: 'owner'; key: string; id: string; depth: number; match: boolean }
  | { type: 'group'; key: string; depth: number; count: number }
  | {
      type: 'more'
      key: string
      owner: string
      depth: number
      shown: number
      total: number
    }
  | {
      type: 'note'
      key: string
      owner: string
      depth: number
      text: string
      error: boolean
    }

/** What the panel knows of one reactive node, kept current by `values`. */
export interface NodeEntry {
  readonly id: string
  readonly summary: Signal<NodeSummary | undefined>
  /** Odd or even while a change is being shown, 0 otherwise. */
  readonly flash: Signal<number>
  lookup: 'none' | 'pending' | 'done'
  timer: ReturnType<typeof setTimeout> | undefined
}

interface ViewBase {
  readonly id: string
  readonly loading: Signal<boolean>
  readonly error: Signal<string | null>
  seq: number
}

export interface OwnerView extends ViewBase {
  readonly kind: 'owner'
  readonly details: Signal<OwnerDetails | null>
  readonly allBindings: Signal<boolean>
}

export interface NodeView extends ViewBase {
  readonly kind: 'node'
  readonly details: Signal<NodeDetails | null>
  readonly graph: Signal<Graph | null>
}

/** One page of the details pane; the pane keeps a stack of them. */
export type View = OwnerView | NodeView

export interface InvokeTarget {
  handle: string
  path: string[]
}

export interface Inspector {
  // the owner tree
  readonly rows: ReadonlySignal<readonly TreeRow[]>
  readonly rootsLoaded: ReadonlySignal<boolean>
  readonly rootsError: ReadonlySignal<string | null>
  readonly filter: Signal<string>
  readonly selected: ReadonlySignal<string | null>
  /** The row the tree's keyboard focus is on. */
  readonly active: Signal<string | null>
  readonly detachedOpen: Signal<boolean>
  entry(id: string): TreeEntry | undefined
  toggle(id: string): void
  expand(id: string): void
  collapse(id: string): void
  loadMore(id: string): void
  select(id: string): void
  // details
  readonly stack: ReadonlySignal<readonly View[]>
  readonly view: ReadonlySignal<View | null>
  openNode(id: string): void
  openOwner(id: string): void
  back(): void
  node(id: string): NodeEntry
  showAllBindings(view: OwnerView): void
  // explicit actions, only ever called from a click
  writeState(id: string, value: unknown): Promise<void>
  evaluate(id: string): Promise<void>
  invoke(target: InvokeTarget): Promise<Preview>
  // reads
  expandValue(handle: string): Promise<Preview>
  revealDefinition(handle: string): void
  highlight(target: HighlightTarget): void
  // picker
  readonly picking: ReadonlySignal<boolean>
  /** The element id of the last picked element, to mark its bindings. */
  readonly pickedElement: ReadonlySignal<string | null>
  readonly notice: Signal<string | null>
  togglePicker(): Promise<void>
  /** Shortens a source location; reactive. */
  loc(loc: string): string
  refresh(): Promise<void>
  /** A new `hello`: the agent may have restarted. */
  reconnected(): void
  dispose(): void
}

function dedupe(ids: readonly string[]): string[] {
  return [...new Set(ids)]
}

/** The node ids a binding list reads, first `limit` bindings only. */
export function readsOf(
  bindings: readonly BindingSummary[],
  limit = BINDING_LIMIT,
): string[] {
  const ids: string[] = []
  for (const binding of bindings.slice(0, limit)) ids.push(...binding.reads)
  return dedupe(ids)
}

/**
 * The Inspector's state and its conversation with the agent. Everything the
 * views show is a signal here; every request goes through `connection`.
 * Inspection only reads: `state.write`, `node.evaluate`, and `value.invoke`
 * are sent only by `writeState`, `evaluate`, and `invoke`, which the views
 * call from a click.
 */
export function createInspector(connection: PanelConnection): Inspector {
  const request = <T = unknown>(
    method: Method,
    params?: unknown,
  ): Promise<T> =>
    params === undefined
      ? connection.request<T>(method)
      : connection.request<T>(method, params)
  const locs = createLocFormatter()
  const entries = new Map<string, TreeEntry>()
  const nodes = new Map<string, NodeEntry>()
  const rootIds = signal<readonly string[]>([], { equals: sameList })
  const rootsLoaded = signal(false)
  const rootsError = signal<string | null>(null)
  const detachedOpen = signal(false)
  const filter = signal('')
  const selected = signal<string | null>(null)
  const active = signal<string | null>(null)
  const stack = signal<readonly View[]>([])
  const picking = signal(false)
  const pickedElement = signal<string | null>(null)
  const notice = signal<string | null>(null)
  let disposed = false
  let staleTimer: ReturnType<typeof setTimeout> | undefined
  let watched: string | null = null
  let revealing = 0

  // the owner tree -------------------------------------------------------

  function upsert(summary: TreeSummary, parent: string | null): TreeEntry {
    locs.see(summary.loc)
    const existing = entries.get(summary.id)
    if (existing) {
      existing.parent = parent
      existing.summary.set(summary)
      return existing
    }
    const entry: TreeEntry = {
      id: summary.id,
      parent,
      summary: signal(summary, { equals: shallowEqual }),
      expanded: signal(false),
      children: signal<readonly string[] | null>(null, { equals: sameList }),
      total: signal(summary.children),
      loading: signal(false),
      error: signal<string | null>(null),
    }
    entries.set(summary.id, entry)
    return entry
  }

  async function loadRoots(): Promise<void> {
    try {
      const raw = await request<unknown>('tree.roots')
      if (!Array.isArray(raw)) throw new Error('The agent sent no roots')
      const roots = raw
        .map(data.ownerSummary)
        .filter((root): root is TreeSummary => root !== null)
      const fresh = roots.filter(
        (root) => root.rootKind === 'render' && !entries.has(root.id),
      )
      batch(() => {
        rootIds.set(dedupe(roots.map((root) => upsert(root, null).id)))
        rootsError.set(null)
        rootsLoaded.set(true)
      })
      // A new render root opens one level, so the app shows at once.
      for (const root of fresh) expand(root.id)
    } catch (error) {
      batch(() => {
        rootsError.set(errorMessage(error))
        rootsLoaded.set(true)
      })
    }
  }

  async function loadChildren(
    entry: TreeEntry,
    offset: number,
    limit = PAGE,
    quiet = false,
  ): Promise<void> {
    if (!quiet)
      batch(() => {
        entry.loading.set(true)
        entry.error.set(null)
      })
    try {
      const page = data.childrenPage(
        await request('tree.children', {
          owner: entry.id,
          offset,
          limit,
          fold: true,
        }),
      )
      if (!page) throw new Error('The agent sent no children')
      batch(() => {
        const ids = page.children.map((child) => upsert(child, entry.id).id)
        const before =
          offset === 0 ? [] : (entry.children() ?? []).slice(0, offset)
        entry.children.set(dedupe([...before, ...ids]))
        entry.total.set(page.total)
        entry.loading.set(false)
        entry.error.set(null)
      })
    } catch (error) {
      batch(() => {
        entry.loading.set(false)
        entry.error.set(errorMessage(error))
      })
    }
  }

  function expand(id: string): void {
    const entry = entries.get(id)
    if (!entry) return
    if (entry.children() === null && entry.summary().children === 0) return
    entry.expanded.set(true)
    if (entry.children() === null && !entry.loading())
      void loadChildren(entry, 0)
  }

  function collapse(id: string): void {
    entries.get(id)?.expanded.set(false)
  }

  function toggle(id: string): void {
    const entry = entries.get(id)
    if (!entry) return
    if (untrack(entry.expanded)) collapse(id)
    else expand(id)
  }

  function loadMore(id: string): void {
    const entry = entries.get(id)
    if (!entry || entry.loading()) return
    void loadChildren(entry, entry.children()?.length ?? 0)
  }

  /** Rows reuse the previous object when nothing changed, so `<For>` skips them. */
  let previousRows = new Map<string, TreeRow>()

  const rows = computed<readonly TreeRow[]>(() => {
    const out: TreeRow[] = []
    const query = filter().trim().toLowerCase()
    const render: TreeEntry[] = []
    const detached: TreeEntry[] = []
    for (const id of rootIds()) {
      const entry = entries.get(id)
      if (!entry) continue
      if (entry.summary().rootKind === 'render') render.push(entry)
      else detached.push(entry)
    }
    const visit = (entry: TreeEntry, depth: number): void => {
      out.push({
        type: 'owner',
        key: `owner:${entry.id}`,
        id: entry.id,
        depth,
        match: false,
      })
      if (!entry.expanded()) return
      const children = entry.children()
      for (const id of children ?? []) {
        const child = entries.get(id)
        if (child) visit(child, depth + 1)
      }
      const error = entry.error()
      const shown = children?.length ?? 0
      if (error || entry.loading())
        out.push({
          type: 'note',
          key: `note:${entry.id}`,
          owner: entry.id,
          depth: depth + 1,
          text: error ?? 'Loading…',
          error: error !== null,
        })
      else if (children && shown < entry.total())
        out.push({
          type: 'more',
          key: `more:${entry.id}`,
          owner: entry.id,
          depth: depth + 1,
          shown,
          total: entry.total(),
        })
    }
    // With a filter: loaded owners whose name matches, and their ancestors.
    const search = (entry: TreeEntry, depth: number): boolean => {
      const at = out.length
      out.push({
        type: 'owner',
        key: `owner:${entry.id}`,
        id: entry.id,
        depth,
        match: false,
      })
      let below = false
      for (const id of entry.children() ?? []) {
        const child = entries.get(id)
        if (child && search(child, depth + 1)) below = true
      }
      const match = entry.summary().name.toLowerCase().includes(query)
      if (!match && !below) {
        out.length = at
        return false
      }
      out[at] = {
        type: 'owner',
        key: `owner:${entry.id}`,
        id: entry.id,
        depth,
        match,
      }
      return true
    }
    const group: TreeRow = {
      type: 'group',
      key: 'group:detached',
      depth: 0,
      count: detached.length,
    }
    if (!query) {
      for (const entry of render) visit(entry, 0)
      if (detached.length) {
        out.push(group)
        if (detachedOpen()) for (const entry of detached) visit(entry, 1)
      }
    } else {
      for (const entry of render) search(entry, 0)
      const at = out.length
      out.push(group)
      let any = false
      for (const entry of detached) if (search(entry, 1)) any = true
      if (!any) out.length = at
    }
    const next = new Map<string, TreeRow>()
    const result = out.map((row) => {
      const previous = previousRows.get(row.key)
      const kept = previous && shallowEqual(previous, row) ? previous : row
      next.set(row.key, kept)
      return kept
    })
    previousRows = next
    return result
  })

  /** Forgets entries no longer reachable from the roots. */
  function prune(): void {
    const reachable = new Set<string>()
    const visit = (id: string): void => {
      if (reachable.has(id)) return
      reachable.add(id)
      for (const child of entries.get(id)?.children() ?? []) visit(child)
    }
    for (const id of rootIds()) visit(id)
    for (const id of entries.keys()) if (!reachable.has(id)) entries.delete(id)
  }

  async function reloadExpanded(id: string): Promise<void> {
    const entry = entries.get(id)
    const loaded = entry?.children()
    if (!entry || !entry.expanded() || !loaded) return
    await loadChildren(entry, 0, Math.max(PAGE, loaded.length), true)
    await Promise.all((entry.children() ?? []).map(reloadExpanded))
  }

  // reactive nodes ------------------------------------------------------

  function node(id: string): NodeEntry {
    let entry = nodes.get(id)
    if (!entry) {
      entry = {
        id,
        summary: signal<NodeSummary | undefined>(undefined),
        flash: signal(0),
        lookup: 'none',
        timer: undefined,
      }
      nodes.set(id, entry)
    }
    return entry
  }

  function putNode(summary: NodeSummary): void {
    locs.see(summary.loc)
    node(summary.id).summary.set(summary)
  }

  function flash(entry: NodeEntry): void {
    entry.flash.set(untrack(entry.flash) + 1)
    if (entry.timer !== undefined) clearTimeout(entry.timer)
    entry.timer = setTimeout(() => {
      entry.timer = undefined
      entry.flash.set(0)
    }, FLASH_MS)
  }

  /** Looks up nodes the panel only has ids for, to name their links. */
  async function lookup(ids: readonly string[]): Promise<void> {
    const missing = ids
      .map(node)
      .filter((entry) => entry.lookup === 'none' && !untrack(entry.summary))
      .slice(0, LOOKUP_LIMIT)
    if (missing.length === 0) return
    for (const entry of missing) entry.lookup = 'pending'
    await Promise.all(
      missing.map(async (entry) => {
        try {
          const summary = data.nodeSummary(
            await request('node.details', { node: entry.id }),
          )
          if (summary && !disposed) putNode(summary)
        } catch {
          // The link keeps showing the id.
        } finally {
          entry.lookup = 'done'
        }
      }),
    )
    updateWatch()
  }

  // details ---------------------------------------------------------------

  const view = computed<View | null>(() => {
    const views = stack()
    return views[views.length - 1] ?? null
  })

  function ownerView(id: string): OwnerView {
    return {
      kind: 'owner',
      id,
      details: signal<OwnerDetails | null>(null),
      allBindings: signal(false),
      loading: signal(false),
      error: signal<string | null>(null),
      seq: 0,
    }
  }

  function nodeView(id: string): NodeView {
    return {
      kind: 'node',
      id,
      details: signal<NodeDetails | null>(null),
      graph: signal<Graph | null>(null),
      loading: signal(false),
      error: signal<string | null>(null),
      seq: 0,
    }
  }

  /** Every node id a view shows, effects included. */
  function idsOf(target: View, everyBinding: boolean): string[] {
    const ids: string[] = []
    if (target.kind === 'owner') {
      const details = target.details()
      if (details) {
        for (const summary of [...details.signals, ...details.computations])
          ids.push(summary.id)
        ids.push(
          ...readsOf(
            details.bindings,
            everyBinding || target.allBindings() ? Infinity : BINDING_LIMIT,
          ),
        )
      }
    } else {
      const details = target.details()
      if (details) {
        ids.push(details.id, ...details.sources, ...details.subscribers)
        if (details.binding) ids.push(...details.binding.reads)
        for (const summary of target.graph()?.nodes ?? []) ids.push(summary.id)
      }
    }
    return dedupe(ids)
  }

  /** The nodes on screen whose values can change: not effects. */
  function visibleNodes(): string[] {
    const current = view()
    if (!current) return []
    return idsOf(current, false).filter(
      (id) => untrack(node(id).summary)?.kind !== 'effect',
    )
  }

  /** Forgets nodes no page of the stack shows, once the cache grows. */
  function trimNodes(): void {
    if (nodes.size <= NODE_CACHE) return
    const keep = new Set<string>()
    for (const page of untrack(stack))
      for (const id of untrack(() => idsOf(page, true))) keep.add(id)
    for (const [id, entry] of nodes)
      if (!keep.has(id)) {
        if (entry.timer !== undefined) clearTimeout(entry.timer)
        nodes.delete(id)
      }
  }

  /** Asks for live values of what the details pane shows. */
  function updateWatch(): void {
    if (disposed) return
    const ids = untrack(visibleNodes)
    const key = ids.join('\n')
    if (key === watched) return
    watched = key
    request('watch', { nodes: ids }).catch(() => {
      watched = null
    })
  }

  async function load(target: View): Promise<void> {
    const seq = ++target.seq
    target.loading.set(true)
    try {
      if (target.kind === 'owner') {
        const details = data.ownerDetails(
          await request('owner.details', { owner: target.id }),
        )
        if (!details) throw new Error('The agent sent no details')
        if (seq !== target.seq || disposed) return
        batch(() => {
          for (const summary of [...details.signals, ...details.computations])
            putNode(summary)
          for (const binding of details.bindings) locs.see(binding.loc)
          locs.see(details.loc)
          target.details.set(details)
          target.error.set(null)
          target.loading.set(false)
        })
        void lookup(
          readsOf(
            details.bindings,
            untrack(target.allBindings) ? Infinity : BINDING_LIMIT,
          ),
        )
      } else {
        const [raw, rawGraph] = await Promise.all([
          request('node.details', { node: target.id }),
          request('node.graph', { node: target.id, depth: 2 }).catch(
            () => null,
          ),
        ])
        const details = data.nodeDetails(raw)
        if (!details) throw new Error('The agent sent no details')
        const graph = data.graph(rawGraph)
        if (seq !== target.seq || disposed) return
        batch(() => {
          for (const summary of graph?.nodes ?? []) putNode(summary)
          putNode(details)
          if (details.binding) locs.see(details.binding.loc)
          target.details.set(details)
          target.graph.set(graph)
          target.error.set(null)
          target.loading.set(false)
        })
        void lookup([
          ...details.sources,
          ...details.subscribers,
          ...(details.binding?.reads ?? []),
        ])
      }
    } catch (error) {
      if (seq !== target.seq || disposed) return
      batch(() => {
        target.error.set(errorMessage(error))
        target.loading.set(false)
      })
    }
    if (untrack(view) === target) {
      trimNodes()
      updateWatch()
    }
  }

  function show(next: View, replace: boolean): void {
    stack.set(replace ? [next] : [...untrack(stack), next])
    void load(next)
  }

  function select(id: string): void {
    batch(() => {
      selected.set(id)
      active.set(`owner:${id}`)
      pickedElement.set(null)
      const views = untrack(stack)
      const first = views[0]
      if (first?.kind === 'owner' && first.id === id) {
        if (views.length > 1) {
          stack.set([first])
          void load(first)
        }
      } else show(ownerView(id), true)
    })
  }

  function openNode(id: string): void {
    show(nodeView(id), false)
  }

  function openOwner(id: string): void {
    batch(() => {
      selected.set(id)
      show(ownerView(id), false)
    })
    void reveal(id)
  }

  function back(): void {
    const views = untrack(stack)
    if (views.length < 2) return
    const previous = views.slice(0, -1)
    const current = previous[previous.length - 1]
    batch(() => {
      stack.set(previous)
      if (current?.kind === 'owner') {
        selected.set(current.id)
        if (entries.has(current.id)) active.set(`owner:${current.id}`)
      }
    })
    if (current) void load(current)
  }

  /**
   * Expands the tree down to `id` and selects its row. Walks `owner.details`
   * parents up to an owner the tree has loaded, then pages down through the
   * children; folded owners (branches, effect runs) are skipped, since their
   * children show under the nearest visible ancestor.
   */
  async function reveal(id: string): Promise<boolean> {
    const run = ++revealing
    const chain = [id]
    if (!entries.has(id)) {
      let cursor = id
      for (let depth = 0; depth < 500; depth++) {
        let details: OwnerDetails | null = null
        try {
          details = data.ownerDetails(
            await request('owner.details', { owner: cursor }),
          )
        } catch {
          // A collected owner ends the walk.
        }
        const parent = details?.parent
        if (!parent) break
        chain.push(parent)
        if (entries.has(parent)) break
        cursor = parent
      }
    }
    if (run !== revealing || disposed) return false
    const top = chain[chain.length - 1]
    const anchor = top === undefined ? undefined : entries.get(top)
    if (!anchor) return false
    let at: TreeEntry = anchor
    // Open everything above the anchor.
    const above: TreeEntry[] = []
    for (
      let parent = at.parent === null ? undefined : entries.get(at.parent);
      parent;
      parent = parent.parent === null ? undefined : entries.get(parent.parent)
    )
      above.push(parent)
    const root = above[above.length - 1] ?? at
    batch(() => {
      if (untrack(root.summary).rootKind !== 'render') detachedOpen.set(true)
      for (const entry of above) entry.expanded.set(true)
    })
    const below = new Set(chain.slice(0, -1))
    while (at.id !== id) {
      at.expanded.set(true)
      let next: string | undefined
      for (;;) {
        if (untrack(at.children) === null) await loadChildren(at, 0)
        if (run !== revealing || disposed) return false
        next = (untrack(at.children) ?? []).find((child) => below.has(child))
        const loaded = untrack(at.children)?.length ?? 0
        if (next || untrack(at.error) || loaded >= untrack(at.total)) break
        await loadChildren(at, loaded)
      }
      const child: TreeEntry | undefined =
        next === undefined ? undefined : entries.get(next)
      if (!child) return false
      at = child
    }
    batch(() => {
      selected.set(id)
      active.set(`owner:${id}`)
    })
    return true
  }

  // events ------------------------------------------------------------------

  function applyValues(raw: unknown): void {
    const updates = data.values(raw)
    batch(() => {
      for (const summary of updates) {
        const entry = nodes.get(summary.id)
        if (!entry) continue
        locs.see(summary.loc)
        entry.summary.set(summary)
        flash(entry)
      }
    })
  }

  function picked(raw: unknown): void {
    const result = data.inspection(raw)
    if (!result) return
    if (!result.owner) {
      batch(() => {
        pickedElement.set(result.elementId || null)
        notice.set(`${result.element} is not part of a Benos component.`)
      })
      return
    }
    const owner = result.owner
    batch(() => {
      notice.set(null)
      selected.set(owner)
      pickedElement.set(result.elementId || null)
      const views = untrack(stack)
      const first = views[0]
      if (views.length === 1 && first?.kind === 'owner' && first.id === owner)
        void load(first)
      else show(ownerView(owner), true)
    })
    void reveal(owner)
  }

  async function refresh(): Promise<void> {
    if (disposed) return
    await loadRoots()
    await Promise.all(untrack(rootIds).map(reloadExpanded))
    prune()
    const current = untrack(view)
    if (current) await load(current)
  }

  let refreshing: Promise<void> | null = null
  let again = false
  function scheduleRefresh(): void {
    if (staleTimer !== undefined) clearTimeout(staleTimer)
    staleTimer = setTimeout(() => {
      staleTimer = undefined
      if (refreshing) {
        again = true
        return
      }
      refreshing = (async () => {
        do {
          again = false
          await refresh()
        } while (again && !disposed)
      })().finally(() => {
        refreshing = null
      })
    }, STALE_DELAY)
  }

  const unsubscribe = connection.onEvent((name, payload) => {
    if (disposed) return
    if (name === 'tree.stale' || name === 'overflow') scheduleRefresh()
    else if (name === 'values') applyValues(payload)
    else if (name === 'picked') picked(payload)
    else if (name === 'pick.stopped') picking.set(false)
  })

  void loadRoots()

  return {
    rows,
    rootsLoaded,
    rootsError,
    filter,
    selected,
    active,
    detachedOpen,
    entry: (id) => entries.get(id),
    toggle,
    expand,
    collapse,
    loadMore,
    select,
    stack,
    view,
    openNode,
    openOwner,
    back,
    node,
    showAllBindings(target) {
      target.allBindings.set(true)
      const details = untrack(target.details)
      if (details) void lookup(readsOf(details.bindings, Infinity))
      updateWatch()
    },
    async writeState(id, value) {
      const summary = data.nodeSummary(
        await request('state.write', { node: id, value }),
      )
      if (summary) {
        putNode(summary)
        flash(node(id))
      }
    },
    async evaluate(id) {
      const summary = data.nodeSummary(
        await request('node.evaluate', { node: id }),
      )
      if (summary) {
        putNode(summary)
        flash(node(id))
      }
    },
    async invoke(target) {
      return data.preview(await request('value.invoke', target))
    },
    async expandValue(handle) {
      return data.preview(await request('value.expand', { handle, path: [] }))
    },
    revealDefinition(handle) {
      connection.reveal(handle)
    },
    highlight(target) {
      request('highlight', target).catch(() => undefined)
    },
    picking,
    pickedElement,
    notice,
    async togglePicker() {
      const next = !untrack(picking)
      picking.set(next)
      try {
        await request(next ? 'pick.start' : 'pick.stop')
      } catch (error) {
        batch(() => {
          picking.set(!next)
          notice.set(errorMessage(error))
        })
      }
    },
    loc: (loc) => locs.format(loc),
    refresh,
    reconnected() {
      watched = null
      scheduleRefresh()
    },
    dispose() {
      disposed = true
      unsubscribe()
      if (staleTimer !== undefined) clearTimeout(staleTimer)
      for (const entry of nodes.values())
        if (entry.timer !== undefined) clearTimeout(entry.timer)
      if (untrack(picking)) request('pick.stop').catch(() => undefined)
    },
  }
}

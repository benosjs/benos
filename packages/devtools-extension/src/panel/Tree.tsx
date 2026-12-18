import { computed, effect, untrack } from '@benosjs/core'
import { For, Show } from '@benosjs/dom'
import type { TreeSummary } from './data.js'
import { count, cx } from './format.js'
import { PAGE, type Inspector, type TreeRow } from './inspector.js'

type RowOf<T extends TreeRow['type']> = Extract<TreeRow, { type: T }>

export function rowElementId(key: string): string {
  return `tree-${key}`
}

/** Whether a row's owner has (or may have) children to show. */
function hasChildren(inspector: Inspector, id: string): boolean {
  const entry = inspector.entry(id)
  if (!entry) return false
  const loaded = entry.children()
  return loaded
    ? loaded.length > 0 || entry.total() > 0
    : entry.summary().children > 0
}

/**
 * The owner tree: render roots, then the Detached group. A flat list of
 * `treeitem`s with `aria-level`, focus kept on the tree and moved with
 * `aria-activedescendant`.
 */
export function OwnerTree(props: { inspector: Inspector }) {
  const ins = props.inspector
  let tree: HTMLElement | undefined

  // Keeps the active row in view after keyboard moves and reveals.
  effect(() => {
    const key = ins.active()
    if (!key || !tree) return
    tree.ownerDocument
      .getElementById(rowElementId(key))
      ?.scrollIntoView?.({ block: 'nearest' })
  })

  // The active row, if it is still shown (a collapse can hide it).
  const activeId = computed(() => {
    const key = ins.active()
    return key && ins.rows().some((row) => row.key === key)
      ? rowElementId(key)
      : undefined
  })

  const activate = (row: TreeRow | undefined): void => {
    if (!row) return
    if (row.type === 'owner') ins.select(row.id)
    else ins.active.set(row.key)
  }

  const run = (row: TreeRow): void => {
    if (row.type === 'owner') ins.toggle(row.id)
    else if (row.type === 'group')
      ins.detachedOpen.set(!untrack(ins.detachedOpen))
    else ins.loadMore(row.owner)
  }

  const onKeydown = (event: KeyboardEvent): void => {
    const rows = untrack(ins.rows)
    if (rows.length === 0) return
    const index = rows.findIndex((row) => row.key === untrack(ins.active))
    const row = rows[index]
    const parentRow = (): TreeRow | undefined => {
      if (!row) return undefined
      for (let at = index - 1; at >= 0; at--) {
        const candidate = rows[at]
        if (candidate && candidate.depth < row.depth) return candidate
      }
      return undefined
    }
    switch (event.key) {
      case 'ArrowDown':
        activate(rows[index + 1] ?? (row ? undefined : rows[0]))
        break
      case 'ArrowUp':
        activate(index > 0 ? rows[index - 1] : rows[0])
        break
      case 'Home':
        activate(rows[0])
        break
      case 'End':
        activate(rows[rows.length - 1])
        break
      case 'ArrowRight': {
        if (!row) {
          activate(rows[0])
          break
        }
        const open =
          row.type === 'owner'
            ? (ins.entry(row.id)?.expanded() ?? false)
            : row.type === 'group'
              ? ins.detachedOpen()
              : false
        const expandable =
          row.type === 'group' ||
          (row.type === 'owner' && hasChildren(ins, row.id))
        if (expandable && !open) run(row)
        else if (open) {
          const next = rows[index + 1]
          if (next && next.depth > row.depth) activate(next)
        }
        break
      }
      case 'ArrowLeft': {
        if (!row) break
        if (row.type === 'owner' && ins.entry(row.id)?.expanded())
          ins.collapse(row.id)
        else if (row.type === 'group' && ins.detachedOpen())
          ins.detachedOpen.set(false)
        else activate(parentRow())
        break
      }
      case 'Enter':
      case ' ':
        if (row) run(row)
        else activate(rows[0])
        break
      default:
        return
    }
    event.preventDefault()
  }

  return (
    <div class="tree-wrap">
      <div
        class="tree"
        role="tree"
        aria-label="Owner tree"
        tabIndex={0}
        aria-activedescendant={activeId()}
        ref={(element) => (tree = element)}
        onKeydown={onKeydown}
        onFocusin={() => {
          if (untrack(ins.active)) return
          const selected = untrack(ins.selected)
          const first = untrack(ins.rows)[0]
          ins.active.set(selected ? `owner:${selected}` : (first?.key ?? null))
        }}
      >
        <For each={ins.rows()} by={(row) => row.key}>
          {(row) => <TreeRowView row={row()} inspector={ins} />}
        </For>
      </div>
      <Show when={ins.rootsError()}>
        {(message) => (
          <p class="inline-error tree-message" role="alert">
            Could not load the owner tree: {message()}
          </p>
        )}
      </Show>
      <Show
        when={ins.rootsLoaded() && !ins.rootsError() && ins.rows().length === 0}
      >
        <p class="none tree-message">
          {ins.filter().trim()
            ? 'No loaded component matches the filter.'
            : 'No Benos roots on this page yet.'}
        </p>
      </Show>
    </div>
  )
}

function TreeRowView(props: { row: TreeRow; inspector: Inspector }) {
  const as = <T extends TreeRow['type']>(type: T): RowOf<T> | null =>
    props.row.type === type ? (props.row as RowOf<T>) : null
  return (
    <>
      <Show when={as('owner')}>
        {(row) => <OwnerRow row={row()} inspector={props.inspector} />}
      </Show>
      <Show when={as('group')}>
        {(row) => <GroupRow row={row()} inspector={props.inspector} />}
      </Show>
      <Show when={as('more')}>
        {(row) => <MoreRow row={row()} inspector={props.inspector} />}
      </Show>
      <Show when={as('note')}>
        {(row) => <NoteRow row={row()} inspector={props.inspector} />}
      </Show>
    </>
  )
}

function OwnerLabel(props: { summary: TreeSummary | undefined }) {
  const kind = () => {
    const summary = props.summary
    if (!summary) return 'internal'
    if (summary.rootKind) return 'root'
    if (summary.control) return 'control'
    return summary.kind === 'component' ? 'component' : 'internal'
  }
  return (
    <span class="t-label">
      <span class={cx('t-name', `t-${kind()}`)}>
        {kind() === 'control'
          ? `<${props.summary?.name ?? ''}>`
          : (props.summary?.name ?? '')}
      </span>
      <Show when={props.summary?.host}>
        {(host) => (
          <>
            <span class="t-arrow"> → </span>
            <span class="t-host">{host()}</span>
          </>
        )}
      </Show>
      <Show
        when={props.summary?.rootKind && props.summary.rootKind !== 'render'}
      >
        <span class="t-dim"> {props.summary?.rootKind}</span>
      </Show>
      <Show when={props.summary?.key !== undefined}>
        <span class="t-key">
          <span class="t-dim"> key=</span>
          {props.summary?.key}
        </span>
      </Show>
      <Show when={props.summary?.control === 'for'}>
        <span class="t-dim">
          {' '}
          {count(props.summary?.children ?? 0)}{' '}
          {props.summary?.children === 1 ? 'item' : 'items'}
        </span>
      </Show>
    </span>
  )
}

function OwnerRow(props: { row: RowOf<'owner'>; inspector: Inspector }) {
  const ins = props.inspector
  const entry = () => ins.entry(props.row.id)
  const expanded = () => entry()?.expanded() ?? false
  const parent = () => hasChildren(ins, props.row.id)
  const selected = () => ins.selected() === props.row.id
  return (
    <div
      role="treeitem"
      id={rowElementId(props.row.key)}
      class={cx(
        't-row',
        selected() && 'selected',
        ins.active() === props.row.key && 'active',
        props.row.match && 'match',
        entry()?.summary().disposed && 'disposed',
      )}
      aria-level={props.row.depth + 1}
      aria-selected={selected()}
      aria-expanded={parent() ? expanded() : undefined}
      style={{ '--depth': String(props.row.depth) }}
      onClick={() => ins.select(props.row.id)}
      onDblClick={() => ins.toggle(props.row.id)}
      onMouseenter={() => ins.highlight({ owner: props.row.id })}
      onMouseleave={() => ins.highlight({})}
    >
      <span
        class="t-tri"
        aria-hidden="true"
        onClick={(event) => {
          event.stopPropagation()
          ins.toggle(props.row.id)
        }}
      >
        {parent() ? (expanded() ? '▾' : '▸') : ''}
      </span>
      <OwnerLabel summary={entry()?.summary()} />
    </div>
  )
}

function GroupRow(props: { row: RowOf<'group'>; inspector: Inspector }) {
  const ins = props.inspector
  return (
    <div
      role="treeitem"
      id={rowElementId(props.row.key)}
      class={cx('t-row', 't-group', ins.active() === props.row.key && 'active')}
      aria-level={1}
      aria-expanded={ins.detachedOpen()}
      aria-selected={false}
      style={{ '--depth': '0' }}
      title="Roots made by createRoot and by ownerless computeds"
      onClick={() => {
        ins.active.set(props.row.key)
        ins.detachedOpen.set(!untrack(ins.detachedOpen))
      }}
    >
      <span class="t-tri" aria-hidden="true">
        {ins.detachedOpen() ? '▾' : '▸'}
      </span>
      <span class="t-label">
        Detached <span class="count">{props.row.count}</span>
      </span>
    </div>
  )
}

function MoreRow(props: { row: RowOf<'more'>; inspector: Inspector }) {
  const ins = props.inspector
  const remaining = () => props.row.total - props.row.shown
  return (
    <div
      role="treeitem"
      id={rowElementId(props.row.key)}
      class={cx('t-row', 't-more', ins.active() === props.row.key && 'active')}
      aria-level={props.row.depth + 1}
      aria-selected={false}
      style={{ '--depth': String(props.row.depth) }}
      onClick={() => {
        ins.active.set(props.row.key)
        ins.loadMore(props.row.owner)
      }}
    >
      <span class="t-tri" aria-hidden="true" />
      <span class="t-label">
        Show {count(Math.min(PAGE, remaining()))} more
        <Show when={remaining() > PAGE}>
          <span class="t-dim"> of {count(remaining())}</span>
        </Show>
      </span>
    </div>
  )
}

function NoteRow(props: { row: RowOf<'note'>; inspector: Inspector }) {
  const ins = props.inspector
  return (
    <div
      role="treeitem"
      id={rowElementId(props.row.key)}
      class={cx(
        't-row',
        't-note',
        props.row.error && 'inline-error',
        ins.active() === props.row.key && 'active',
      )}
      aria-level={props.row.depth + 1}
      aria-selected={false}
      style={{ '--depth': String(props.row.depth) }}
      title={props.row.error ? 'Click to try again' : undefined}
      onClick={() => {
        if (props.row.error) ins.loadMore(props.row.owner)
      }}
    >
      <span class="t-tri" aria-hidden="true" />
      <span class="t-label">{props.row.text}</span>
    </div>
  )
}

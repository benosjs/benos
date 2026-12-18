import { createContext, getContext } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'

export type ItemVariant = 'default' | 'outline' | 'muted'
export type ItemSize = 'sm' | 'md'
export type ItemMediaVariant = 'icon' | 'avatar' | 'image'

const InList = createContext(false)
const InListProvider = InList.Provider as unknown as (props: {
  value: boolean
  children?: Child
}) => JSX.Element

export type ItemProps = Omit<
  JSX.IntrinsicElements['div'],
  'class' | 'ref' | 'children' | 'title' | 'role' | 'media' | 'description' | 'href' | 'size'
> & {
  id?: string
  class?: string
  variant?: ItemVariant
  size?: ItemSize
  /** Leading icon, avatar, or image. Decorative icons should be `aria-hidden`. */
  media?: Child
  mediaVariant?: ItemMediaVariant
  title: Child
  description?: Child
  /** Trailing controls; they stay outside the link when `href` is set. */
  actions?: Child
  /** Turns the title into a link whose hit area covers the whole item. */
  href?: string
  /** Other content below the description. */
  children?: Child
  ref?: (element: HTMLDivElement) => void
}

export function Item(props: ItemProps): JSX.Element {
  const merged = mergeProps(
    {
      variant: 'default' as ItemVariant,
      size: 'md' as ItemSize,
      mediaVariant: 'icon' as ItemMediaVariant,
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'variant',
    'size',
    'media',
    'mediaVariant',
    'title',
    'description',
    'actions',
    'href',
    'class',
    'ref',
    'children',
  ] as const)
  const inList = getContext(InList)
  const ref = (element: HTMLDivElement) => local.ref?.(element)

  return (
    <div
      {...native}
      role={inList ? 'listitem' : undefined}
      class={[
        'benos-item',
        'benos-item--' + local.variant,
        'benos-item--' + local.size,
        local.href === undefined ? undefined : 'benos-item--link',
        local.class,
      ]
        .filter(Boolean)
        .join(' ')}
      ref={ref}
    >
      {local.media !== undefined && (
        <div class={'benos-item__media benos-item__media--' + local.mediaVariant}>
          {local.media}
        </div>
      )}
      <div class="benos-item__content">
        <div class="benos-item__title" dir="auto">
          {local.href === undefined ? (
            local.title
          ) : (
            <a class="benos-item__link" href={local.href}>
              {local.title}
            </a>
          )}
        </div>
        {local.description !== undefined && (
          <p class="benos-item__description" dir="auto">
            {local.description}
          </p>
        )}
        {local.children}
      </div>
      {local.actions !== undefined && <div class="benos-item__actions">{local.actions}</div>}
    </div>
  )
}

export type ItemGroupProps = Omit<JSX.IntrinsicElements['div'], 'class' | 'ref' | 'role'> & {
  id?: string
  class?: string
  /** Draw separators between items. */
  separated?: boolean
  ref?: (element: HTMLDivElement) => void
}

/** A list of `Item`s: the wrapper is `role="list"` and each item becomes a `listitem`. */
export function ItemGroup(props: ItemGroupProps): JSX.Element {
  const merged = mergeProps({ separated: false }, props)
  const [local, native] = splitProps(merged, ['separated', 'class', 'ref', 'children'] as const)
  const ref = (element: HTMLDivElement) => local.ref?.(element)

  return (
    <div
      {...native}
      role="list"
      class={[
        'benos-item-group',
        local.separated ? 'benos-item-group--separated' : undefined,
        local.class,
      ]
        .filter(Boolean)
        .join(' ')}
      ref={ref}
    >
      <InListProvider value={true}>{local.children}</InListProvider>
    </div>
  )
}

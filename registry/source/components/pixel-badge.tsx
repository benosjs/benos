import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type PixelBadgeVariant = 'default' | 'accent' | 'success' | 'danger'

export type PixelBadgeProps = Omit<JSX.IntrinsicElements['span'], 'class' | 'ref'> & {
  id?: string
  class?: string
  variant?: PixelBadgeVariant
  ref?: (element: HTMLSpanElement) => void
}

/** A small label for statuses, counts and tags. */
export function PixelBadge(props: PixelBadgeProps): JSX.Element {
  const merged = mergeProps({ variant: 'default' as const }, props)
  const [local, native] = splitProps(merged, ['variant', 'class', 'ref', 'children'] as const)
  const ref = (element: HTMLSpanElement) => local.ref?.(element)

  return (
    <span
      {...native}
      class={[
        'benos-pixel-badge',
        local.variant !== 'default' && 'benos-pixel-badge--' + local.variant,
        local.class,
      ]
        .filter(Boolean)
        .join(' ')}
      ref={ref}
    >
      {local.children}
    </span>
  )
}

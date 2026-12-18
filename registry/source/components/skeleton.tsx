import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type SkeletonShape = 'text' | 'rect' | 'circle'

export type SkeletonProps = Omit<
  JSX.IntrinsicElements['div'],
  'class' | 'ref' | 'children' | 'aria-hidden' | 'style'
> & {
  id?: string
  class?: string
  shape?: SkeletonShape
  /** Any CSS length, for example `12rem` or `100%`. */
  width?: string
  /** Any CSS length. Text skeletons default to one line. */
  height?: string
  ref?: (element: HTMLDivElement) => void
}

/**
 * A decorative loading placeholder. It is hidden from assistive technology;
 * mark the loading region with `aria-busy="true"` and give it a visible or
 * announced loading label.
 */
export function Skeleton(props: SkeletonProps): JSX.Element {
  const merged = mergeProps({ shape: 'text' as const }, props)
  const [local, native] = splitProps(merged, ['shape', 'width', 'height', 'class', 'ref'] as const)
  const ref = (element: HTMLDivElement) => local.ref?.(element)

  return (
    <div
      {...native}
      aria-hidden="true"
      class={['benos-skeleton', 'benos-skeleton--' + local.shape, local.class]
        .filter(Boolean)
        .join(' ')}
      style={{
        'inline-size': local.width,
        'block-size': local.height,
      }}
      ref={ref}
    />
  )
}

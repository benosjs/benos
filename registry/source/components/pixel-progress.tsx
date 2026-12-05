import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type PixelProgressProps = Omit<
  JSX.IntrinsicElements['progress'],
  'class' | 'ref' | 'value' | 'max'
> & {
  id?: string
  class?: string
  value: number
  max?: number
  /** `success` gives a green fill. */
  variant?: 'default' | 'success'
  size?: 'regular' | 'small'
  ref?: (element: HTMLProgressElement) => void
}

/** A bar that fills in blocks, like a health bar. */
export function PixelProgress(props: PixelProgressProps): JSX.Element {
  // Only `max` needs a default; an unset variant or size simply adds no class.
  const merged = mergeProps({ max: 100 }, props)
  const [local, native] = splitProps(merged, [
    'value',
    'max',
    'variant',
    'size',
    'class',
    'ref',
    'children',
  ] as const)
  const ref = (element: HTMLProgressElement) => local.ref?.(element)
  // Shown by browsers that cannot draw a progress element.
  const fallback = () => `${Math.round((local.value / local.max) * 100)}%`

  return (
    <progress
      {...native}
      class={[
        'benos-pixel-progress',
        local.variant === 'success' && 'benos-pixel-progress--success',
        local.size === 'small' && 'benos-pixel-progress--small',
        local.class,
      ]
        .filter(Boolean)
        .join(' ')}
      value={local.value}
      max={local.max}
      ref={ref}
    >
      {local.children ?? fallback()}
    </progress>
  )
}

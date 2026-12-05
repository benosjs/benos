import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type PixelButtonVariant = 'default' | 'primary' | 'ghost'
export type PixelButtonSize = 'small' | 'regular' | 'large'

export type PixelButtonProps = Omit<JSX.IntrinsicElements['button'], 'class' | 'ref'> & {
  id?: string
  class?: string
  /** `primary` for the main action, `ghost` for minor ones. */
  variant?: PixelButtonVariant
  size?: PixelButtonSize
  ref?: (element: HTMLButtonElement) => void
}

/** A chunky button that presses into its own hard shadow. */
export function PixelButton(props: PixelButtonProps): JSX.Element {
  const merged = mergeProps(
    { type: 'button' as const, variant: 'default' as const, size: 'regular' as const },
    props,
  )
  const [local, native] = splitProps(merged, [
    'variant',
    'size',
    'class',
    'ref',
    'children',
  ] as const)
  const ref = (element: HTMLButtonElement) => local.ref?.(element)

  return (
    <button
      {...native}
      class={[
        'benos-pixel-button',
        local.variant !== 'default' && 'benos-pixel-button--' + local.variant,
        local.size !== 'regular' && 'benos-pixel-button--' + local.size,
        local.class,
      ]
        .filter(Boolean)
        .join(' ')}
      ref={ref}
    >
      {local.children}
    </button>
  )
}

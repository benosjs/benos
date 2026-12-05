import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type PixelTextareaProps = Omit<JSX.IntrinsicElements['textarea'], 'class' | 'ref'> & {
  id?: string
  class?: string
  invalid?: boolean
  ref?: (element: HTMLTextAreaElement) => void
}

/** A multi-line text field that matches the pixel input. */
export function PixelTextarea(props: PixelTextareaProps): JSX.Element {
  const merged = mergeProps({ invalid: false }, props)
  const [local, native] = splitProps(merged, ['class', 'invalid', 'ref', 'children'] as const)
  const ref = (element: HTMLTextAreaElement) => local.ref?.(element)

  return (
    <textarea
      {...native}
      class={['benos-pixel-textarea', local.class].filter(Boolean).join(' ')}
      aria-invalid={local.invalid ? 'true' : undefined}
      ref={ref}
    >
      {local.children}
    </textarea>
  )
}

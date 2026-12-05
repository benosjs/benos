import { splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type PixelSelectProps = Omit<JSX.IntrinsicElements['select'], 'class' | 'ref'> & {
  id?: string
  class?: string
  ref?: (element: HTMLSelectElement) => void
}

/** A dropdown with a stepped pixel arrow. It keeps the browser's own menu. */
export function PixelSelect(props: PixelSelectProps): JSX.Element {
  const [local, native] = splitProps(props, ['class', 'ref', 'children'] as const)
  const ref = (element: HTMLSelectElement) => local.ref?.(element)

  return (
    <select
      {...native}
      class={['benos-pixel-select', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      {local.children}
    </select>
  )
}

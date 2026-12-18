import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type AspectRatioProps = Omit<JSX.IntrinsicElements['div'], 'class' | 'ref' | 'style'> & {
  id?: string
  class?: string
  /** Width divided by height, for example `16 / 9` or `1`. */
  ratio?: number
  ref?: (element: HTMLDivElement) => void
}

export function AspectRatio(props: AspectRatioProps): JSX.Element {
  const merged = mergeProps({ ratio: 16 / 9 }, props)
  const [local, native] = splitProps(merged, ['ratio', 'class', 'ref', 'children'] as const)
  const ref = (element: HTMLDivElement) => local.ref?.(element)
  const ratio = () => (Number.isFinite(local.ratio) && local.ratio > 0 ? local.ratio : 16 / 9)

  return (
    <div
      {...native}
      class={['benos-aspect-ratio', local.class].filter(Boolean).join(' ')}
      style={{ 'aspect-ratio': String(ratio()) }}
      ref={ref}
    >
      {local.children}
    </div>
  )
}

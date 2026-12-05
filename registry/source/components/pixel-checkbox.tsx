import { splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type PixelCheckboxProps = Omit<JSX.IntrinsicElements['input'], 'class' | 'ref' | 'type'> & {
  id?: string
  class?: string
  ref?: (element: HTMLInputElement) => void
}

/**
 * A square box with a pixel tick. Text inside the component becomes its label.
 * `class` and `ref` go to the input itself.
 */
export function PixelCheckbox(props: PixelCheckboxProps): JSX.Element {
  const [local, native] = splitProps(props, ['class', 'ref', 'children'] as const)
  const ref = (element: HTMLInputElement) => local.ref?.(element)
  const input = (
    <input
      {...native}
      type="checkbox"
      class={['benos-pixel-checkbox', local.class].filter(Boolean).join(' ')}
      ref={ref}
    />
  )
  if (local.children === undefined || local.children === null) return input

  return (
    <label class="benos-pixel-choice">
      {input}
      {local.children}
    </label>
  )
}

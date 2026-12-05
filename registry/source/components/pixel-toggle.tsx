import { splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type PixelToggleProps = Omit<JSX.IntrinsicElements['input'], 'class' | 'ref' | 'type'> & {
  id?: string
  class?: string
  ref?: (element: HTMLInputElement) => void
}

/**
 * An on-off switch. It is a checkbox underneath, announced as a switch. Text inside the component becomes its label.
 * `class` and `ref` go to the input itself.
 */
export function PixelToggle(props: PixelToggleProps): JSX.Element {
  const [local, native] = splitProps(props, ['class', 'ref', 'children'] as const)
  const ref = (element: HTMLInputElement) => local.ref?.(element)
  const input = (
    <input
      {...native}
      type="checkbox"
      role="switch"
      class={['benos-pixel-toggle', local.class].filter(Boolean).join(' ')}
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

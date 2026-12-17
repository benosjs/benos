import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type ButtonGroupOrientation = 'horizontal' | 'vertical'

export type ButtonGroupProps = Omit<
  JSX.IntrinsicElements['div'],
  'class' | 'ref' | 'role' | 'aria-label'
> & {
  id?: string
  class?: string
  /** Accessible name of the group, for example "Text alignment". */
  label: string
  orientation?: ButtonGroupOrientation
  ref?: (element: HTMLDivElement) => void
}

export function ButtonGroup(props: ButtonGroupProps): JSX.Element {
  const merged = mergeProps({ orientation: 'horizontal' as ButtonGroupOrientation }, props)
  const [local, native] = splitProps(merged, [
    'class',
    'ref',
    'children',
    'label',
    'orientation',
  ] as const)
  const ref = (element: HTMLDivElement) => local.ref?.(element)

  return (
    <div
      {...native}
      role="group"
      aria-label={local.label}
      class={['benos-button-group', 'benos-button-group--' + local.orientation, local.class]
        .filter(Boolean)
        .join(' ')}
      data-orientation={local.orientation}
      ref={ref}
    >
      {local.children}
    </div>
  )
}

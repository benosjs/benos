import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type SpinnerSize = 'sm' | 'md' | 'lg'

export type SpinnerProps = Omit<
  JSX.IntrinsicElements['span'],
  'class' | 'ref' | 'children' | 'role'
> & {
  id?: string
  class?: string
  size?: SpinnerSize
  /** Announced loading text. Pass `null` when a visible label sits beside it. */
  label?: string | null
  ref?: (element: HTMLSpanElement) => void
}

export function Spinner(props: SpinnerProps): JSX.Element {
  const merged = mergeProps({ size: 'md' as const, label: 'Loading' as string | null }, props)
  const [local, native] = splitProps(merged, ['size', 'label', 'class', 'ref'] as const)
  const ref = (element: HTMLSpanElement) => local.ref?.(element)

  return (
    <span
      {...native}
      role={local.label === null ? undefined : 'status'}
      aria-label={local.label ?? undefined}
      aria-hidden={local.label === null ? 'true' : undefined}
      class={['benos-spinner', 'benos-spinner--' + local.size, local.class]
        .filter(Boolean)
        .join(' ')}
      ref={ref}
    >
      <svg class="benos-spinner__icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle class="benos-spinner__track" cx="12" cy="12" r="9" />
        <circle class="benos-spinner__arc" cx="12" cy="12" r="9" />
      </svg>
      {local.label !== null && <span class="benos-spinner__label">{local.label}</span>}
    </span>
  )
}

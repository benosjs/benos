import { mergeProps, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'

export type PixelInputType = 'email' | 'number' | 'password' | 'search' | 'tel' | 'text' | 'url'

export type PixelInputProps = Omit<JSX.IntrinsicElements['input'], 'class' | 'ref' | 'type'> & {
  id?: string
  class?: string
  type?: PixelInputType
  /** Error styling. Also sets aria-invalid for screen readers. */
  invalid?: boolean
  ref?: (element: HTMLInputElement) => void
}

/** A text field. The shadow turns to the accent colour on focus. */
export function PixelInput(props: PixelInputProps): JSX.Element {
  const merged = mergeProps({ type: 'text' as const, invalid: false }, props)
  const [local, native] = splitProps(merged, ['class', 'invalid', 'ref', 'children'] as const)
  const ref = (element: HTMLInputElement) => local.ref?.(element)

  return (
    <input
      {...native}
      class={['benos-pixel-input', local.class].filter(Boolean).join(' ')}
      aria-invalid={local.invalid ? 'true' : undefined}
      ref={ref}
    />
  )
}

export type PixelFieldProps = Omit<JSX.IntrinsicElements['label'], 'class'> & {
  class?: string
  label: Child
  /** Helper text under the control. */
  hint?: Child
  /** Error text under the control. Shown instead of the hint. */
  error?: Child
}

/** Wraps an input, textarea or select with its label and helper text. */
export function PixelField(props: PixelFieldProps): JSX.Element {
  const [local, native] = splitProps(props, [
    'class',
    'label',
    'hint',
    'error',
    'children',
  ] as const)

  return (
    <label {...native} class={['benos-pixel-field', local.class].filter(Boolean).join(' ')}>
      <span class="benos-pixel-label">{local.label}</span>
      {local.children}
      {local.error !== undefined ? (
        <span class="benos-pixel-hint benos-pixel-hint--error">{local.error}</span>
      ) : (
        local.hint !== undefined && <span class="benos-pixel-hint">{local.hint}</span>
      )}
    </label>
  )
}

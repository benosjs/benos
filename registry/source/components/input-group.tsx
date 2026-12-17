import { createUniqueId } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'

export type InputGroupSize = 'sm' | 'md' | 'lg'
export type InputGroupType = 'email' | 'number' | 'password' | 'search' | 'tel' | 'text' | 'url'

export interface InputGroupAction {
  /** Visible button text, or an icon together with `aria-label`. */
  label: Child
  /** Accessible name when `label` is an icon. */
  'aria-label'?: string
  /** Receives the input, for example to copy or submit its value. */
  onClick: (input: HTMLInputElement) => void
  /** Submit the surrounding form instead of acting as a plain button. */
  type?: 'button' | 'submit'
}

export type InputGroupProps = Omit<
  JSX.IntrinsicElements['input'],
  'class' | 'ref' | 'type' | 'size' | 'children' | 'disabled' | 'action'
> & {
  /** The id of the input. Generated when omitted; addons get `<id>-start` and `<id>-end`. */
  id?: string
  /** Class for the group. */
  class?: string
  type?: InputGroupType
  size?: InputGroupSize
  /** Text or an icon before the input, such as `https://` or a search icon. */
  start?: Child
  /** Text or an icon after the input, such as a unit. */
  end?: Child
  /** A trailing button inside the group. */
  action?: InputGroupAction
  invalid?: boolean
  disabled?: boolean
  /** Receives the input. */
  ref?: (element: HTMLInputElement) => void
}

export function InputGroup(props: InputGroupProps): JSX.Element {
  const merged = mergeProps(
    {
      type: 'text' as InputGroupType,
      size: 'md' as InputGroupSize,
      invalid: false,
      disabled: false,
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'ref',
    'size',
    'start',
    'end',
    'action',
    'invalid',
    'disabled',
    'aria-invalid',
  ] as const)
  const id = local.id ?? createUniqueId()
  const ariaInvalid = () =>
    local.invalid || local['aria-invalid'] === true || local['aria-invalid'] === 'true'
      ? 'true'
      : undefined
  let input: HTMLInputElement | undefined
  const ref = (element: HTMLInputElement) => {
    input = element
    local.ref?.(element)
  }

  return (
    <div
      class={['benos-input-group', 'benos-input-group--' + local.size, local.class]
        .filter(Boolean)
        .join(' ')}
      data-invalid={ariaInvalid() ? 'true' : undefined}
      data-disabled={local.disabled ? 'true' : undefined}
      onClick={(event) => {
        // Clicking an addon focuses the input, like a label would.
        if ((event.target as Element).closest('.benos-input-group__addon')) input?.focus()
      }}
    >
      {local.start !== undefined && (
        <span
          id={id + '-start'}
          class="benos-input-group__addon benos-input-group__addon--start"
          dir="auto"
        >
          {local.start}
        </span>
      )}
      <input
        {...native}
        id={id}
        class="benos-input-group__input"
        disabled={local.disabled}
        aria-invalid={ariaInvalid()}
        ref={ref}
      />
      {local.end !== undefined && (
        <span
          id={id + '-end'}
          class="benos-input-group__addon benos-input-group__addon--end"
          dir="auto"
        >
          {local.end}
        </span>
      )}
      {local.action && (
        <button
          type={local.action.type ?? 'button'}
          class="benos-input-group__action"
          aria-label={local.action['aria-label']}
          disabled={local.disabled}
          onClick={() => {
            if (input) local.action?.onClick(input)
          }}
        >
          {local.action.label}
        </button>
      )}
    </div>
  )
}

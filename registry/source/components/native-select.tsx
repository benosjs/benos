import { effect, onMount, signal } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type NativeSelectSize = 'sm' | 'md' | 'lg'

export interface NativeSelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface NativeSelectOptionGroup {
  label: string
  options: readonly NativeSelectOption[]
  disabled?: boolean
}

export type NativeSelectProps = Omit<
  JSX.IntrinsicElements['select'],
  'class' | 'ref' | 'size' | 'value' | 'multiple' | 'options'
> & {
  /** The id of the select. */
  id?: string
  /** Class for the wrapper that draws the chevron. */
  class?: string
  size?: NativeSelectSize
  /** Options and option groups. Pass `<option>` children instead for full control. */
  options?: readonly (NativeSelectOption | NativeSelectOptionGroup)[]
  /** Controlled value. */
  value?: string
  /** Initial value when uncontrolled. */
  defaultValue?: string
  onValueChange?: (value: string) => void
  invalid?: boolean
  /** Receives the select. */
  ref?: (element: HTMLSelectElement) => void
}

function isGroup(
  entry: NativeSelectOption | NativeSelectOptionGroup,
): entry is NativeSelectOptionGroup {
  return 'options' in entry
}

export function NativeSelect(props: NativeSelectProps): JSX.Element {
  const merged = mergeProps({ size: 'md' as NativeSelectSize, invalid: false }, props)
  const [local, native] = splitProps(merged, [
    'class',
    'ref',
    'children',
    'size',
    'options',
    'value',
    'defaultValue',
    'onValueChange',
    'invalid',
    'aria-invalid',
    'onChange',
  ] as const)
  const ariaInvalid = () =>
    local.invalid || local['aria-invalid'] === true || local['aria-invalid'] === 'true'
      ? 'true'
      : undefined
  let select: HTMLSelectElement | undefined
  const mounted = signal(false)

  // Options exist only after the select is built, so values are applied once it is mounted.
  onMount(() => {
    const initial = local.defaultValue
    if (select && initial !== undefined) {
      for (const entry of Array.from(select.options))
        entry.defaultSelected = entry.value === initial
      select.value = initial
    }
    mounted.set(true)
  })
  effect(() => {
    const value = local.value
    if (mounted() && select && value !== undefined && select.value !== value) select.value = value
  })

  const option = (entry: NativeSelectOption) => (
    <option value={entry.value} disabled={entry.disabled} dir="auto">
      {entry.label}
    </option>
  )

  const ref = (element: HTMLSelectElement) => {
    select = element
    local.ref?.(element)
  }

  return (
    <span
      class={['benos-native-select', 'benos-native-select--' + local.size, local.class]
        .filter(Boolean)
        .join(' ')}
      data-invalid={ariaInvalid() ? 'true' : undefined}
    >
      <select
        {...native}
        class="benos-native-select__select"
        aria-invalid={ariaInvalid()}
        onChange={(event) => {
          local.onChange?.(event)
          local.onValueChange?.(event.currentTarget.value)
          const value = local.value
          if (value !== undefined && event.currentTarget.value !== value)
            event.currentTarget.value = value
        }}
        ref={ref}
      >
        {local.options
          ? local.options.map((entry) =>
              isGroup(entry) ? (
                <optgroup label={entry.label} disabled={entry.disabled}>
                  {entry.options.map(option)}
                </optgroup>
              ) : (
                option(entry)
              ),
            )
          : local.children}
      </select>
      <span class="benos-native-select__chevron" aria-hidden="true" />
    </span>
  )
}

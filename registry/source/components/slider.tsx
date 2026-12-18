import { createUniqueId, onCleanup, onMount, signal } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type SliderProps = Omit<
  JSX.IntrinsicElements['input'],
  | 'class'
  | 'ref'
  | 'type'
  | 'value'
  | 'defaultValue'
  | 'min'
  | 'max'
  | 'step'
  | 'children'
  | 'disabled'
  | 'onInput'
> & {
  /** The id of the range input. Generated when omitted. */
  id?: string
  /** Class for the slider root. */
  class?: string
  /** Visible label and accessible name. */
  label: string
  min?: number
  max?: number
  step?: number
  /** Controlled value. */
  value?: number
  /** Initial value when uncontrolled. Defaults to `min`. */
  defaultValue?: number
  onValueChange?: (value: number) => void
  /** Show the formatted value next to the label. */
  showValue?: boolean
  /** Formats the shown value and sets `aria-valuetext`, for example `(v) => v + '%'`. */
  formatValue?: (value: number) => string
  disabled?: boolean
  /** Receives the range input. */
  ref?: (element: HTMLInputElement) => void
}

export function Slider(props: SliderProps): JSX.Element {
  const merged = mergeProps({ min: 0, max: 100, step: 1, showValue: false, disabled: false }, props)
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'ref',
    'label',
    'min',
    'max',
    'step',
    'value',
    'defaultValue',
    'onValueChange',
    'showValue',
    'formatValue',
    'disabled',
  ] as const)
  const id = local.id ?? createUniqueId()
  const clamp = (value: number) =>
    Math.min(Math.max(value, local.min), Math.max(local.max, local.min))
  const initial = clamp(local.defaultValue ?? local.min)
  const uncontrolled = signal(initial)
  const current = () => clamp(local.value ?? uncontrolled())
  const ratio = () => {
    const span = local.max - local.min
    return span > 0 ? (current() - local.min) / span : 0
  }
  const text = () => (local.formatValue ? local.formatValue(current()) : String(current()))
  let input: HTMLInputElement | undefined

  function commit(next: number): void {
    uncontrolled.set(next)
    local.onValueChange?.(next)
    // A controlled slider that was not updated snaps back to its value.
    if (input && local.value !== undefined && local.value !== next) input.value = String(current())
  }

  // The reset event fires before the form restores its controls.
  const onReset = () =>
    setTimeout(() => {
      if (input) commit(clamp(input.valueAsNumber))
    })

  // Form reset restores the initial value; keep the fill and output in step.
  let form: HTMLFormElement | null | undefined
  onMount(() => {
    form = input?.form
    form?.addEventListener('reset', onReset)
  })
  onCleanup(() => form?.removeEventListener('reset', onReset))

  const ref = (element: HTMLInputElement) => {
    input = element
    element.defaultValue = String(initial)
    local.ref?.(element)
  }

  return (
    <div
      class={['benos-slider', local.class].filter(Boolean).join(' ')}
      data-disabled={local.disabled ? 'true' : undefined}
    >
      <div class="benos-slider__header">
        <label class="benos-slider__label" for={id} dir="auto">
          {local.label}
        </label>
        {local.showValue && (
          <span class="benos-slider__value" aria-hidden="true">
            {text()}
          </span>
        )}
      </div>
      <div class="benos-slider__control" style={{ '--benos-slider-ratio': String(ratio()) }}>
        <span class="benos-slider__track" aria-hidden="true">
          <span class="benos-slider__range" />
        </span>
        <input
          {...native}
          id={id}
          type="range"
          class="benos-slider__input"
          min={local.min}
          max={local.max}
          step={local.step}
          value={String(current())}
          disabled={local.disabled}
          aria-valuetext={local.formatValue ? text() : undefined}
          onInput={(event) => commit(clamp(event.currentTarget.valueAsNumber))}
          ref={ref}
        />
      </div>
    </div>
  )
}

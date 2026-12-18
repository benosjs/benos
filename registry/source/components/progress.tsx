import { createUniqueId } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type ProgressTone = 'brand' | 'success' | 'warning' | 'danger'

export type ProgressProps = Omit<
  JSX.IntrinsicElements['div'],
  'class' | 'ref' | 'children' | 'role'
> & {
  id?: string
  class?: string
  /** Visible label and accessible name. */
  label: string
  /** Current value. `null` or omitted renders an indeterminate bar. */
  value?: number | null
  max?: number
  tone?: ProgressTone
  /** Show the percentage next to the label. */
  showValue?: boolean
  /** Spoken value, for example "3 of 5 files". Defaults to the percentage. */
  valueText?: string
  ref?: (element: HTMLDivElement) => void
}

export function Progress(props: ProgressProps): JSX.Element {
  const merged = mergeProps({ max: 100, tone: 'brand' as const, showValue: false }, props)
  const [local, native] = splitProps(merged, [
    'id',
    'label',
    'value',
    'max',
    'tone',
    'showValue',
    'valueText',
    'class',
    'ref',
  ] as const)
  const id = local.id ?? createUniqueId()
  const determinate = () => typeof local.value === 'number' && Number.isFinite(local.value)
  const clamped = () =>
    determinate() ? Math.min(Math.max(local.value as number, 0), Math.max(local.max, 0)) : 0
  const percent = () => (local.max > 0 ? Math.round((clamped() / local.max) * 100) : 0)
  const ref = (element: HTMLDivElement) => local.ref?.(element)

  return (
    <div
      {...native}
      id={id}
      class={[
        'benos-progress',
        'benos-progress--' + local.tone,
        determinate() ? undefined : 'benos-progress--indeterminate',
        local.class,
      ]
        .filter(Boolean)
        .join(' ')}
      ref={ref}
    >
      <div class="benos-progress__header">
        <span class="benos-progress__label" id={id + '-label'} dir="auto">
          {local.label}
        </span>
        {local.showValue && determinate() && (
          <span class="benos-progress__value" aria-hidden="true">
            {percent() + '%'}
          </span>
        )}
      </div>
      <div
        class="benos-progress__track"
        role="progressbar"
        aria-labelledby={id + '-label'}
        aria-valuemin={0}
        aria-valuemax={local.max}
        aria-valuenow={determinate() ? clamped() : undefined}
        aria-valuetext={determinate() ? (local.valueText ?? percent() + '%') : undefined}
        aria-busy={determinate() ? undefined : 'true'}
      >
        <div
          class="benos-progress__indicator"
          style={{ 'inline-size': determinate() ? percent() + '%' : undefined }}
        />
      </div>
    </div>
  )
}

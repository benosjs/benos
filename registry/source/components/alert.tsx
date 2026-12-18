import { mergeProps, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'

export type AlertTone = 'info' | 'success' | 'warning' | 'danger'

export type AlertProps = Omit<JSX.IntrinsicElements['div'], 'class' | 'ref' | 'role' | 'title'> & {
  id?: string
  class?: string
  tone?: AlertTone
  title?: Child
  icon?: Child
  /**
   * Announce the alert when it appears. `false` (default) renders a static
   * callout; `true` uses `role="alert"` for danger and warning and
   * `role="status"` for the other tones.
   */
  live?: boolean
  ref?: (element: HTMLDivElement) => void
}

export function Alert(props: AlertProps): JSX.Element {
  const merged = mergeProps({ tone: 'info' as AlertTone, live: false }, props)
  const [local, native] = splitProps(merged, [
    'tone',
    'title',
    'icon',
    'live',
    'class',
    'ref',
    'children',
  ] as const)
  const ref = (element: HTMLDivElement) => local.ref?.(element)
  const role = () =>
    local.live
      ? local.tone === 'danger' || local.tone === 'warning'
        ? 'alert'
        : 'status'
      : undefined

  return (
    <div
      {...native}
      role={role()}
      class={['benos-alert', 'benos-alert--' + local.tone, local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      {local.icon !== undefined && (
        <span class="benos-alert__icon" aria-hidden="true">
          {local.icon}
        </span>
      )}
      <div class="benos-alert__content">
        {local.title !== undefined && (
          <p class="benos-alert__title" dir="auto">
            {local.title}
          </p>
        )}
        <div class="benos-alert__description" dir="auto">
          {local.children}
        </div>
      </div>
    </div>
  )
}

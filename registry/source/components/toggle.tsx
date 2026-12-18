import { signal } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type ToggleVariant = 'default' | 'outline'
export type ToggleSize = 'sm' | 'md' | 'lg'

export type ToggleProps = Omit<
  JSX.IntrinsicElements['button'],
  'class' | 'ref' | 'type' | 'aria-pressed'
> & {
  id?: string
  class?: string
  /** Controlled pressed state. */
  pressed?: boolean
  /** Initial pressed state when uncontrolled. */
  defaultPressed?: boolean
  onPressedChange?: (pressed: boolean) => void
  variant?: ToggleVariant
  size?: ToggleSize
  ref?: (element: HTMLButtonElement) => void
}

export function Toggle(props: ToggleProps): JSX.Element {
  const merged = mergeProps(
    {
      variant: 'default' as ToggleVariant,
      size: 'md' as ToggleSize,
      defaultPressed: false,
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'class',
    'ref',
    'children',
    'pressed',
    'defaultPressed',
    'onPressedChange',
    'variant',
    'size',
    'onClick',
  ] as const)
  const uncontrolled = signal(local.defaultPressed)
  const pressed = () => local.pressed ?? uncontrolled()
  const ref = (element: HTMLButtonElement) => local.ref?.(element)

  return (
    <button
      {...native}
      type="button"
      class={[
        'benos-toggle',
        'benos-toggle--' + local.variant,
        'benos-toggle--' + local.size,
        local.class,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-pressed={pressed() ? 'true' : 'false'}
      data-state={pressed() ? 'on' : 'off'}
      onClick={(event) => {
        local.onClick?.(event)
        if (event.defaultPrevented) return
        const next = !pressed()
        uncontrolled.set(next)
        local.onPressedChange?.(next)
      }}
      ref={ref}
    >
      {local.children}
    </button>
  )
}

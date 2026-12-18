import { signal } from '@benosjs/core'
import { For, mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'
import type { ToggleSize, ToggleVariant } from './toggle.js'

export interface ToggleGroupItem {
  value: string
  label: string
  disabled?: boolean
}

export type ToggleGroupType = 'single' | 'multiple'
export type ToggleGroupOrientation = 'horizontal' | 'vertical'

export type ToggleGroupProps = Omit<
  JSX.IntrinsicElements['div'],
  'class' | 'ref' | 'children' | 'role' | 'defaultValue' | 'onKeydown' | 'items'
> & {
  id?: string
  class?: string
  /** Accessible name of the group. */
  label: string
  items: readonly ToggleGroupItem[]
  /** `single` presses at most one item; `multiple` presses any number. */
  type?: ToggleGroupType
  /** Controlled pressed values. In `single` mode it has at most one entry. */
  value?: readonly string[]
  /** Initial pressed values when uncontrolled. */
  defaultValue?: readonly string[]
  onValueChange?: (value: string[]) => void
  /** In `single` mode, keep one item pressed: pressing it again does nothing. */
  required?: boolean
  disabled?: boolean
  orientation?: ToggleGroupOrientation
  /** Move focus from the last item to the first and back. */
  loop?: boolean
  variant?: ToggleVariant
  size?: ToggleSize
  /** Submits one hidden input per pressed value inside a form. */
  name?: string
  form?: string
  ref?: (element: HTMLDivElement) => void
}

export function ToggleGroup(props: ToggleGroupProps): JSX.Element {
  const merged = mergeProps(
    {
      type: 'single' as ToggleGroupType,
      orientation: 'horizontal' as ToggleGroupOrientation,
      variant: 'default' as ToggleVariant,
      size: 'md' as ToggleSize,
      loop: true,
      required: false,
      disabled: false,
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'class',
    'ref',
    'label',
    'items',
    'type',
    'value',
    'defaultValue',
    'onValueChange',
    'required',
    'disabled',
    'orientation',
    'loop',
    'variant',
    'size',
    'name',
    'form',
  ] as const)
  const uncontrolled = signal<readonly string[]>(local.defaultValue ?? [])
  const pressed = () => local.value ?? uncontrolled()
  const isPressed = (value: string) => pressed().includes(value)
  const isDisabled = (item: ToggleGroupItem) => local.disabled || Boolean(item.disabled)
  // The roving tab stop: the last focused item, else the first pressed one, else the first.
  const focused = signal<string | undefined>(undefined)
  const tabStop = () => {
    const enabled = local.items.filter((item) => !isDisabled(item))
    const last = focused()
    if (last !== undefined && enabled.some((item) => item.value === last)) return last
    return (enabled.find((item) => isPressed(item.value)) ?? enabled[0])?.value
  }
  let root: HTMLDivElement | undefined

  function toggle(value: string): void {
    const current = pressed()
    let next: string[]
    if (local.type === 'multiple') {
      next = current.includes(value)
        ? current.filter((entry) => entry !== value)
        : [...current, value]
    } else if (current.includes(value)) {
      if (local.required) return
      next = []
    } else {
      next = [value]
    }
    uncontrolled.set(next)
    local.onValueChange?.(next)
  }

  function onKeydown(event: KeyboardEvent): void {
    if (!root || event.altKey || event.ctrlKey || event.metaKey) return
    const buttons = Array.from(
      root.querySelectorAll<HTMLButtonElement>('.benos-toggle-group__item'),
    ).filter((button) => !button.disabled)
    const index = buttons.indexOf(event.target as HTMLButtonElement)
    if (index === -1 || buttons.length === 0) return
    const rtl = getComputedStyle(root).direction === 'rtl'
    const step = (delta: number) => {
      const target = index + delta
      if (local.loop) return (target + buttons.length) % buttons.length
      return Math.min(Math.max(target, 0), buttons.length - 1)
    }
    let nextIndex: number | undefined
    switch (event.key) {
      case 'ArrowRight':
        nextIndex = step(rtl ? -1 : 1)
        break
      case 'ArrowLeft':
        nextIndex = step(rtl ? 1 : -1)
        break
      case 'ArrowDown':
        nextIndex = step(1)
        break
      case 'ArrowUp':
        nextIndex = step(-1)
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = buttons.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    buttons[nextIndex]?.focus()
  }

  const ref = (element: HTMLDivElement) => {
    root = element
    local.ref?.(element)
  }

  return (
    <div
      {...native}
      role="group"
      aria-label={local.label}
      class={['benos-toggle-group', 'benos-toggle-group--' + local.orientation, local.class]
        .filter(Boolean)
        .join(' ')}
      data-orientation={local.orientation}
      data-disabled={local.disabled ? 'true' : undefined}
      onKeydown={onKeydown}
      ref={ref}
    >
      <For each={local.items} by={(item) => item.value}>
        {(item) => (
          <button
            type="button"
            class={[
              'benos-toggle',
              'benos-toggle--' + local.variant,
              'benos-toggle--' + local.size,
              'benos-toggle-group__item',
            ].join(' ')}
            aria-pressed={isPressed(item().value) ? 'true' : 'false'}
            data-state={isPressed(item().value) ? 'on' : 'off'}
            data-value={item().value}
            disabled={isDisabled(item())}
            tabIndex={tabStop() === item().value ? 0 : -1}
            dir="auto"
            onFocus={() => focused.set(item().value)}
            onClick={() => toggle(item().value)}
          >
            {item().label}
          </button>
        )}
      </For>
      {local.name !== undefined && (
        <For each={[...pressed()]} by={(value) => value}>
          {(value) => <input type="hidden" name={local.name} form={local.form} value={value()} />}
        </For>
      )}
    </div>
  )
}

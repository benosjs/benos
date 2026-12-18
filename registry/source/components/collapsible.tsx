import { createUniqueId, signal, untrack } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import type { ButtonProps } from './button.js'

export interface CollapsibleOpenChangeDetails {
  open: boolean
}

export type CollapsibleTriggerRenderProps = Omit<ButtonProps, 'children' | 'variant' | 'size'>
export type CollapsibleTrigger = Child | ((props: CollapsibleTriggerRenderProps) => JSX.Element)

export type CollapsibleProps = Omit<JSX.IntrinsicElements['div'], 'class' | 'ref' | 'children'> & {
  id?: string
  class?: string
  /** Trigger label, or a render callback that spreads the props onto a custom button. */
  trigger: CollapsibleTrigger
  triggerClass?: string
  /** Controlled open state. Pair with `onOpenChange`. */
  open?: boolean
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean
  disabled?: boolean
  onOpenChange?: (details: CollapsibleOpenChangeDetails) => void
  children: Child
  ref?: (element: HTMLDivElement) => void
}

/**
 * Disclosure pattern: a button with `aria-expanded` and `aria-controls` shows
 * and hides a content region.
 */
export function Collapsible(props: CollapsibleProps): JSX.Element {
  const merged = mergeProps({ disabled: false }, props)
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'ref',
    'trigger',
    'triggerClass',
    'open',
    'defaultOpen',
    'disabled',
    'onOpenChange',
    'children',
  ] as const)
  const baseId = untrack(() => local.id) ?? createUniqueId()
  const triggerId = baseId + '-trigger'
  const contentId = baseId + '-content'
  const uncontrolled = signal(untrack(() => local.defaultOpen) ?? false)
  const isOpen = () => local.open ?? uncontrolled()
  const state = () => (isOpen() ? 'open' : 'closed')
  const toggle = () => {
    if (local.disabled) return
    const next = !isOpen()
    if (local.open === undefined) uncontrolled.set(next)
    local.onOpenChange?.({ open: next })
  }
  const triggerProps = {
    id: triggerId,
    type: 'button',
    get 'aria-expanded'() {
      return isOpen()
    },
    'aria-controls': contentId,
    get disabled() {
      return local.disabled
    },
    get 'data-state'() {
      return state()
    },
    onClick: toggle,
  } as CollapsibleTriggerRenderProps
  const trigger =
    typeof local.trigger === 'function' ? (
      local.trigger(triggerProps)
    ) : (
      <button
        {...triggerProps}
        class={['benos-collapsible__trigger', local.triggerClass].filter(Boolean).join(' ')}
      >
        <span class="benos-collapsible__label" dir="auto">
          {local.trigger}
        </span>
        <svg class="benos-collapsible__chevron" viewBox="0 0 16 16" aria-hidden="true">
          <polyline points="4 6 8 10 12 6" />
        </svg>
      </button>
    )
  const ref = (element: HTMLDivElement) => local.ref?.(element)

  return (
    <div
      {...native}
      id={local.id}
      class={['benos-collapsible', local.disabled ? 'benos-collapsible--disabled' : '', local.class]
        .filter(Boolean)
        .join(' ')}
      data-state={state()}
      ref={ref}
    >
      {trigger}
      <div
        id={contentId}
        class="benos-collapsible__content"
        data-state={state()}
        hidden={!isOpen()}
        dir="auto"
      >
        {local.children}
      </div>
    </div>
  )
}

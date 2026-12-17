import { createDialog } from '@benosjs/primitives/dialog'
import { mergeProps, Portal, Show, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import type { DialogOptions } from '@benosjs/primitives/dialog'
import { createOverlayHost } from './overlay-host.js'
import type { ButtonProps, ButtonVariant } from './button.js'

export type AlertDialogTriggerRenderProps = Omit<ButtonProps, 'children' | 'variant' | 'size'>
export type AlertDialogTrigger = Child | ((props: AlertDialogTriggerRenderProps) => JSX.Element)

export type AlertDialogProps = Pick<
  DialogOptions,
  'open' | 'defaultOpen' | 'closeOnEscape' | 'dir' | 'onOpenChange'
> & {
  id?: string
  class?: string
  title: Child
  /** Required: an alert dialog must describe the consequence of the action. */
  description: Child
  trigger: AlertDialogTrigger
  triggerVariant?: ButtonVariant
  triggerSize?: 'sm' | 'md' | 'lg'
  triggerClass?: string
  actionLabel?: string
  cancelLabel?: string
  actionVariant?: ButtonVariant
  /** Runs when the action button is pressed; the dialog then closes. */
  onAction?: () => void
  /** Optional extra content between the description and the buttons. */
  children?: Child
  ref?: (element: HTMLDivElement) => void
}

/**
 * Modal confirmation that interrupts the user. Outside clicks do not dismiss
 * it; Escape and Cancel close it without running the action. Focus starts on
 * Cancel, the least destructive choice, and returns to the trigger.
 */
export function AlertDialog(props: AlertDialogProps): JSX.Element {
  const merged = mergeProps(
    {
      closeOnEscape: true,
      actionLabel: 'Continue',
      cancelLabel: 'Cancel',
      actionVariant: 'primary' as ButtonVariant,
      triggerVariant: 'secondary' as ButtonVariant,
      triggerSize: 'md' as const,
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'ref',
    'title',
    'description',
    'trigger',
    'triggerVariant',
    'triggerSize',
    'triggerClass',
    'actionLabel',
    'cancelLabel',
    'actionVariant',
    'onAction',
    'children',
    'open',
    'defaultOpen',
    'closeOnEscape',
    'dir',
    'onOpenChange',
  ] as const)
  let rootElement: HTMLDivElement | undefined
  let cancelElement: HTMLButtonElement | undefined
  const target = createOverlayHost(
    () => rootElement,
    () => local.dir,
  )
  const machine = createDialog(
    () => ({
      ...(local.id === undefined ? {} : { id: local.id }),
      ...(local.open === undefined ? {} : { open: local.open }),
      ...(local.defaultOpen === undefined ? {} : { defaultOpen: local.defaultOpen }),
      role: 'alertdialog' as const,
      modal: true,
      trapFocus: true,
      preventScroll: true,
      restoreFocus: true,
      closeOnEscape: local.closeOnEscape,
      closeOnInteractOutside: false,
      initialFocusEl: () => cancelElement ?? null,
      ...(local.dir === undefined ? {} : { dir: local.dir }),
      ...(local.onOpenChange === undefined ? {} : { onOpenChange: local.onOpenChange }),
    }),
    () => rootElement,
  )
  const api = machine.api
  const machineTriggerProps = api().getTriggerProps()
  const machineTriggerRef = machineTriggerProps.ref as
    ((element: HTMLButtonElement) => void) | undefined
  const triggerProps = {
    ...machineTriggerProps,
    type: 'button',
    tabIndex: 0,
    dir: 'auto',
    ref: (element: HTMLButtonElement) => machineTriggerRef?.(element),
  } as AlertDialogTriggerRenderProps
  const trigger =
    typeof local.trigger === 'function' ? (
      local.trigger(triggerProps)
    ) : (
      <button
        {...triggerProps}
        class={[
          'benos-button',
          'benos-button--' + local.triggerVariant,
          'benos-button--' + local.triggerSize,
          local.triggerClass,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {local.trigger}
      </button>
    )
  const runAction = () => {
    local.onAction?.()
    api().setOpen(false)
  }
  const ref = (element: HTMLDivElement) => {
    rootElement = element
    local.ref?.(element)
  }

  return (
    <div
      {...native}
      id={local.id}
      class={['benos-alert-dialog', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      {trigger}
      <Show when={api().open}>
        <Portal mount={target()}>
          <div class="benos-alert-dialog__positioner" {...api().getPositionerProps()}>
            <div class="benos-alert-dialog__backdrop" {...api().getBackdropProps()} />
            <section class="benos-alert-dialog__content" {...api().getContentProps()}>
              <h2 class="benos-alert-dialog__title" {...api().getTitleProps()} dir="auto">
                {local.title}
              </h2>
              <p
                class="benos-alert-dialog__description"
                {...api().getDescriptionProps()}
                dir="auto"
              >
                {local.description}
              </p>
              {local.children !== undefined && (
                <div class="benos-alert-dialog__body" dir="auto">
                  {local.children}
                </div>
              )}
              <div class="benos-alert-dialog__footer">
                <button
                  class="benos-button benos-button--outline benos-button--md benos-alert-dialog__cancel"
                  type="button"
                  tabIndex={0}
                  dir="auto"
                  onClick={() => api().setOpen(false)}
                  ref={(element) => {
                    cancelElement = element
                  }}
                >
                  {local.cancelLabel}
                </button>
                <button
                  class={
                    'benos-button benos-button--' +
                    local.actionVariant +
                    ' benos-button--md benos-alert-dialog__action'
                  }
                  type="button"
                  tabIndex={0}
                  dir="auto"
                  onClick={runAction}
                >
                  {local.actionLabel}
                </button>
              </div>
            </section>
          </div>
        </Portal>
      </Show>
    </div>
  )
}

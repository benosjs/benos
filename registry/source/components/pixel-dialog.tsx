import { createDialog } from '@benosjs/primitives/dialog'
import { mergeProps, Portal, Show, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import type { DialogOptions } from '@benosjs/primitives/dialog'
import { createOverlayHost } from './overlay-host.js'
import type { PixelButtonProps } from './pixel-button.js'

export type PixelDialogTriggerRenderProps = Omit<PixelButtonProps, 'children' | 'variant' | 'size'>
export type PixelDialogTrigger = Child | ((props: PixelDialogTriggerRenderProps) => JSX.Element)

export type PixelDialogProps = Pick<
  DialogOptions,
  | 'open'
  | 'defaultOpen'
  | 'modal'
  | 'trapFocus'
  | 'preventScroll'
  | 'closeOnEscape'
  | 'closeOnInteractOutside'
  | 'restoreFocus'
  | 'role'
  | 'dir'
  | 'onOpenChange'
> & {
  id?: string
  class?: string
  title: Child
  description?: Child
  trigger: PixelDialogTrigger
  triggerVariant?: 'default' | 'primary' | 'ghost'
  triggerSize?: 'small' | 'regular' | 'large'
  triggerClass?: string
  closeLabel?: string
  children: Child
  'aria-label'?: string
  ref?: (element: HTMLDivElement) => void
}

/** A modal with focus trapping and Escape to close, in the pixel style. */
export function PixelDialog(props: PixelDialogProps): JSX.Element {
  const merged = mergeProps(
    {
      modal: true,
      trapFocus: true,
      preventScroll: true,
      closeOnEscape: true,
      closeOnInteractOutside: true,
      restoreFocus: true,
      role: 'dialog' as const,
      closeLabel: 'Close dialog',
      triggerVariant: 'default' as const,
      triggerSize: 'regular' as const,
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
    'children',
    'closeLabel',
    'open',
    'defaultOpen',
    'modal',
    'trapFocus',
    'preventScroll',
    'closeOnEscape',
    'closeOnInteractOutside',
    'restoreFocus',
    'role',
    'dir',
    'onOpenChange',
    'aria-label',
  ] as const)
  let rootElement: HTMLDivElement | undefined
  const target = createOverlayHost(
    () => rootElement,
    () => local.dir,
  )
  const machine = createDialog(
    () => ({
      ...(local.id === undefined ? {} : { id: local.id }),
      ...(local.open === undefined ? {} : { open: local.open }),
      ...(local.defaultOpen === undefined ? {} : { defaultOpen: local.defaultOpen }),
      modal: local.modal,
      trapFocus: local.trapFocus,
      preventScroll: local.preventScroll,
      closeOnEscape: local.closeOnEscape,
      closeOnInteractOutside: local.closeOnInteractOutside,
      restoreFocus: local.restoreFocus,
      role: local.role,
      ...(local.dir === undefined ? {} : { dir: local.dir }),
      ...(local.onOpenChange === undefined ? {} : { onOpenChange: local.onOpenChange }),
      ...(local['aria-label'] === undefined ? {} : { 'aria-label': local['aria-label'] }),
    }),
    () => rootElement,
  )
  const api = machine.api
  const machineTriggerProps = api().getTriggerProps()
  const machineTriggerRef = machineTriggerProps.ref as
    ((element: HTMLButtonElement) => void) | undefined
  const triggerRef = (element: HTMLButtonElement) => machineTriggerRef?.(element)
  const triggerProps = {
    ...machineTriggerProps,
    type: 'button',
    tabIndex: 0,
    dir: 'auto',
    ref: triggerRef,
  } as PixelDialogTriggerRenderProps
  const trigger =
    typeof local.trigger === 'function' ? (
      local.trigger(triggerProps)
    ) : (
      <button
        {...triggerProps}
        class={[
          'benos-pixel-button',
          local.triggerVariant !== 'default' && 'benos-pixel-button--' + local.triggerVariant,
          local.triggerSize !== 'regular' && 'benos-pixel-button--' + local.triggerSize,
          local.triggerClass,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {local.trigger}
      </button>
    )
  const ref = (element: HTMLDivElement) => {
    rootElement = element
    local.ref?.(element)
  }

  return (
    <div
      {...native}
      id={local.id}
      class={['benos-pixel-dialog', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      {trigger}
      <Show when={api().open}>
        <Portal mount={target()}>
          <div class="benos-pixel-dialog__positioner" {...api().getPositionerProps()}>
            <div class="benos-pixel-dialog__backdrop" {...api().getBackdropProps()} />
            <section
              class="benos-pixel-dialog__content"
              {...api().getContentProps()}
              {...(local['aria-label'] === undefined ? {} : { 'aria-label': local['aria-label'] })}
            >
              <header class="benos-pixel-dialog__header">
                <h2 class="benos-pixel-dialog__title" {...api().getTitleProps()} dir="auto">
                  {local.title}
                </h2>
                {local.description !== undefined && (
                  <p
                    class="benos-pixel-dialog__description"
                    {...api().getDescriptionProps()}
                    dir="auto"
                  >
                    {local.description}
                  </p>
                )}
              </header>
              <div class="benos-pixel-dialog__body" dir="auto">
                {local.children}
              </div>
              <button
                class="benos-pixel-button benos-pixel-button--primary"
                type="button"
                tabIndex={0}
                {...api().getCloseTriggerProps()}
                dir="auto"
              >
                {local.closeLabel}
              </button>
            </section>
          </div>
        </Portal>
      </Show>
    </div>
  )
}

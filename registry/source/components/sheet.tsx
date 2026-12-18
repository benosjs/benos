import { createDialog } from '@benosjs/primitives/dialog'
import { mergeProps, Portal, Show, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import type { DialogOptions } from '@benosjs/primitives/dialog'
import { createOverlayHost } from './overlay-host.js'
import type { ButtonProps, ButtonVariant } from './button.js'

/** Logical side: `start` is the left edge in LTR and the right edge in RTL. */
export type SheetSide = 'start' | 'end' | 'top' | 'bottom'

export type SheetTriggerRenderProps = Omit<ButtonProps, 'children' | 'variant' | 'size'>
export type SheetTrigger = Child | ((props: SheetTriggerRenderProps) => JSX.Element)

export type SheetProps = Pick<
  DialogOptions,
  'open' | 'defaultOpen' | 'closeOnEscape' | 'closeOnInteractOutside' | 'dir' | 'onOpenChange'
> & {
  id?: string
  class?: string
  side?: SheetSide
  title: Child
  description?: Child
  trigger: SheetTrigger
  triggerVariant?: ButtonVariant
  triggerSize?: 'sm' | 'md' | 'lg'
  triggerClass?: string
  /** Accessible name of the icon close button. */
  closeLabel?: string
  children: Child
  ref?: (element: HTMLDivElement) => void
}

/** A modal dialog panel that slides in from one edge of the viewport. */
export function Sheet(props: SheetProps): JSX.Element {
  const merged = mergeProps(
    {
      side: 'end' as SheetSide,
      closeOnEscape: true,
      closeOnInteractOutside: true,
      closeLabel: 'Close',
      triggerVariant: 'secondary' as ButtonVariant,
      triggerSize: 'md' as const,
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'ref',
    'side',
    'title',
    'description',
    'trigger',
    'triggerVariant',
    'triggerSize',
    'triggerClass',
    'closeLabel',
    'children',
    'open',
    'defaultOpen',
    'closeOnEscape',
    'closeOnInteractOutside',
    'dir',
    'onOpenChange',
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
      modal: true,
      trapFocus: true,
      preventScroll: true,
      restoreFocus: true,
      closeOnEscape: local.closeOnEscape,
      closeOnInteractOutside: local.closeOnInteractOutside,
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
  } as SheetTriggerRenderProps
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
  const ref = (element: HTMLDivElement) => {
    rootElement = element
    local.ref?.(element)
  }

  return (
    <div
      {...native}
      id={local.id}
      class={['benos-sheet', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      {trigger}
      <Show when={api().open}>
        <Portal mount={target()}>
          <div class="benos-sheet__positioner" {...api().getPositionerProps()}>
            <div class="benos-sheet__backdrop" {...api().getBackdropProps()} />
            <section
              class={'benos-sheet__content benos-sheet__content--' + local.side}
              data-side={local.side}
              {...api().getContentProps()}
            >
              <header class="benos-sheet__header">
                <h2 class="benos-sheet__title" {...api().getTitleProps()} dir="auto">
                  {local.title}
                </h2>
                {local.description !== undefined && (
                  <p class="benos-sheet__description" {...api().getDescriptionProps()} dir="auto">
                    {local.description}
                  </p>
                )}
              </header>
              <div class="benos-sheet__body" dir="auto">
                {local.children}
              </div>
              <button
                class="benos-sheet__close"
                type="button"
                tabIndex={0}
                {...api().getCloseTriggerProps()}
                aria-label={local.closeLabel}
              >
                <svg class="benos-sheet__close-icon" viewBox="0 0 16 16" aria-hidden="true">
                  <line x1="4" y1="4" x2="12" y2="12" />
                  <line x1="12" y1="4" x2="4" y2="12" />
                </svg>
              </button>
            </section>
          </div>
        </Portal>
      </Show>
    </div>
  )
}

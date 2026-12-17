import { onCleanup } from '@benosjs/core'
import { createDialog } from '@benosjs/primitives/dialog'
import { mergeProps, Portal, Show, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import type { DialogOptions } from '@benosjs/primitives/dialog'
import { createOverlayHost } from './overlay-host.js'
import type { ButtonProps, ButtonVariant } from './button.js'

export type DrawerTriggerRenderProps = Omit<ButtonProps, 'children' | 'variant' | 'size'>
export type DrawerTrigger = Child | ((props: DrawerTriggerRenderProps) => JSX.Element)

export type DrawerProps = Pick<
  DialogOptions,
  'open' | 'defaultOpen' | 'closeOnEscape' | 'closeOnInteractOutside' | 'dir' | 'onOpenChange'
> & {
  id?: string
  class?: string
  title: Child
  description?: Child
  trigger: DrawerTrigger
  triggerVariant?: ButtonVariant
  triggerSize?: 'sm' | 'md' | 'lg'
  triggerClass?: string
  /** Label of the close button in the footer. */
  closeLabel?: string
  /** Extra footer content, placed before the close button. */
  footer?: Child
  /** Allow dragging the handle down to dismiss (pointer only). */
  dragToDismiss?: boolean
  children: Child
  ref?: (element: HTMLDivElement) => void
}

/** Distance in pixels, or share of the panel height, that dismisses on release. */
const dismissDistance = 120
const dismissRatio = 0.3

/** A modal bottom panel with a drag handle and a scrollable body. */
export function Drawer(props: DrawerProps): JSX.Element {
  const merged = mergeProps(
    {
      closeOnEscape: true,
      closeOnInteractOutside: true,
      closeLabel: 'Close',
      dragToDismiss: true,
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
    'closeLabel',
    'footer',
    'dragToDismiss',
    'children',
    'open',
    'defaultOpen',
    'closeOnEscape',
    'closeOnInteractOutside',
    'dir',
    'onOpenChange',
  ] as const)
  let rootElement: HTMLDivElement | undefined
  let contentElement: HTMLElement | undefined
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
  } as DrawerTriggerRenderProps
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

  // Drag-to-dismiss on the handle: follow the pointer down, close past a
  // threshold on release, otherwise settle back.
  let dragStart: number | undefined
  let dragOffset = 0
  const resetDrag = () => {
    dragStart = undefined
    dragOffset = 0
    if (!contentElement) return
    contentElement.style.removeProperty('transform')
    contentElement.removeAttribute('data-dragging')
  }
  const onHandlePointerdown = (event: PointerEvent) => {
    if (!local.dragToDismiss || event.button !== 0) return
    dragStart = event.clientY
    dragOffset = 0
    ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
    contentElement?.setAttribute('data-dragging', '')
    event.preventDefault()
  }
  const onHandlePointermove = (event: PointerEvent) => {
    if (dragStart === undefined || !contentElement) return
    dragOffset = Math.max(0, event.clientY - dragStart)
    contentElement.style.setProperty('transform', `translateY(${dragOffset}px)`)
  }
  const onHandlePointerup = () => {
    if (dragStart === undefined) return
    const height = contentElement?.getBoundingClientRect().height ?? 0
    const dismiss = dragOffset >= Math.min(dismissDistance, height * dismissRatio)
    resetDrag()
    if (dismiss) api().setOpen(false)
  }
  onCleanup(resetDrag)

  const ref = (element: HTMLDivElement) => {
    rootElement = element
    local.ref?.(element)
  }

  return (
    <div
      {...native}
      id={local.id}
      class={['benos-drawer', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      {trigger}
      <Show when={api().open}>
        <Portal mount={target()}>
          <div class="benos-drawer__positioner" {...api().getPositionerProps()}>
            <div class="benos-drawer__backdrop" {...api().getBackdropProps()} />
            <section
              class="benos-drawer__content"
              {...api().getContentProps()}
              ref={(element) => {
                contentElement = element
              }}
            >
              <div
                class={
                  local.dragToDismiss
                    ? 'benos-drawer__handle benos-drawer__handle--draggable'
                    : 'benos-drawer__handle'
                }
                aria-hidden="true"
                onPointerdown={onHandlePointerdown}
                onPointermove={onHandlePointermove}
                onPointerup={onHandlePointerup}
                onPointercancel={resetDrag}
              />
              <header class="benos-drawer__header">
                <h2 class="benos-drawer__title" {...api().getTitleProps()} dir="auto">
                  {local.title}
                </h2>
                {local.description !== undefined && (
                  <p class="benos-drawer__description" {...api().getDescriptionProps()} dir="auto">
                    {local.description}
                  </p>
                )}
              </header>
              {/* Focusable so keyboard users can scroll a body with no controls in it. */}
              <div class="benos-drawer__body" tabIndex={0} dir="auto">
                {local.children}
              </div>
              <footer class="benos-drawer__footer">
                {local.footer}
                <button
                  class="benos-button benos-button--outline benos-button--md benos-drawer__close"
                  type="button"
                  tabIndex={0}
                  {...api().getCloseTriggerProps()}
                  dir="auto"
                >
                  {local.closeLabel}
                </button>
              </footer>
            </section>
          </div>
        </Portal>
      </Show>
    </div>
  )
}

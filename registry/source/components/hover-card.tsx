import { onCleanup, signal, untrack } from '@benosjs/core'
import { createPopover } from '@benosjs/primitives/popover'
import { mergeProps, Portal, Show, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import type { PopoverOptions } from '@benosjs/primitives/popover'
import { createOverlayHost } from './overlay-host.js'

export interface HoverCardOpenChangeDetails {
  open: boolean
}

export type HoverCardProps = Pick<PopoverOptions, 'positioning' | 'dir'> & {
  id?: string
  class?: string
  /** Destination of the trigger link. */
  href: string
  /** Link text. */
  trigger: Child
  triggerClass?: string
  /** Milliseconds of hover or focus before the card opens. */
  openDelay?: number
  /** Milliseconds after pointer and focus leave before the card closes. */
  closeDelay?: number
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (details: HoverCardOpenChangeDetails) => void
  children: Child
  ref?: (element: HTMLSpanElement) => void
}

/**
 * A preview card for sighted pointer and keyboard users. It opens on hover or
 * focus of a link, never takes focus, and closes on Escape. The card is
 * supplemental: the link destination must offer the same information.
 */
export function HoverCard(props: HoverCardProps): JSX.Element {
  const merged = mergeProps(
    {
      openDelay: 600,
      closeDelay: 300,
      positioning: {
        placement: 'bottom-start',
        strategy: 'fixed',
        gutter: 8,
        flip: true,
        overflowPadding: 8,
        fitViewport: true,
      },
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'ref',
    'href',
    'trigger',
    'triggerClass',
    'openDelay',
    'closeDelay',
    'open',
    'defaultOpen',
    'onOpenChange',
    'positioning',
    'dir',
    'children',
  ] as const)
  let rootElement: HTMLSpanElement | undefined
  let triggerElement: HTMLAnchorElement | undefined
  const target = createOverlayHost(
    () => rootElement,
    () => local.dir,
  )
  const uncontrolled = signal(untrack(() => local.defaultOpen) ?? false)
  const isOpen = () => local.open ?? uncontrolled()
  let openTimer: ReturnType<typeof setTimeout> | undefined
  let closeTimer: ReturnType<typeof setTimeout> | undefined
  const clearTimers = () => {
    clearTimeout(openTimer)
    clearTimeout(closeTimer)
  }
  // Pointer and focus presence over the trigger and the card.
  let pointerOnTrigger = false
  let pointerOnContent = false
  let focusInside = false
  const setOpen = (next: boolean) => {
    clearTimers()
    if (!next) pointerOnContent = false
    if (next === untrack(isOpen)) return
    if (local.open === undefined) uncontrolled.set(next)
    local.onOpenChange?.({ open: next })
  }
  const machine = createPopover(
    () => ({
      ...(local.id === undefined ? {} : { id: local.id }),
      open: isOpen(),
      modal: false,
      autoFocus: false,
      portalled: true,
      closeOnEscape: true,
      closeOnInteractOutside: true,
      positioning: { ...merged.positioning, ...local.positioning },
      ...(local.dir === undefined ? {} : { dir: local.dir }),
      onFocusOutside(event) {
        const focusTarget = event.detail.originalEvent.target
        if (focusTarget instanceof Node && triggerElement?.contains(focusTarget))
          event.preventDefault()
      },
      onOpenChange(details) {
        if (!details.open) setOpen(false)
      },
    }),
    () => rootElement,
  )
  const api = machine.api

  const sync = () => {
    clearTimers()
    if (pointerOnTrigger || pointerOnContent || focusInside) {
      if (!untrack(isOpen)) openTimer = setTimeout(() => setOpen(true), local.openDelay)
    } else if (untrack(isOpen)) {
      closeTimer = setTimeout(() => setOpen(false), local.closeDelay)
    }
  }
  const isTouch = (event: PointerEvent) => event.pointerType === 'touch'
  onCleanup(clearTimers)

  const ref = (element: HTMLSpanElement) => {
    rootElement = element
    local.ref?.(element)
  }

  return (
    <span
      {...native}
      id={local.id}
      class={['benos-hover-card', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      <span class="benos-hover-card__anchor" {...api().getAnchorProps()}>
        <a
          class={['benos-hover-card__trigger', local.triggerClass].filter(Boolean).join(' ')}
          href={local.href}
          dir="auto"
          data-state={isOpen() ? 'open' : 'closed'}
          ref={(element) => {
            triggerElement = element
          }}
          onPointerenter={(event) => {
            if (isTouch(event)) return
            pointerOnTrigger = true
            sync()
          }}
          onPointerleave={(event) => {
            if (isTouch(event)) return
            pointerOnTrigger = false
            sync()
          }}
          onFocusin={() => {
            focusInside = true
            sync()
          }}
          onFocusout={() => {
            focusInside = false
            sync()
          }}
        >
          {local.trigger}
        </a>
      </span>
      <Show when={api().open}>
        <Portal mount={target()}>
          <div class="benos-hover-card__positioner" {...api().getPositionerProps()}>
            <div
              class="benos-hover-card__content"
              id={api().getContentProps().id}
              data-state="open"
              data-side={api().getContentProps()['data-side']}
              dir="auto"
              onPointerenter={(event) => {
                if (isTouch(event)) return
                pointerOnContent = true
                sync()
              }}
              onPointerleave={(event) => {
                if (isTouch(event)) return
                pointerOnContent = false
                sync()
              }}
              onFocusin={() => {
                focusInside = true
                sync()
              }}
              onFocusout={() => {
                focusInside = false
                sync()
              }}
            >
              {local.children}
            </div>
          </div>
        </Portal>
      </Show>
    </span>
  )
}

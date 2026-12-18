import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type ScrollAreaOrientation = 'vertical' | 'horizontal' | 'both'

export type ScrollAreaProps = Omit<
  JSX.IntrinsicElements['div'],
  'class' | 'ref' | 'role' | 'tabIndex' | 'aria-label'
> & {
  id?: string
  class?: string
  /** Accessible name of the scrollable region. */
  label: string
  /** Scroll direction. Default `vertical`. */
  orientation?: ScrollAreaOrientation
  /** Maximum block size, as a CSS length or a number of pixels. */
  maxHeight?: string | number
  /** Maximum inline size, as a CSS length or a number of pixels. */
  maxWidth?: string | number
  ref?: (element: HTMLDivElement) => void
}

const length = (value: string | number | undefined) =>
  typeof value === 'number' ? value + 'px' : value

/** Pixels scrolled per Left/Right arrow press, as browsers do natively. */
const ARROW_SCROLL_STEP = 40

/**
 * Scrolls a focused overflow region sideways with Left/Right arrows. Chromium
 * and Firefox do this natively; WebKit only scrolls vertically, so the region
 * handles the keys itself in every engine to behave the same everywhere.
 */
function scrollSideways(event: KeyboardEvent) {
  const element = event.currentTarget as HTMLElement
  if (event.target !== element || event.defaultPrevented) return
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  if (element.scrollWidth <= element.clientWidth + 1) return
  if (getComputedStyle(element).overflowX === 'hidden') return
  event.preventDefault()
  element.scrollBy({ left: event.key === 'ArrowRight' ? ARROW_SCROLL_STEP : -ARROW_SCROLL_STEP })
}

/**
 * A scroll container with thin themed scrollbars. It is a named, focusable
 * region so keyboard users can scroll it with the arrow and page keys.
 */
export function ScrollArea(props: ScrollAreaProps): JSX.Element {
  const merged = mergeProps({ orientation: 'vertical' as ScrollAreaOrientation }, props)
  const [local, native] = splitProps(merged, [
    'class',
    'label',
    'orientation',
    'maxHeight',
    'maxWidth',
    'ref',
    'children',
  ] as const)
  const ref = (element: HTMLDivElement) => {
    element.addEventListener('keydown', scrollSideways)
    local.ref?.(element)
  }

  return (
    <div
      {...native}
      role="region"
      tabIndex={0}
      aria-label={local.label}
      data-orientation={local.orientation}
      class={['benos-scroll-area', 'benos-scroll-area--' + local.orientation, local.class]
        .filter(Boolean)
        .join(' ')}
      style={{
        'max-block-size': length(local.maxHeight),
        'max-inline-size': length(local.maxWidth),
      }}
      ref={ref}
    >
      {local.children}
    </div>
  )
}

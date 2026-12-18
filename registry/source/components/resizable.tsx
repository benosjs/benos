import { createUniqueId, signal } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'

export type ResizableDirection = 'horizontal' | 'vertical'

export interface ResizablePanel {
  id?: string
  content: Child
  /** Initial size in percent of the group. Sizes are normalised to add up to 100. */
  defaultSize: number
  /** Smallest size in percent (default 0). */
  minSize?: number
  /** Largest size in percent (default 100). */
  maxSize?: number
  /** Names the panel and the separator that resizes it. */
  label?: string
}

export type ResizableProps = Omit<
  JSX.IntrinsicElements['div'],
  'class' | 'ref' | 'children' | 'direction' | 'step'
> & {
  id?: string
  class?: string
  /** `horizontal` places panels side by side (default); `vertical` stacks them. */
  direction?: ResizableDirection
  panels: readonly ResizablePanel[]
  /** Percent moved per arrow key press (default 5). */
  step?: number
  /** Called with the panel sizes in percent after every resize. */
  onLayout?: (sizes: number[]) => void
  ref?: (element: HTMLDivElement) => void
}

const round = (value: number) => Math.round(value * 100) / 100

export function Resizable(props: ResizableProps): JSX.Element {
  const merged = mergeProps({ direction: 'horizontal' as ResizableDirection, step: 5 }, props)
  const [local, native] = splitProps(merged, [
    'id',
    'direction',
    'panels',
    'step',
    'onLayout',
    'class',
    'ref',
  ] as const)
  const id = local.id ?? createUniqueId()
  const panels = local.panels
  const total = panels.reduce((sum, panel) => sum + Math.max(panel.defaultSize, 0), 0) || 1
  const sizes = signal<number[]>(
    panels.map((panel) => round((Math.max(panel.defaultSize, 0) / total) * 100)),
  )
  const restore: (number | undefined)[] = []
  const panelElements: HTMLDivElement[] = []
  let rootElement: HTMLDivElement | undefined
  const panelId = (index: number) => panels[index]?.id ?? id + '-panel-' + index
  const horizontal = () => local.direction !== 'vertical'

  /** The range the panel before separator `index` can take without breaking its neighbour. */
  function range(index: number): { min: number; max: number } {
    const current = sizes()
    const pair = (current[index] ?? 0) + (current[index + 1] ?? 0)
    const before = panels[index]
    const after = panels[index + 1]
    return {
      min: round(Math.max(before?.minSize ?? 0, pair - (after?.maxSize ?? 100))),
      max: round(Math.min(before?.maxSize ?? 100, pair - (after?.minSize ?? 0))),
    }
  }

  function resize(index: number, size: number): void {
    const current = sizes()
    const pair = (current[index] ?? 0) + (current[index + 1] ?? 0)
    const { min, max } = range(index)
    const next = round(Math.min(Math.max(size, min), max))
    if (next === current[index]) return
    const updated = [...current]
    updated[index] = next
    updated[index + 1] = round(pair - next)
    sizes.set(updated)
    local.onLayout?.([...updated])
  }

  const isRtl = () => (rootElement ? getComputedStyle(rootElement).direction === 'rtl' : false)

  function onKeydown(index: number, event: KeyboardEvent): void {
    const size = sizes()[index] ?? 0
    const { min, max } = range(index)
    const forward = horizontal() ? (isRtl() ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown'
    const backward = horizontal() ? (isRtl() ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp'
    if (event.key === forward) resize(index, size + local.step)
    else if (event.key === backward) resize(index, size - local.step)
    else if (event.key === 'Home') resize(index, min)
    else if (event.key === 'End') resize(index, max)
    else if (event.key === 'Enter') {
      if (size > min) {
        restore[index] = size
        resize(index, min)
      } else {
        resize(index, restore[index] ?? panels[index]?.defaultSize ?? max)
        restore[index] = undefined
      }
    } else return
    event.preventDefault()
  }

  function onPointerdown(index: number, event: PointerEvent): void {
    if (event.button !== 0) return
    const separator = event.currentTarget as HTMLElement
    const before = panelElements[index]
    const after = panelElements[index + 1]
    if (!before || !after) return
    event.preventDefault()
    separator.focus()
    separator.setPointerCapture(event.pointerId)
    const startSize = sizes()[index] ?? 0
    const pairPercent = startSize + (sizes()[index + 1] ?? 0)
    const box = (element: HTMLElement) => {
      const rect = element.getBoundingClientRect()
      return horizontal() ? rect.width : rect.height
    }
    const pairPixels = box(before) + box(after) || 1
    const start = horizontal() ? event.clientX : event.clientY
    const sign = horizontal() && isRtl() ? -1 : 1
    const move = (moveEvent: PointerEvent) => {
      const position = horizontal() ? moveEvent.clientX : moveEvent.clientY
      resize(index, startSize + ((sign * (position - start)) / pairPixels) * pairPercent)
    }
    const end = () => {
      separator.removeEventListener('pointermove', move)
      separator.removeEventListener('pointerup', end)
      separator.removeEventListener('pointercancel', end)
      separator.removeEventListener('lostpointercapture', end)
      delete separator.dataset.dragging
    }
    separator.dataset.dragging = ''
    separator.addEventListener('pointermove', move)
    separator.addEventListener('pointerup', end)
    separator.addEventListener('pointercancel', end)
    separator.addEventListener('lostpointercapture', end)
  }

  const ref = (element: HTMLDivElement) => {
    rootElement = element
    local.ref?.(element)
  }

  return (
    <div
      {...native}
      id={id}
      data-direction={local.direction}
      class={['benos-resizable', 'benos-resizable--' + local.direction, local.class]
        .filter(Boolean)
        .join(' ')}
      ref={ref}
    >
      {panels.map((panel, index) => (
        <>
          <div
            class="benos-resizable__panel"
            id={panelId(index)}
            role={panel.label === undefined ? undefined : 'group'}
            aria-label={panel.label}
            data-size={sizes()[index]}
            style={{ 'flex-grow': String(sizes()[index] ?? 0) }}
            ref={(element) => {
              panelElements[index] = element
            }}
          >
            {panel.content}
          </div>
          {index < panels.length - 1 && (
            <div
              class="benos-resizable__handle"
              role="separator"
              tabIndex={0}
              aria-orientation={horizontal() ? 'vertical' : 'horizontal'}
              aria-controls={panelId(index)}
              aria-label={panel.label ?? 'Panel ' + (index + 1)}
              aria-valuenow={Math.round(sizes()[index] ?? 0)}
              aria-valuemin={Math.round(range(index).min)}
              aria-valuemax={Math.round(range(index).max)}
              onKeydown={(event) => onKeydown(index, event)}
              onPointerdown={(event) => onPointerdown(index, event)}
            >
              <span class="benos-resizable__grip" aria-hidden="true" />
            </div>
          )}
        </>
      ))}
    </div>
  )
}

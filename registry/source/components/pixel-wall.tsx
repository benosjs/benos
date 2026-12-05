import { onCleanup, onMount } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'
import { mountPixelWall } from './pixel-wall-engine.js'
import type { WallReaction } from './pixel-wall-engine.js'

export type PixelWallProps = Omit<JSX.IntrinsicElements['div'], 'class' | 'ref' | 'style'> & {
  id?: string
  class?: string
  /** What the pointer does: light a fading trail, brighten the grid nearby, both, or nothing. */
  reaction?: WallReaction
  /** `lines` draws a thin grid; `blocks` draws solid squares with gaps. */
  look?: 'lines' | 'blocks'
  /** Dark background with pale lines. */
  dark?: boolean
  /** Width and height of one cell, in pixels. Defaults to 32. */
  cellSize?: number
  /** How long a lit cell takes to fade, in milliseconds. */
  fade?: number
  /** How far the spotlight reaches, in cells. */
  radius?: number
  ref?: (element: HTMLDivElement) => void
}

/**
 * A section background made of even square cells that can react to the pointer.
 * The grid is plain CSS. The reaction starts once, when the wall is mounted, with
 * the props it has then.
 */
export function PixelWall(props: PixelWallProps): JSX.Element {
  const merged = mergeProps({ reaction: 'trail' as WallReaction, dark: false }, props)
  const [local, native] = splitProps(merged, [
    'reaction',
    'look',
    'dark',
    'cellSize',
    'fade',
    'radius',
    'class',
    'ref',
    'children',
  ] as const)
  let element: HTMLDivElement | undefined
  let stop: (() => void) | undefined
  const ref = (node: HTMLDivElement) => {
    element = node
    local.ref?.(node)
  }

  onMount(() => {
    if (!element) return
    stop = mountPixelWall(element, {
      reaction: local.reaction,
      ...(local.fade === undefined ? {} : { fade: local.fade }),
      ...(local.radius === undefined ? {} : { radius: local.radius }),
    })
  })
  onCleanup(() => stop?.())

  return (
    <div
      {...native}
      class={[
        'benos-pixel-wall',
        local.look === 'blocks' && 'benos-pixel-wall--blocks',
        local.dark && 'benos-pixel-wall--dark',
        local.class,
      ]
        .filter(Boolean)
        .join(' ')}
      {...(local.cellSize === undefined
        ? {}
        : { style: `--benos-pixel-wall-size: ${local.cellSize}px` })}
      ref={ref}
    >
      <div class="benos-pixel-wall__content">{local.children}</div>
    </div>
  )
}

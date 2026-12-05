/**
 * The hover behaviour of the pixel wall. It has no dependencies, so it can also be
 * used on its own, outside a Benos component.
 *
 * The grid itself is drawn by CSS and never moves. This adds a transparent canvas
 * on top that draws only what the pointer changes: cells that light up and fade
 * (the trail), and a brighter patch of grid around the pointer (the spotlight).
 */

export type WallReaction = 'none' | 'trail' | 'spotlight' | 'both'

export interface WallOptions {
  reaction?: WallReaction
  /** How long a lit cell takes to fade out, in milliseconds. */
  fade?: number
  /** How far the spotlight reaches, in cells. */
  radius?: number
}

export const WALL_DEFAULTS = { reaction: 'trail', fade: 900, radius: 4.5 } as const

/** The column and row of the cell under a point. */
export function cellAt(x: number, y: number, size: number): [number, number] {
  return [Math.floor(x / size), Math.floor(y / size)]
}

/** How bright a lit cell is, from 1 when just touched down to 0 once it has faded. */
export function trailStrength(age: number, fade: number): number {
  if (fade <= 0) return 0
  // A cell can be touched a moment "after" the frame that draws it, because a frame's
  // clock reading is taken before the pointer events inside it. Treat that as brand new.
  const left = 1 - Math.max(0, age) / fade
  // Squaring makes it linger bright, then drop away, instead of dimming evenly.
  return left <= 0 ? 0 : left * left
}

/** How bright the spotlight is at a distance from the pointer, both measured in cells. */
export function spotStrength(distance: number, radius: number): number {
  if (radius <= 0) return 0
  return Math.max(0, 1 - distance / radius)
}

/**
 * Starts the hover behaviour on a wall element and returns a function that stops it.
 * Does nothing for reaction "none", or when the visitor has asked for reduced motion.
 */
export function mountPixelWall(wall: HTMLElement, options: WallOptions = {}): () => void {
  const reaction = options.reaction ?? WALL_DEFAULTS.reaction
  const fade = options.fade ?? WALL_DEFAULTS.fade
  const radius = options.radius ?? WALL_DEFAULTS.radius
  if (reaction === 'none') return () => {}
  if (
    typeof window === 'undefined' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return () => {}

  const canvas = document.createElement('canvas')
  canvas.className = 'benos-pixel-wall__canvas'
  canvas.setAttribute('aria-hidden', 'true')
  wall.prepend(canvas)
  const context = canvas.getContext('2d')
  if (!context) {
    canvas.remove()
    return () => {}
  }
  // A typed copy, so the drawing functions below know the context exists.
  const g: CanvasRenderingContext2D = context

  const useTrail = reaction === 'trail' || reaction === 'both'
  const useSpot = reaction === 'spotlight' || reaction === 'both'
  /** When each lit cell was last touched, keyed by "column,row". */
  const lit = new Map<string, number>()
  let pointer: [number, number] | null = null
  let size = 32
  let width = 0
  let height = 0
  let litColour = ''
  let lineColour = ''
  let blocks = false
  let frame = 0

  function measure() {
    const styles = getComputedStyle(wall)
    size = Math.max(4, parseFloat(styles.getPropertyValue('--benos-pixel-wall-size')) || 32)
    litColour = styles.getPropertyValue('--benos-pixel-wall-lit').trim() || '#d2431a'
    lineColour = styles.getPropertyValue('--benos-pixel-wall-line').trim() || '#1d1b26'
    blocks = wall.classList.contains('benos-pixel-wall--blocks')
    width = wall.clientWidth
    height = wall.clientHeight
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    g.setTransform(ratio, 0, 0, ratio, 0, 0)
  }

  function draw(now: number) {
    frame = 0
    g.clearRect(0, 0, width, height)
    const inset = blocks ? 2 : 1

    if (useSpot && pointer) {
      const [px, py] = pointer
      const reach = Math.ceil(radius) + 1
      const [cx, cy] = cellAt(px, py, size)
      g.fillStyle = lineColour
      for (let row = cy - reach; row <= cy + reach; row++) {
        for (let column = cx - reach; column <= cx + reach; column++) {
          const distance = Math.hypot((column + 0.5) * size - px, (row + 0.5) * size - py) / size
          const strength = spotStrength(distance, radius)
          if (strength <= 0) continue
          const x = column * size
          const y = row * size
          if (blocks) {
            g.globalAlpha = strength * 0.14
            g.fillRect(x + 1, y + 1, size - 2, size - 2)
          } else {
            g.globalAlpha = strength * 0.3
            g.fillRect(x, y, size, 1)
            g.fillRect(x, y, 1, size)
          }
        }
      }
    }

    g.fillStyle = litColour
    for (const [key, touched] of lit) {
      const strength = trailStrength(now - touched, fade)
      if (strength <= 0) {
        lit.delete(key)
        continue
      }
      const [column = 0, row = 0] = key.split(',').map(Number)
      g.globalAlpha = strength * 0.9
      g.fillRect(column * size + 1, row * size + 1, size - inset, size - inset)
    }
    g.globalAlpha = 1

    // Keep animating only while something is still fading; otherwise the wall costs nothing.
    if (lit.size > 0) schedule()
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw)
  }

  function onMove(event: PointerEvent) {
    const box = wall.getBoundingClientRect()
    const x = event.clientX - box.left - wall.clientLeft
    const y = event.clientY - box.top - wall.clientTop
    pointer = [x, y]
    if (useTrail && x >= 0 && y >= 0 && x < width && y < height) {
      lit.set(cellAt(x, y, size).join(','), performance.now())
    }
    schedule()
  }

  function onLeave() {
    pointer = null
    schedule()
  }

  const resizer = new ResizeObserver(() => {
    measure()
    schedule()
  })
  measure()
  resizer.observe(wall)
  wall.addEventListener('pointermove', onMove)
  wall.addEventListener('pointerleave', onLeave)

  return () => {
    if (frame) cancelAnimationFrame(frame)
    resizer.disconnect()
    wall.removeEventListener('pointermove', onMove)
    wall.removeEventListener('pointerleave', onLeave)
    canvas.remove()
  }
}

/** Starts every wall on the page that asks for a reaction with a data-benos-pixel-wall attribute. */
export function mountAllPixelWalls(root: ParentNode = document): Array<() => void> {
  return Array.from(root.querySelectorAll<HTMLElement>('[data-benos-pixel-wall]')).map((wall) =>
    mountPixelWall(wall, {
      reaction: (wall.dataset.benosPixelWall || WALL_DEFAULTS.reaction) as WallReaction,
      ...(wall.dataset.benosPixelWallFade ? { fade: Number(wall.dataset.benosPixelWallFade) } : {}),
      ...(wall.dataset.benosPixelWallRadius
        ? { radius: Number(wall.dataset.benosPixelWallRadius) }
        : {}),
    }),
  )
}

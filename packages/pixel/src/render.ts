import {
  TRANSPARENT,
  spriteHeight,
  spriteWidth,
  type Sprite,
} from './format.js'

/** Raw pixels, four bytes each in red, green, blue, alpha order. Works with canvas ImageData. */
export interface Bitmap {
  width: number
  height: number
  data: Uint8ClampedArray
}

export function createBitmap(width: number, height: number): Bitmap {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) }
}

function parseHex(color: string): [number, number, number] {
  return [
    parseInt(color.slice(1, 3), 16),
    parseInt(color.slice(3, 5), 16),
    parseInt(color.slice(5, 7), 16),
  ]
}

/** Draws a sprite onto a bitmap. Each sprite pixel becomes a `scale` by `scale` block. */
export function drawSprite(
  target: Bitmap,
  sprite: Sprite,
  left = 0,
  top = 0,
  scale = 1,
): void {
  const colors = new Map(
    Object.entries(sprite.palette).map(([char, color]) => [
      char,
      parseHex(color),
    ]),
  )
  sprite.rows.forEach((row, y) => {
    ;[...row].forEach((char, x) => {
      if (char === TRANSPARENT) return
      const color = colors.get(char)
      if (!color)
        throw new Error(`${sprite.id}: no palette entry for '${char}'`)
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const px = left + x * scale + dx
          const py = top + y * scale + dy
          if (px < 0 || py < 0 || px >= target.width || py >= target.height)
            continue
          target.data.set([...color, 255], (py * target.width + px) * 4)
        }
      }
    })
  })
}

/** A sprite as pixels, enlarged by a whole-number scale. */
export function renderSprite(sprite: Sprite, scale = 1): Bitmap {
  if (!Number.isInteger(scale) || scale < 1)
    throw new Error(`Scale must be a whole number of 1 or more, got ${scale}`)
  const bitmap = createBitmap(
    spriteWidth(sprite) * scale,
    spriteHeight(sprite) * scale,
  )
  drawSprite(bitmap, sprite, 0, 0, scale)
  return bitmap
}

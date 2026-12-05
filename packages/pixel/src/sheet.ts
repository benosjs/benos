import { spriteHeight, spriteWidth, type Sprite } from './format.js'
import { createBitmap, drawSprite, type Bitmap } from './render.js'
import { must } from './must.js'

export interface SheetFrame {
  x: number
  y: number
  width: number
  height: number
}

export interface SpriteSheet {
  bitmap: Bitmap
  /** Where each sprite sits on the sheet, by sprite id. */
  frames: Record<string, SheetFrame>
}

/**
 * Packs sprites onto one image, tallest first, in rows no wider than `maxWidth`,
 * with `gap` clear pixels between them so neighbours never bleed when scaled.
 */
export function packSheet(
  sprites: Sprite[],
  maxWidth = 128,
  gap = 1,
): SpriteSheet {
  const ordered = [...sprites].sort(
    (a, b) =>
      spriteHeight(b) - spriteHeight(a) ||
      spriteWidth(b) - spriteWidth(a) ||
      a.id.localeCompare(b.id),
  )
  const frames: Record<string, SheetFrame> = {}
  let x = 0
  let y = 0
  let rowHeight = 0
  let sheetWidth = 0

  for (const sprite of ordered) {
    const width = spriteWidth(sprite)
    const height = spriteHeight(sprite)
    if (x > 0 && x + width > maxWidth) {
      x = 0
      y += rowHeight + gap
      rowHeight = 0
    }
    frames[sprite.id] = { x, y, width, height }
    x += width + gap
    rowHeight = Math.max(rowHeight, height)
    sheetWidth = Math.max(sheetWidth, x - gap)
  }

  const bitmap = createBitmap(sheetWidth, y + rowHeight)
  for (const sprite of ordered)
    drawSprite(
      bitmap,
      sprite,
      must(frames[sprite.id]).x,
      must(frames[sprite.id]).y,
    )
  return { bitmap, frames }
}

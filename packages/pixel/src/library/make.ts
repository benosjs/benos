import type { Sprite } from '../format.js'
import { paletteFor } from '../palette.js'

/** Builds a library sprite. Without a palette, colours come from the house palette. */
export function make(
  id: string,
  name: string,
  tags: string[],
  rows: string[],
  palette?: Record<string, string>,
): Sprite {
  return {
    id,
    name,
    tags,
    rows,
    palette: palette ? paletteFor(rows, palette) : paletteFor(rows),
  }
}

/** Checks that hand-typed rows are all `width` wide, so a typo fails loudly. */
export function art(width: number, rows: string[]): string[] {
  rows.forEach((row, y) => {
    if (row.length !== width)
      throw new Error(
        `Row ${y} "${row}" is ${row.length} wide, expected ${width}`,
      )
  })
  return rows
}

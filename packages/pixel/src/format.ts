/**
 * The shared sprite format: a text map plus a palette.
 *
 * Each string in `rows` is one row of pixels and each character is one pixel. A
 * character is looked up in `palette` to get its colour; '.' is always transparent.
 * Recolouring a sprite is swapping palette values, and nothing else changes.
 */

export const TRANSPARENT = '.'

export interface Sprite {
  /** Lowercase words joined by hyphens. Used in URLs and file names. */
  id: string
  name: string
  tags: string[]
  /** One character per pixel, mapped to a "#rrggbb" colour. */
  palette: Record<string, string>
  rows: string[]
}

export const spriteWidth = (sprite: Sprite) => sprite.rows[0]?.length ?? 0
export const spriteHeight = (sprite: Sprite) => sprite.rows.length

/** Lists everything wrong with a sprite. An empty list means it is valid. */
export function validateSprite(sprite: Sprite): string[] {
  const problems: string[] = []
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(sprite.id))
    problems.push(`id "${sprite.id}" is not lowercase-with-hyphens`)
  if (!sprite.name.trim()) problems.push('name is empty')
  if (sprite.rows.length === 0) problems.push('has no rows')

  const width = spriteWidth(sprite)
  sprite.rows.forEach((row, y) => {
    if (row.length !== width)
      problems.push(`row ${y} is ${row.length} wide, expected ${width}`)
    for (const char of row) {
      if (char !== TRANSPARENT && !(char in sprite.palette))
        problems.push(`row ${y} uses '${char}', which is not in the palette`)
    }
  })

  for (const [char, color] of Object.entries(sprite.palette)) {
    if (char.length !== 1 || char === TRANSPARENT)
      problems.push(
        `palette key '${char}' must be one character other than '.'`,
      )
    if (!/^#[0-9a-f]{6}$/.test(color))
      problems.push(`palette colour "${color}" is not lowercase #rrggbb`)
  }

  const used = new Set(sprite.rows.join(''))
  for (const char of Object.keys(sprite.palette)) {
    if (!used.has(char)) problems.push(`palette entry '${char}' is never used`)
  }
  if (sprite.rows.every((row) => /^\.*$/.test(row)))
    problems.push('is completely transparent')
  return problems
}

import { brightness, fromHsl, mix, toHex, toHsl } from './color.js'
import type { Sprite } from './format.js'
import { must } from './must.js'

/** A copy of the sprite with some palette entries replaced. Unknown characters are ignored. */
export function recolour(
  sprite: Sprite,
  changes: Record<string, string>,
): Sprite {
  const palette = { ...sprite.palette }
  for (const [char, colour] of Object.entries(changes)) {
    if (char in palette) palette[char] = colour.toLowerCase()
  }
  return { ...sprite, palette }
}

/** A copy of the sprite with every colour passed through `change`. */
export function mapPalette(
  sprite: Sprite,
  change: (colour: string) => string,
): Sprite {
  return {
    ...sprite,
    palette: Object.fromEntries(
      Object.entries(sprite.palette).map(([char, colour]) => [
        char,
        change(colour),
      ]),
    ),
  }
}

/** Rotates every colour around the colour wheel. Greys stay grey. */
export function shiftHue(sprite: Sprite, degrees: number): Sprite {
  if (degrees % 360 === 0) return sprite
  return mapPalette(sprite, (colour) => {
    const [hue, saturation, lightness] = toHsl(colour)
    return fromHsl(hue + degrees, saturation, lightness)
  })
}

/** Picks the ramp colour that matches a colour's brightness. The ramp runs dark to light. */
const onRamp = (ramp: string[]) => (colour: string) =>
  must(
    ramp[
      Math.min(ramp.length - 1, Math.floor(brightness(colour) * ramp.length))
    ],
  )

export interface RecolourPreset {
  id: string
  name: string
  apply: (colour: string) => string
}

export const RECOLOUR_PRESETS: RecolourPreset[] = [
  {
    id: 'greyscale',
    name: 'Greyscale',
    apply: (colour) => {
      const level = brightness(colour) * 255
      return toHex([level, level, level])
    },
  },
  {
    id: 'handheld',
    name: 'Handheld',
    apply: onRamp(['#0f380f', '#306230', '#8bac0f', '#9bbc0f']),
  },
  {
    id: 'night',
    name: 'Night',
    apply: (colour) => mix(colour, '#1a1c3a', 0.45),
  },
  {
    id: 'sunset',
    name: 'Sunset',
    apply: onRamp([
      '#2d1b3d',
      '#7a2e4d',
      '#c8553d',
      '#f28f3b',
      '#ffd07b',
      '#fff4d6',
    ]),
  },
  {
    id: 'blueprint',
    name: 'Blueprint',
    apply: onRamp(['#0b2a5b', '#1d4e9e', '#5b9bea', '#d6e8ff']),
  },
]

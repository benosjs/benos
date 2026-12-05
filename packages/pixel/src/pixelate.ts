import { toHex, toRgb, type Rgb } from './color.js'
import type { Sprite } from './format.js'
import { HOUSE_PALETTE } from './palette.js'
import type { Bitmap } from './render.js'
import { must } from './must.js'

/**
 * Turns a photo or drawing into a sprite in the shared format: shrink it to a few
 * pixels, reduce it to a small palette, and optionally dither to fake extra shades.
 */

export type Dither = 'none' | 'ordered' | 'diffusion'

export interface PixelateOptions {
  /** Length of the longer side of the result, in pixels. The shape of the image is kept. */
  size: number
  /** Either a fixed list of "#rrggbb" colours, or a number of colours to find in the image. */
  palette: string[] | number
  dither?: Dither
}

/** One character per palette entry. Sixty-two is the most colours a sprite can hold. */
const ALPHABET =
  'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
export const MAX_COLOURS = ALPHABET.length

export interface NamedPalette {
  id: string
  name: string
  colours: string[]
}

export const FIXED_PALETTES: NamedPalette[] = [
  {
    id: 'house',
    name: 'House palette',
    colours: [...new Set(Object.values(HOUSE_PALETTE))],
  },
  {
    id: 'handheld',
    name: 'Handheld green',
    colours: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
  },
  {
    id: 'grey',
    name: 'Four greys',
    colours: ['#1a1a1a', '#6b6b6b', '#b5b5b5', '#f4f4f4'],
  },
  { id: 'ink', name: 'Black and white', colours: ['#1d1b26', '#faf8f3'] },
]

/** The size of the result for a source image, keeping its shape and never rounding a side to zero. */
export function fitSize(
  sourceWidth: number,
  sourceHeight: number,
  size: number,
): [number, number] {
  const scale = size / Math.max(sourceWidth, sourceHeight)
  return [
    Math.max(1, Math.round(sourceWidth * scale)),
    Math.max(1, Math.round(sourceHeight * scale)),
  ]
}

/** A cell of the shrunken image: its average colour, or null where the source is mostly see-through. */
type Cell = Rgb | null

/** Shrinks a bitmap by averaging each block of source pixels, weighted by how opaque they are. */
export function shrink(source: Bitmap, width: number, height: number): Cell[] {
  const cells: Cell[] = []
  for (let y = 0; y < height; y++) {
    const top = Math.floor((y * source.height) / height)
    const bottom = Math.max(
      top + 1,
      Math.floor(((y + 1) * source.height) / height),
    )
    for (let x = 0; x < width; x++) {
      const left = Math.floor((x * source.width) / width)
      const right = Math.max(
        left + 1,
        Math.floor(((x + 1) * source.width) / width),
      )
      let r = 0
      let g = 0
      let b = 0
      let alpha = 0
      for (let sy = top; sy < bottom; sy++) {
        for (let sx = left; sx < right; sx++) {
          const i = (sy * source.width + sx) * 4
          const a = must(source.data[i + 3])
          r += must(source.data[i]) * a
          g += must(source.data[i + 1]) * a
          b += must(source.data[i + 2]) * a
          alpha += a
        }
      }
      const count = (bottom - top) * (right - left)
      cells.push(alpha / count < 128 ? null : [r / alpha, g / alpha, b / alpha])
    }
  }
  return cells
}

/** Finds up to `count` colours that represent the pixels well, by repeatedly splitting the widest group. */
export function findPalette(pixels: Rgb[], count: number): string[] {
  if (pixels.length === 0) return []
  let groups: Rgb[][] = [pixels]
  while (groups.length < count) {
    // Split the group with the widest spread on any one channel, along that channel.
    let widest = -1
    let channel: 0 | 1 | 2 = 0
    let spread = 0
    groups.forEach((group, index) => {
      for (const c of [0, 1, 2] as const) {
        let min = 255
        let max = 0
        for (const pixel of group) {
          if (pixel[c] < min) min = pixel[c]
          if (pixel[c] > max) max = pixel[c]
        }
        if (max - min > spread) {
          spread = max - min
          widest = index
          channel = c
        }
      }
    })
    if (widest < 0) break // every group is a single colour
    const along = channel
    const sorted = [...must(groups[widest])].sort((a, b) => a[along] - b[along])
    const value = (index: number) => must(sorted[index])[along]
    // Cut at the largest jump near the middle so identical colours stay together.
    let cut = Math.floor(sorted.length / 2)
    while (cut < sorted.length - 1 && value(cut) === value(cut - 1)) cut++
    if (value(cut) === value(cut - 1)) {
      cut = Math.floor(sorted.length / 2)
      while (cut > 1 && value(cut) === value(cut - 1)) cut--
    }
    groups = [
      ...groups.slice(0, widest),
      sorted.slice(0, cut),
      sorted.slice(cut),
      ...groups.slice(widest + 1),
    ]
  }
  const colours = groups.map((group) => {
    const sum = group.reduce(
      (total, pixel) => [
        total[0] + pixel[0],
        total[1] + pixel[1],
        total[2] + pixel[2],
      ],
      [0, 0, 0],
    )
    return toHex([
      sum[0] / group.length,
      sum[1] / group.length,
      sum[2] / group.length,
    ])
  })
  return [...new Set(colours)]
}

/** Index of the palette colour closest to a colour, weighting channels roughly as the eye does. */
export function nearest(colour: Rgb, palette: Rgb[]): number {
  let best = 0
  let bestDistance = Infinity
  palette.forEach((candidate, index) => {
    const distance =
      3 * (colour[0] - candidate[0]) ** 2 +
      4 * (colour[1] - candidate[1]) ** 2 +
      2 * (colour[2] - candidate[2]) ** 2
    if (distance < bestDistance) {
      bestDistance = distance
      best = index
    }
  })
  return best
}

// A 4 by 4 threshold pattern for ordered dithering, as offsets from -0.5 to just under 0.5.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (value) => value / 16 - 0.5 + 1 / 32,
)

/** Converts a bitmap into a sprite. */
export function pixelate(source: Bitmap, options: PixelateOptions): Sprite {
  const [width, height] = fitSize(source.width, source.height, options.size)
  const cells = shrink(source, width, height)
  const solid = cells.filter((cell): cell is Rgb => cell !== null)

  const wanted =
    typeof options.palette === 'number'
      ? findPalette(solid, Math.min(options.palette, MAX_COLOURS))
      : options.palette
  const colours = [
    ...new Set(wanted.map((colour) => colour.toLowerCase())),
  ].slice(0, MAX_COLOURS)
  if (colours.length === 0) colours.push('#000000')
  const rgb = colours.map(toRgb)
  const dither = options.dither ?? 'none'
  // How far ordered dithering pushes a colour: wider when the palette has fewer colours.
  const strength = 255 / Math.max(2, Math.cbrt(colours.length) * 1.5)

  const work = cells.map((cell) => (cell ? ([...cell] as Rgb) : null))
  const picks: Array<number | null> = []
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cell = work[y * width + x]
      if (!cell) {
        picks.push(null)
        continue
      }
      const offset =
        dither === 'ordered' ? must(BAYER[(y % 4) * 4 + (x % 4)]) * strength : 0
      const target: Rgb = [cell[0] + offset, cell[1] + offset, cell[2] + offset]
      const index = nearest(target, rgb)
      picks.push(index)

      if (dither === 'diffusion') {
        // Floyd-Steinberg: pass the rounding error on to the pixels not yet visited.
        const chosen = must(rgb[index])
        const error: Rgb = [
          cell[0] - chosen[0],
          cell[1] - chosen[1],
          cell[2] - chosen[2],
        ]
        const spread: Array<[number, number, number]> = [
          [1, 0, 7 / 16],
          [-1, 1, 3 / 16],
          [0, 1, 5 / 16],
          [1, 1, 1 / 16],
        ]
        for (const [dx, dy, share] of spread) {
          const nx = x + dx
          const ny = y + dy
          if (nx < 0 || nx >= width || ny >= height) continue
          const neighbour = work[ny * width + nx]
          if (neighbour)
            for (const c of [0, 1, 2] as const) neighbour[c] += error[c] * share
        }
      }
    }
  }

  // Keep only the colours that ended up in the picture, so the palette has no unused entries.
  const used = [
    ...new Set(picks.filter((pick): pick is number => pick !== null)),
  ].sort((a, b) => a - b)
  const charFor = new Map(
    used.map((index, position) => [index, must(ALPHABET[position])]),
  )
  const rows = Array.from({ length: height }, (_, y) =>
    picks
      .slice(y * width, (y + 1) * width)
      .map((pick) => (pick === null ? '.' : must(charFor.get(pick))))
      .join(''),
  )
  const palette = Object.fromEntries(
    used.map((index) => [must(charFor.get(index)), must(colours[index])]),
  )
  return {
    id: 'pixel-art',
    name: 'Pixel art',
    tags: ['generated'],
    palette,
    rows,
  }
}

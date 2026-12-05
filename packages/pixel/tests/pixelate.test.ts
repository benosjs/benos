import { describe, expect, it } from 'vitest'
import {
  FIXED_PALETTES,
  MAX_COLOURS,
  createBitmap,
  findPalette,
  fitSize,
  nearest,
  pixelate,
  shrink,
  validateSprite,
  type Bitmap,
} from '../src/index.js'

/** A bitmap where each pixel's colour comes from a function of its position. */
function paint(
  width: number,
  height: number,
  colour: (x: number, y: number) => [number, number, number, number],
): Bitmap {
  const bitmap = createBitmap(width, height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      bitmap.data.set(colour(x, y), (y * width + x) * 4)
  return bitmap
}

const INK =
  FIXED_PALETTES.find((palette) => palette.id === 'ink')?.colours ?? []

describe('fitSize', () => {
  it('scales the longer side to the size and keeps the shape', () => {
    expect(fitSize(400, 200, 32)).toEqual([32, 16])
    expect(fitSize(200, 400, 32)).toEqual([16, 32])
    expect(fitSize(100, 100, 16)).toEqual([16, 16])
  })

  it('never rounds a side down to nothing', () => {
    expect(fitSize(1000, 3, 16)).toEqual([16, 1])
  })
})

describe('shrink', () => {
  it('averages each block of pixels', () => {
    const source = paint(4, 2, (x) =>
      x < 2 ? [0, 0, 0, 255] : [200, 100, 50, 255],
    )
    expect(shrink(source, 2, 1)).toEqual([
      [0, 0, 0],
      [200, 100, 50],
    ])
    expect(shrink(source, 1, 1)).toEqual([[100, 50, 25]])
  })

  it('treats mostly see-through blocks as empty and ignores see-through pixels in the average', () => {
    const source = paint(2, 2, (x, y) =>
      x === 0 ? [255, 0, 0, 255] : y === 0 ? [0, 0, 255, 0] : [0, 0, 255, 0],
    )
    expect(shrink(source, 2, 1)).toEqual([[255, 0, 0], null])
    const mostlySolid = paint(4, 1, (x) =>
      x === 0 ? [0, 255, 0, 0] : [255, 0, 0, 255],
    )
    expect(shrink(mostlySolid, 1, 1)).toEqual([[255, 0, 0]])
  })

  it('can enlarge a tiny image without reading outside it', () => {
    const source = paint(1, 1, () => [10, 20, 30, 255])
    expect(shrink(source, 3, 3)).toEqual(Array(9).fill([10, 20, 30]))
  })
})

describe('findPalette', () => {
  it('returns the exact colours when there are no more than asked for', () => {
    const pixels: Array<[number, number, number]> = [
      [255, 0, 0],
      [255, 0, 0],
      [0, 0, 255],
      [0, 255, 0],
    ]
    expect(findPalette(pixels, 8).sort()).toEqual([
      '#0000ff',
      '#00ff00',
      '#ff0000',
    ])
  })

  it('never returns more colours than asked for', () => {
    const pixels = Array.from(
      { length: 500 },
      (_, i): [number, number, number] => [
        i % 256,
        (i * 7) % 256,
        (i * 13) % 256,
      ],
    )
    for (const count of [2, 4, 8, 16])
      expect(findPalette(pixels, count)).toHaveLength(count)
  })

  it('separates two clear clusters', () => {
    const pixels: Array<[number, number, number]> = [
      [0, 0, 0],
      [10, 10, 10],
      [250, 250, 250],
      [240, 240, 240],
    ]
    expect(findPalette(pixels, 2)).toEqual(['#050505', '#f5f5f5'])
  })

  it('copes with no pixels', () => {
    expect(findPalette([], 4)).toEqual([])
  })
})

describe('nearest', () => {
  it('picks the closest palette colour', () => {
    const palette: Array<[number, number, number]> = [
      [0, 0, 0],
      [255, 255, 255],
      [255, 0, 0],
    ]
    expect(nearest([20, 10, 5], palette)).toBe(0)
    expect(nearest([230, 240, 250], palette)).toBe(1)
    expect(nearest([200, 30, 30], palette)).toBe(2)
  })
})

describe('pixelate', () => {
  const gradient = paint(64, 64, (x) => [x * 4, x * 4, x * 4, 255])

  it('makes a valid sprite of the requested size', () => {
    const sprite = pixelate(
      paint(80, 40, (x, y) => [x * 3, y * 6, 128, 255]),
      { size: 16, palette: 8 },
    )
    expect(validateSprite(sprite)).toEqual([])
    expect([sprite.rows[0].length, sprite.rows.length]).toEqual([16, 8])
    expect(Object.keys(sprite.palette).length).toBeLessThanOrEqual(8)
  })

  it('uses only colours from a fixed palette', () => {
    const sprite = pixelate(gradient, { size: 16, palette: INK })
    expect(Object.values(sprite.palette).sort()).toEqual([...INK].sort())
    // Dark on the left of the gradient, light on the right, switching once near the middle.
    expect(sprite.rows[0]).toMatch(/^a{7,9}b{7,9}$/)
  })

  it('keeps see-through areas transparent', () => {
    const source = paint(8, 8, (x) => (x < 4 ? [255, 0, 0, 255] : [0, 0, 0, 0]))
    const sprite = pixelate(source, { size: 4, palette: 4 })
    expect(sprite.rows).toEqual(['aa..', 'aa..', 'aa..', 'aa..'])
    expect(sprite.palette).toEqual({ a: '#ff0000' })
  })

  it('gives a valid sprite for a fully see-through image', () => {
    const sprite = pixelate(
      paint(8, 8, () => [0, 0, 0, 0]),
      { size: 4, palette: 4 },
    )
    expect(sprite.rows).toEqual(['....', '....', '....', '....'])
    expect(sprite.palette).toEqual({})
  })

  it('dithers a flat mid grey into a mix of black and white, but leaves it flat without dithering', () => {
    const grey = paint(32, 32, () => [128, 128, 128, 255])
    const flat = pixelate(grey, { size: 16, palette: INK })
    expect(Object.keys(flat.palette)).toHaveLength(1)
    for (const dither of ['ordered', 'diffusion'] as const) {
      const text = pixelate(grey, { size: 16, palette: INK, dither }).rows.join(
        '',
      )
      const dark = [...text].filter((char) => char === 'a').length
      expect(dark).toBeGreaterThan(256 * 0.3)
      expect(dark).toBeLessThan(256 * 0.7)
    }
  })

  it('keeps pure black and pure white solid when dithering', () => {
    const black = paint(8, 8, () => [29, 27, 38, 255])
    for (const dither of ['ordered', 'diffusion'] as const) {
      expect(
        new Set(
          pixelate(black, { size: 8, palette: INK, dither }).rows.join(''),
        ),
      ).toEqual(new Set(['a']))
    }
  })

  it('caps the number of colours at what the format can hold', () => {
    const noisy = paint(64, 64, (x, y) => [
      (x * 37) % 256,
      (y * 59) % 256,
      (x * y) % 256,
      255,
    ])
    const sprite = pixelate(noisy, { size: 64, palette: 500 })
    expect(Object.keys(sprite.palette).length).toBeLessThanOrEqual(MAX_COLOURS)
    expect(validateSprite(sprite)).toEqual([])
  })

  it('accepts uppercase and repeated colours in a fixed palette', () => {
    const sprite = pixelate(gradient, {
      size: 8,
      palette: ['#000000', '#FFFFFF', '#ffffff'],
    })
    expect(validateSprite(sprite)).toEqual([])
    expect(Object.values(sprite.palette).sort()).toEqual(['#000000', '#ffffff'])
  })
})

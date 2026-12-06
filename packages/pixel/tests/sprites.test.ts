import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import {
  Draw,
  SPRITES,
  findSprite,
  packSheet,
  paletteFor,
  renderSprite,
  spriteHeight,
  spriteWidth,
  validateSprite,
  type Sprite,
} from '../src/index.js'
import { encodePng } from '../src/png.js'

const tiny: Sprite = {
  id: 'tiny',
  name: 'Tiny',
  tags: ['test'],
  palette: { a: '#ff0000', b: '#00ff00' },
  rows: ['a.', 'bb'],
}

const pixel = (
  bitmap: { width: number; data: Uint8ClampedArray },
  x: number,
  y: number,
) => [
  ...bitmap.data.subarray(
    (y * bitmap.width + x) * 4,
    (y * bitmap.width + x) * 4 + 4,
  ),
]

describe('sprite format', () => {
  it('accepts a valid sprite', () => {
    expect(validateSprite(tiny)).toEqual([])
  })

  it('reports ragged rows, unknown characters, bad colours and unused entries', () => {
    const problems = validateSprite({
      ...tiny,
      id: 'Not Valid',
      palette: { a: '#ff0000', b: 'green', z: '#000000' },
      rows: ['a.', 'bbq'],
    }).join('\n')
    expect(problems).toContain('not lowercase-with-hyphens')
    expect(problems).toContain('row 1 is 3 wide')
    expect(problems).toContain("uses 'q'")
    expect(problems).toContain('"green"')
    expect(problems).toContain("'z' is never used")
  })

  it('builds a palette from only the colours the rows use', () => {
    expect(paletteFor(['o.o', '.W.'])).toEqual({ o: '#2b2233', W: '#d9a066' })
    expect(() => paletteFor(['?'])).toThrow()
  })
})

describe('renderer', () => {
  it('colours filled pixels and leaves dots transparent', () => {
    const bitmap = renderSprite(tiny)
    expect([bitmap.width, bitmap.height]).toEqual([2, 2])
    expect(pixel(bitmap, 0, 0)).toEqual([255, 0, 0, 255])
    expect(pixel(bitmap, 1, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(bitmap, 1, 1)).toEqual([0, 255, 0, 255])
  })

  it('turns each pixel into a block when scaled', () => {
    const bitmap = renderSprite(tiny, 4)
    expect([bitmap.width, bitmap.height]).toEqual([8, 8])
    expect(pixel(bitmap, 3, 3)).toEqual([255, 0, 0, 255])
    expect(pixel(bitmap, 4, 3)).toEqual([0, 0, 0, 0])
    expect(pixel(bitmap, 7, 7)).toEqual([0, 255, 0, 255])
  })

  it('rejects scales that are not whole numbers', () => {
    expect(() => renderSprite(tiny, 1.5)).toThrow()
    expect(() => renderSprite(tiny, 0)).toThrow()
  })

  it('writes a PNG that decodes back to the same pixels', () => {
    const bitmap = renderSprite(tiny, 2)
    const file = encodePng(bitmap)
    expect([...file.subarray(0, 8)]).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ])
    expect(file.readUInt32BE(16)).toBe(4)
    expect(file.readUInt32BE(20)).toBe(4)
    const length = file.readUInt32BE(33)
    expect(file.subarray(37, 41).toString('ascii')).toBe('IDAT')
    const raw = inflateSync(file.subarray(41, 41 + length))
    const rows = Array.from({ length: 4 }, (_, y) => [
      ...raw.subarray(y * 17 + 1, y * 17 + 17),
    ])
    expect(rows.flat()).toEqual([...bitmap.data])
  })
})

describe('drawing helper', () => {
  it('outlines a shape without filling its inside or the corners', () => {
    expect(new Draw(5, 5).rect(1, 1, 3, 3, 'W').outline().rows()).toEqual([
      '.ooo.',
      'oWWWo',
      'oWWWo',
      'oWWWo',
      '.ooo.',
    ])
  })

  it('stamps a map, leaving dots untouched', () => {
    expect(
      new Draw(3, 2).rect(0, 0, 3, 2, 'a').stamp(1, 0, ['b.', '.b']).rows(),
    ).toEqual(['aba', 'aab'])
  })

  it('ignores drawing outside the board', () => {
    expect(new Draw(2, 2).rect(-1, -1, 9, 2, 'a').rows()).toEqual(['aa', '..'])
  })
})

describe('sprite sheet', () => {
  const sheet = packSheet(SPRITES)

  it('gives every sprite a frame of its own size inside the sheet', () => {
    for (const sprite of SPRITES) {
      const frame = sheet.frames[sprite.id]
      expect([frame.width, frame.height]).toEqual([
        spriteWidth(sprite),
        spriteHeight(sprite),
      ])
      expect(frame.x + frame.width).toBeLessThanOrEqual(sheet.bitmap.width)
      expect(frame.y + frame.height).toBeLessThanOrEqual(sheet.bitmap.height)
    }
    expect(sheet.bitmap.width).toBeLessThanOrEqual(128)
    expect(Object.keys(sheet.frames)).toHaveLength(68)
  })

  it('never overlaps two frames', () => {
    const frames = Object.values(sheet.frames)
    for (const a of frames) {
      for (const b of frames) {
        if (a === b) continue
        const apart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y
        expect(apart).toBe(true)
      }
    }
  })

  it('draws each sprite at its frame', () => {
    const tile = findSprite('wood-floor-tile')
    if (!tile) throw new Error('The wood floor tile is missing')
    const frame = sheet.frames['wood-floor-tile']
    expect(pixel(sheet.bitmap, frame.x, frame.y)).toEqual(
      pixel(renderSprite(tile), 0, 0),
    )
  })
})

describe('sprite set', () => {
  it('has 68 sprites with unique ids', () => {
    expect(SPRITES).toHaveLength(68)
    expect(new Set(SPRITES.map((sprite) => sprite.id)).size).toBe(68)
  })

  for (const sprite of SPRITES) {
    it(`${sprite.id} is valid, tagged and a sensible size`, () => {
      expect(validateSprite(sprite)).toEqual([])
      expect(sprite.tags.length).toBeGreaterThan(0)
      expect([16, 32]).toContain(spriteWidth(sprite))
      expect([16, 24, 32]).toContain(spriteHeight(sprite))
    })
  }

  it('makes floor and wall tiles fully opaque so they can repeat', () => {
    for (const sprite of SPRITES.filter((item) => item.tags.includes('tile'))) {
      expect(sprite.rows.join('')).not.toContain('.')
    }
  })
})

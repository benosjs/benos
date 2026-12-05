import { describe, expect, it } from 'vitest'
import {
  ITEM_KINDS,
  TILE_STYLES,
  createRandom,
  generateCreature,
  generateItem,
  generateTile,
  repeatSprite,
  validateSprite,
  type Sprite,
} from '../src/index.js'

const SEEDS = Array.from({ length: 150 }, (_, index) => index * 6151 + 1)
const picture = (sprite: Sprite) =>
  JSON.stringify([sprite.rows, sprite.palette])
const isSquare16 = (sprite: Sprite) =>
  sprite.rows.length === 16 && sprite.rows.every((row) => row.length === 16)

describe('random source', () => {
  it('repeats for the same seed and differs between seeds', () => {
    const a = createRandom(5)
    const b = createRandom(5)
    const c = createRandom(6)
    const first = [a(), a(), a()]
    expect([b(), b(), b()]).toEqual(first)
    expect([c(), c(), c()]).not.toEqual(first)
  })

  it('stays within 0 and 1 and is spread evenly', () => {
    const random = createRandom(123)
    const values = Array.from({ length: 5000 }, random)
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...values)).toBeLessThan(1)
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length
    expect(mean).toBeGreaterThan(0.47)
    expect(mean).toBeLessThan(0.53)
  })
})

describe('creatures', () => {
  it('are valid 16 by 16 sprites for many seeds, including the extremes', () => {
    for (const seed of [0, 999_999, ...SEEDS]) {
      const sprite = generateCreature(seed)
      expect(validateSprite(sprite)).toEqual([])
      expect(isSquare16(sprite)).toBe(true)
    }
  })

  it('are the same every time for the same number', () => {
    expect(picture(generateCreature(42))).toBe(picture(generateCreature(42)))
  })

  it('have a symmetric outline and body', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      for (const row of generateCreature(seed).rows) {
        // Eyes look inwards, so white and pupil swap sides; everything else mirrors exactly.
        const mirrored = [...row].reverse().join('')
        expect(mirrored).toBe(row)
      }
    }
  })

  it('always have two eyes and a body big enough to read', () => {
    for (const seed of SEEDS.slice(0, 40)) {
      const text = generateCreature(seed).rows.join('')
      expect([...text].filter((char) => char === 'w')).toHaveLength(2)
      expect([...text].filter((char) => char !== '.').length).toBeGreaterThan(
        60,
      )
    }
  })

  it('vary: most numbers give a different creature', () => {
    expect(
      new Set(SEEDS.map((seed) => picture(generateCreature(seed)))).size,
    ).toBeGreaterThan(145)
  })
})

describe('items', () => {
  for (const kind of ITEM_KINDS) {
    it(`${kind.id}: valid, repeatable and varied`, () => {
      const pictures = new Set<string>()
      for (const seed of [0, 999_999, ...SEEDS]) {
        const sprite = generateItem(seed, kind.id)
        expect(validateSprite(sprite)).toEqual([])
        expect(isSquare16(sprite)).toBe(true)
        expect(sprite.tags).toContain('item')
        pictures.add(picture(sprite))
      }
      expect(picture(generateItem(7, kind.id))).toBe(
        picture(generateItem(7, kind.id)),
      )
      expect(pictures.size).toBeGreaterThan(100)
    })
  }

  it('rejects an unknown kind', () => {
    expect(() => generateItem(1, 'banana' as never)).toThrow(
      'Unknown item kind',
    )
  })
})

describe('floor tiles', () => {
  for (const style of TILE_STYLES) {
    it(`${style.id}: valid, opaque, repeatable and varied`, () => {
      const pictures = new Set<string>()
      for (const seed of [0, 999_999, ...SEEDS]) {
        const sprite = generateTile(seed, style.id)
        expect(validateSprite(sprite)).toEqual([])
        expect(isSquare16(sprite)).toBe(true)
        expect(sprite.rows.join('')).not.toContain('.')
        pictures.add(picture(sprite))
      }
      expect(picture(generateTile(7, style.id))).toBe(
        picture(generateTile(7, style.id)),
      )
      expect(pictures.size).toBeGreaterThan(100)
    })
  }

  it('lays bricks in offset rows with mortar between them', () => {
    const rows = generateTile(3, 'bricks').rows
    for (const y of [3, 7, 11, 15]) expect(rows[y]).toBe('m'.repeat(16))
    expect(rows[0][7]).toBe('m')
    expect(rows[0][15]).toBe('m')
    expect(rows[4][3]).toBe('m')
    expect(rows[4][11]).toBe('m')
    expect(rows[4][7]).not.toBe('m')
  })

  it('carries each cobble across the tile edges without a break', () => {
    // A gap line is drawn wherever the next pixel, wrapping round, is a different stone.
    // So two stone pixels facing each other across an edge must be the same stone.
    for (const seed of SEEDS.slice(0, 30)) {
      const rows = generateTile(seed, 'cobbles').rows
      for (let i = 0; i < 16; i++) {
        if (rows[i][15] !== 'm' && rows[i][0] !== 'm')
          expect(rows[i][15]).toBe(rows[i][0])
        if (rows[15][i] !== 'm' && rows[0][i] !== 'm')
          expect(rows[15][i]).toBe(rows[0][i])
      }
    }
  })

  it('rejects an unknown style', () => {
    expect(() => generateTile(1, 'lava' as never)).toThrow('Unknown tile style')
  })
})

describe('repeatSprite', () => {
  it('repeats rows across and down', () => {
    const sprite: Sprite = {
      id: 't',
      name: 'T',
      tags: [],
      palette: { a: '#000000', b: '#ffffff' },
      rows: ['ab', 'ba'],
    }
    expect(repeatSprite(sprite, 2, 2).rows).toEqual([
      'abab',
      'baba',
      'abab',
      'baba',
    ])
    expect(validateSprite(repeatSprite(sprite, 3, 1))).toEqual([])
  })
})

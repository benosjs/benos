import { describe, expect, it } from 'vitest'
import {
  ACCESSORIES,
  BOTTOMS,
  DEFAULT_CHARACTER,
  HAIR_STYLES,
  RECOLOUR_PRESETS,
  SPRITES,
  TOPS,
  brightness,
  buildCharacter,
  darken,
  findSprite,
  fromHsl,
  mapPalette,
  mix,
  randomCharacter,
  recolour,
  renderSprite,
  shiftHue,
  stack,
  toHsl,
  validateSprite,
} from '../src/index.js'

/** A library sprite or preset that the test needs; fails clearly if it is ever removed. */
function sprite(id: string) {
  const found = findSprite(id)
  if (!found) throw new Error(`No sprite called ${id}`)
  return found
}

function preset(id: string) {
  const found = RECOLOUR_PRESETS.find((item) => item.id === id)
  if (!found) throw new Error(`No preset called ${id}`)
  return found
}

describe('colour maths', () => {
  it('converts to hue, saturation and lightness and back', () => {
    for (const colour of [
      '#d95763',
      '#5b6ee1',
      '#99e550',
      '#2b2233',
      '#ffffff',
      '#000000',
      '#7f8a99',
    ]) {
      expect(fromHsl(...toHsl(colour))).toBe(colour)
    }
    expect(toHsl('#ff0000')).toEqual([0, 1, 0.5])
    expect(toHsl('#00ff00')[0]).toBe(120)
  })

  it('darkens, mixes and measures brightness', () => {
    expect(darken('#808080', 0.5)).toBe('#404040')
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(brightness('#000000')).toBe(0)
    expect(brightness('#ffffff')).toBe(1)
  })
})

describe('recolour', () => {
  const desk = sprite('coding-desk')

  it('replaces only the named colours and leaves the original untouched', () => {
    const changed = recolour(desk, { W: '#FF00FF', '?': '#000000' })
    expect(changed.palette.W).toBe('#ff00ff')
    expect(changed.palette.o).toBe(desk.palette.o)
    expect('?' in changed.palette).toBe(false)
    expect(desk.palette.W).toBe('#d9a066')
    expect(changed.rows).toBe(desk.rows)
  })

  it('shifts hues but keeps greys and brightness order', () => {
    const shifted = shiftHue(
      { ...desk, palette: { a: '#ff0000', b: '#808080' } },
      120,
    )
    expect(shifted.palette).toEqual({ a: '#00ff00', b: '#808080' })
    expect(shiftHue(desk, 0)).toBe(desk)
    expect(shiftHue(desk, 360)).toBe(desk)
  })

  it('keeps every preset result a valid sprite for every library sprite', () => {
    for (const preset of RECOLOUR_PRESETS) {
      for (const sprite of SPRITES) {
        expect(validateSprite(mapPalette(sprite, preset.apply))).toEqual([])
      }
    }
  })

  it('maps the handheld preset onto four greens by brightness', () => {
    const handheld = preset('handheld')
    expect(handheld.apply('#000000')).toBe('#0f380f')
    expect(handheld.apply('#ffffff')).toBe('#9bbc0f')
    expect(
      new Set(Object.values(mapPalette(desk, handheld.apply).palette)).size,
    ).toBeLessThanOrEqual(4)
  })

  it('makes greyscale colours with equal red, green and blue', () => {
    const grey = preset('greyscale')
    for (const colour of Object.values(mapPalette(desk, grey.apply).palette)) {
      expect(colour.slice(1, 3)).toBe(colour.slice(3, 5))
      expect(colour.slice(3, 5)).toBe(colour.slice(5, 7))
    }
  })
})

describe('character builder', () => {
  it('stacks layers with later ones on top and dots showing through', () => {
    expect(
      stack([
        ['aa', 'aa'],
        ['.b', '..'],
        ['..', 'c.'],
      ]),
    ).toEqual(['ab', 'ca'])
  })

  it('builds a valid 16 by 24 sprite for every combination of parts', () => {
    let count = 0
    for (const hair of HAIR_STYLES) {
      for (const top of TOPS) {
        for (const bottom of BOTTOMS) {
          for (const accessory of ACCESSORIES) {
            const sprite = buildCharacter({
              ...DEFAULT_CHARACTER,
              hairStyle: hair.id,
              top: top.id,
              bottom: bottom.id,
              accessory: accessory.id,
            })
            expect(validateSprite(sprite)).toEqual([])
            expect([sprite.rows[0].length, sprite.rows.length]).toEqual([
              16, 24,
            ])
            count++
          }
        }
      }
    }
    expect(count).toBe(160)
  })

  it('applies the chosen colours', () => {
    const sprite = buildCharacter({
      ...DEFAULT_CHARACTER,
      topColour: '#ff0000',
      hairColour: '#00ff00',
    })
    expect(sprite.palette.t).toBe('#ff0000')
    expect(sprite.palette.T).toBe(darken('#ff0000', 0.72))
    expect(sprite.palette.h).toBe('#00ff00')
  })

  it('leaves hair out of the palette when bald', () => {
    expect(
      'h' in
        buildCharacter({ ...DEFAULT_CHARACTER, hairStyle: 'bald' }).palette,
    ).toBe(false)
  })

  it('changes the picture when a part changes', () => {
    const plain = renderSprite(buildCharacter(DEFAULT_CHARACTER)).data
    const capped = renderSprite(
      buildCharacter({ ...DEFAULT_CHARACTER, accessory: 'cap' }),
    ).data
    expect([...capped]).not.toEqual([...plain])
  })

  it('rejects unknown parts', () => {
    expect(() => buildCharacter({ ...DEFAULT_CHARACTER, top: 'cape' })).toThrow(
      'Unknown part',
    )
  })

  it('gives the same random character for the same random source', () => {
    const source = () => {
      let seed = 42
      return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    }
    expect(randomCharacter(source())).toEqual(randomCharacter(source()))
    expect(validateSprite(buildCharacter(randomCharacter(source())))).toEqual(
      [],
    )
    // The extremes of the random range must still pick real options.
    expect(validateSprite(buildCharacter(randomCharacter(() => 0)))).toEqual([])
    expect(
      validateSprite(buildCharacter(randomCharacter(() => 0.999999))),
    ).toEqual([])
  })
})

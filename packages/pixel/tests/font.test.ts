import { describe, expect, it } from 'vitest'
import { FONT_HEIGHT, textSprite, validateSprite } from '../src/index.js'

describe('pixel font', () => {
  it('draws text seven pixels tall with a gap between letters', () => {
    const sprite = textSprite('Hi', '#000000')
    expect(sprite.rows).toHaveLength(FONT_HEIGHT)
    expect(sprite.rows[0]).toBe('x...x.xxxxx')
    expect(validateSprite({ ...sprite, id: 'text' })).toEqual([])
  })

  it('turns characters it does not have into spaces', () => {
    expect(textSprite('a!b', '#000000').rows[0]).toHaveLength(17)
    expect(
      textSprite('a!b', '#000000').rows.map((row) => row.slice(6, 11)),
    ).toEqual(Array(7).fill('.....'))
  })
})

import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CHARACTER,
  SPRITE_ANIMATIONS,
  animateCharacter,
  animationFrame,
  animationStrip,
  buildCharacter,
  findAnimation,
  idleFrames,
  renderSprite,
  validateSprite,
  walkFrames,
} from '../src/index.js'

describe('character animation', () => {
  const character = buildCharacter(DEFAULT_CHARACTER)

  it('makes a four-frame walk and a two-frame idle, all the size of the character', () => {
    const walk = walkFrames(character.rows)
    const idle = idleFrames(character.rows)
    expect(walk).toHaveLength(4)
    expect(idle).toHaveLength(2)
    for (const frame of [...walk, ...idle]) {
      expect(frame).toHaveLength(24)
      for (const row of frame) expect(row).toHaveLength(16)
    }
  })

  it('lifts the left then the right foot off the bottom row', () => {
    const [left, , right] = walkFrames(character.rows)
    expect(character.rows[23]).toBe('...oooo..oooo...')
    expect(left[23]).toBe('.........oooo...')
    expect(right[23]).toBe('...oooo.........')
    expect(left.slice(0, 18)).toEqual(character.rows.slice(0, 18))
  })

  it('dips the head by one pixel on the idle frame without moving the feet', () => {
    const [standing, dipped] = idleFrames(character.rows)
    expect(standing).toBe(character.rows)
    expect(dipped[1]).toBe('................')
    expect(dipped[2]).toBe(character.rows[1])
    expect(dipped.slice(17)).toEqual(character.rows.slice(17))
  })

  it('gives every Pro animation valid frames, a strip and a findable id', () => {
    expect(SPRITE_ANIMATIONS.map((animation) => animation.id)).toEqual([
      'designer-walk',
      'designer-idle',
      'manager-walk',
      'manager-idle',
      'software-engineer-walk',
      'software-engineer-idle',
      'tech-lead-walk',
      'tech-lead-idle',
      'qa-engineer-walk',
      'qa-engineer-idle',
      'devops-engineer-walk',
      'devops-engineer-idle',
      'product-manager-walk',
      'product-manager-idle',
      'intern-walk',
      'intern-idle',
    ])
    for (const animation of SPRITE_ANIMATIONS) {
      const strip = animationStrip(animation)
      expect(validateSprite(strip)).toEqual([])
      expect(strip.rows[0]).toHaveLength(16 * animation.frames.length)
      expect(findAnimation(animation.id)).toBe(animation)
      expect(animation.tags).toContain('animation')
      // Every frame only uses colours from the shared palette.
      for (let index = 0; index < animation.frames.length; index++) {
        expect(() =>
          renderSprite(animationFrame(animation, index)),
        ).not.toThrow()
      }
    }
  })

  it('wraps frame numbers round, and works for any built character', () => {
    const [walk] = animateCharacter(
      buildCharacter({
        ...DEFAULT_CHARACTER,
        bottom: 'shorts',
        hairStyle: 'curly',
      }),
    )
    expect(animationFrame(walk, 5).rows).toBe(walk.frames[1])
    expect(validateSprite(animationStrip(walk))).toEqual([])
  })
})

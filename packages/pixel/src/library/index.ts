import { animateCharacter, buildCharacter } from '../character.js'
import type { SpriteAnimation } from '../character.js'
import type { Sprite } from '../format.js'
import { DECOR } from './decor.js'
import { FURNITURE } from './furniture.js'
import { PEOPLE } from './people.js'
import { MORE_SPRITES } from './more.js'
import { STRUCTURE } from './structure.js'
import { TECH } from './tech.js'

const designer: Sprite = {
  ...buildCharacter({
    skin: '#d9a066',
    hairStyle: 'long',
    hairColour: '#d77bba',
    top: 't-shirt',
    topColour: '#3b3f52',
    bottom: 'trousers',
    bottomColour: '#7f8a99',
    shoeColour: '#dfe6f0',
    accessory: 'glasses',
    accent: '#5fcde4',
  }),
  id: 'designer',
  name: 'Designer',
  tags: ['character'],
}

const manager: Sprite = {
  ...buildCharacter({
    skin: '#b97a45',
    hairStyle: 'short',
    hairColour: '#9badb7',
    top: 'shirt-and-tie',
    topColour: '#f4f4f4',
    bottom: 'trousers',
    bottomColour: '#3b3f52',
    shoeColour: '#262b3d',
    accessory: 'none',
    accent: '#d95763',
  }),
  id: 'manager',
  name: 'Manager',
  tags: ['character'],
}

/** The tech office sprite set: furniture, tech, decor, tiles and characters in one shared palette. */
export const SPRITES: Sprite[] = [
  ...FURNITURE,
  ...TECH,
  ...DECOR,
  ...STRUCTURE,
  ...PEOPLE,
  ...MORE_SPRITES,
  designer,
  manager,
]

/** Walk and idle animations for the designer and the manager. */
export const SPRITE_ANIMATIONS: SpriteAnimation[] = [
  ...animateCharacter(designer),
  ...animateCharacter(manager),
]

export function findSprite(id: string): Sprite | undefined {
  return SPRITES.find((sprite) => sprite.id === id)
}

export function findAnimation(id: string): SpriteAnimation | undefined {
  return SPRITE_ANIMATIONS.find((animation) => animation.id === id)
}

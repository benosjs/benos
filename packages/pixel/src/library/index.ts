import { animateCharacter, buildCharacter } from '../character.js'
import type { CharacterChoices, SpriteAnimation } from '../character.js'
import type { Sprite } from '../format.js'
import { DECOR } from './decor.js'
import { FURNITURE } from './furniture.js'
import { PEOPLE } from './people.js'
import { MORE_SPRITES } from './more.js'
import { STRUCTURE } from './structure.js'
import { TECH } from './tech.js'

/** A named character from the character builder, tagged so it lists with the other people. */
function person(id: string, name: string, choices: CharacterChoices): Sprite {
  return { ...buildCharacter(choices), id, name, tags: ['character'] }
}

const designer = person('designer', 'Designer', {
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
})

const manager = person('manager', 'Manager', {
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
})

/** The rest of a software team: each one reads as a different job at a glance. */
const STAFF: Sprite[] = [
  person('software-engineer', 'Software engineer', {
    skin: '#f6d3b3',
    hairStyle: 'short',
    hairColour: '#8f563b',
    top: 'hoodie',
    topColour: '#37946e',
    bottom: 'trousers',
    bottomColour: '#306082',
    shoeColour: '#dfe6f0',
    accessory: 'headphones',
    accent: '#5fcde4',
  }),
  person('tech-lead', 'Tech lead', {
    skin: '#8f563b',
    hairStyle: 'fringe',
    hairColour: '#45283c',
    top: 'shirt-and-tie',
    topColour: '#5b6ee1',
    bottom: 'trousers',
    bottomColour: '#3b3f52',
    shoeColour: '#8f563b',
    accessory: 'glasses',
    accent: '#f4f4f4',
  }),
  person('qa-engineer', 'QA engineer', {
    skin: '#eec39a',
    hairStyle: 'curly',
    hairColour: '#c2522d',
    top: 't-shirt',
    topColour: '#d95763',
    bottom: 'trousers',
    bottomColour: '#b9a36a',
    shoeColour: '#262b3d',
    accessory: 'glasses',
    accent: '#fbf236',
  }),
  person('devops-engineer', 'DevOps engineer', {
    skin: '#d9a066',
    hairStyle: 'bald',
    hairColour: '#262b3d',
    top: 'hoodie',
    topColour: '#3b3f52',
    bottom: 'trousers',
    bottomColour: '#663931',
    shoeColour: '#262b3d',
    accessory: 'glasses',
    accent: '#e8b930',
  }),
  person('product-manager', 'Product manager', {
    skin: '#f6d3b3',
    hairStyle: 'long',
    hairColour: '#e8b930',
    top: 'blazer',
    topColour: '#76428a',
    bottom: 'trousers',
    bottomColour: '#3b3f52',
    shoeColour: '#262b3d',
    accessory: 'none',
    accent: '#f4f4f4',
  }),
  person('intern', 'Intern', {
    skin: '#b97a45',
    hairStyle: 'fringe',
    hairColour: '#45283c',
    top: 't-shirt',
    topColour: '#e8b930',
    bottom: 'shorts',
    bottomColour: '#306082',
    shoeColour: '#d95763',
    accessory: 'none',
    accent: '#d95763',
  }),
]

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
  ...STAFF,
]

/** Walk and idle animations for every built character: the designer, the manager and the staff. */
export const SPRITE_ANIMATIONS: SpriteAnimation[] = [
  designer,
  manager,
  ...STAFF,
].flatMap((character) => animateCharacter(character))

export function findSprite(id: string): Sprite | undefined {
  return SPRITES.find((sprite) => sprite.id === id)
}

export function findAnimation(id: string): SpriteAnimation | undefined {
  return SPRITE_ANIMATIONS.find((animation) => animation.id === id)
}

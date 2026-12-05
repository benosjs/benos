import { darken } from './color.js'
import type { Sprite } from './format.js'
import { paletteFor } from './palette.js'
import { must } from './must.js'

/**
 * Characters are built by stacking layers on a 16 by 24 grid: body, bottoms, shoes,
 * top, hair, then accessory. Every layer uses the same characters for the same job
 * (h is always hair, t the top), so one palette colours the whole stack.
 */

const WIDTH = 16
const HEIGHT = 24
const BLANK = '.'.repeat(WIDTH)

/** A full-height layer from a few rows starting at `top`. */
function layer(top: number, rows: string[]): string[] {
  rows.forEach((row, index) => {
    if (row.length !== WIDTH)
      throw new Error(`Layer row ${top + index} "${row}" is ${row.length} wide`)
  })
  return [
    ...Array<string>(top).fill(BLANK),
    ...rows,
    ...Array<string>(HEIGHT - top - rows.length).fill(BLANK),
  ]
}

const BODY = layer(1, [
  '.....oooooo.....',
  '....osssssso....',
  '...osssssssso...',
  '...osssssssso...',
  '...osssssssso...',
  '...osesssseso...',
  '...osssssssso...',
  '....ossSSsso....',
  '.....oooooo.....',
])

const SHOES = layer(22, ['...obbboobbbo...', '...oooo..oooo...'])

export interface Part {
  id: string
  name: string
  rows: string[]
}

export const HAIR_STYLES: Part[] = [
  {
    id: 'short',
    name: 'Short',
    rows: layer(1, [
      '.....oooooo.....',
      '....ohhhhhho....',
      '...ohhhhhhhho...',
      '...ohhhhhhhho...',
      '...oh......ho...',
    ]),
  },
  {
    id: 'fringe',
    name: 'Fringe',
    rows: layer(1, [
      '.....oooooo.....',
      '....ohhhhhho....',
      '...ohhhhhhhho...',
      '...ohhhhhhhho...',
      '...ohhhhhhhho...',
    ]),
  },
  {
    id: 'long',
    name: 'Long',
    rows: layer(1, [
      '.....oooooo.....',
      '....ohhhhhho....',
      '...ohhhhhhhho...',
      '...ohhhhhhhho...',
      '..ohh......hho..',
      '..oh........ho..',
      '..oh........ho..',
      '..oh........ho..',
      '..ohh......hho..',
      '...oo......oo...',
    ]),
  },
  {
    id: 'curly',
    name: 'Curly',
    rows: layer(0, [
      '.....oooooo.....',
      '...oohhhhhhoo...',
      '..ohhhhhhhhhho..',
      '..ohhhhhhhhhho..',
      '..ohhhhhhhhhho..',
      '..ohh......hho..',
      '..oo........oo..',
    ]),
  },
  { id: 'bald', name: 'Bald', rows: layer(0, []) },
]

export const TOPS: Part[] = [
  {
    id: 'hoodie',
    name: 'Hoodie',
    rows: layer(10, [
      '...otttttttto...',
      '..otttttttttto..',
      '..otTttttttTto..',
      '..otTttwwttTto..',
      '..osTttttttTso..',
      '..ooTttttttToo..',
    ]),
  },
  {
    id: 't-shirt',
    name: 'T-shirt',
    rows: layer(10, [
      '...otttttttto...',
      '..otttttttttto..',
      '..otTttwwttTto..',
      '..osTttttttTso..',
      '..osTttttttTso..',
      '..ooTttttttToo..',
    ]),
  },
  {
    id: 'shirt-and-tie',
    name: 'Shirt and tie',
    rows: layer(10, [
      '...otttwwttto...',
      '..ottttwwtttto..',
      '..otTttwwttTto..',
      '..otTttwwttTto..',
      '..osTttttttTso..',
      '..ooTttttttToo..',
    ]),
  },
  {
    id: 'blazer',
    name: 'Blazer',
    rows: layer(10, [
      '...oTtwwwwtTo...',
      '..ottTtwwtTtto..',
      '..otTtTwwTtTto..',
      '..otTttTTttTto..',
      '..osTttttttTso..',
      '..ooTttttttToo..',
    ]),
  },
]

export const BOTTOMS: Part[] = [
  {
    id: 'trousers',
    name: 'Trousers',
    rows: layer(16, [
      '....ojjjjjjo....',
      '....ojjjjjjo....',
      '....ojjJJjjo....',
      '....ojjoojjo....',
      '....ojjoojjo....',
      '....oJJooJJo....',
    ]),
  },
  {
    id: 'shorts',
    name: 'Shorts',
    rows: layer(16, [
      '....ojjjjjjo....',
      '....ojjjjjjo....',
      '....oJJooJJo....',
      '....ossoosso....',
      '....ossoosso....',
      '....oSSooSSo....',
    ]),
  },
]

export const ACCESSORIES: Part[] = [
  { id: 'none', name: 'None', rows: layer(0, []) },
  { id: 'glasses', name: 'Glasses', rows: layer(6, ['....a.a..a.a....']) },
  {
    id: 'headphones',
    name: 'Headphones',
    rows: layer(1, [
      '.....aaaaaa.....',
      '....a......a....',
      '...a........a...',
      '...a........a...',
      '..oao......oao..',
      '..oAo......oAo..',
      '..oao......oao..',
    ]),
  },
  {
    id: 'cap',
    name: 'Cap',
    rows: layer(1, [
      '.....oooooo.....',
      '....occcccco....',
      '...occcccccco...',
      '..oocccccccco...',
      '.oCCCCCCCCCCo...',
      '..oooooooooo....',
    ]),
  },
]

export interface Swatch {
  name: string
  colour: string
}

export const SKIN_TONES: Swatch[] = [
  { name: 'Light', colour: '#f6d3b3' },
  { name: 'Fair', colour: '#eec39a' },
  { name: 'Tan', colour: '#d9a066' },
  { name: 'Brown', colour: '#b97a45' },
  { name: 'Deep', colour: '#8f563b' },
]

export const HAIR_COLOURS: Swatch[] = [
  { name: 'Dark brown', colour: '#45283c' },
  { name: 'Brown', colour: '#8f563b' },
  { name: 'Blonde', colour: '#e8b930' },
  { name: 'Ginger', colour: '#c2522d' },
  { name: 'Grey', colour: '#9badb7' },
  { name: 'Blue', colour: '#5b6ee1' },
  { name: 'Pink', colour: '#d77bba' },
]

export const TOP_COLOURS: Swatch[] = [
  { name: 'Blue', colour: '#5b6ee1' },
  { name: 'Red', colour: '#d95763' },
  { name: 'Green', colour: '#37946e' },
  { name: 'Gold', colour: '#e8b930' },
  { name: 'Purple', colour: '#76428a' },
  { name: 'Grey', colour: '#7f8a99' },
  { name: 'White', colour: '#f4f4f4' },
  { name: 'Charcoal', colour: '#3b3f52' },
]

export const BOTTOM_COLOURS: Swatch[] = [
  { name: 'Denim', colour: '#306082' },
  { name: 'Charcoal', colour: '#3b3f52' },
  { name: 'Khaki', colour: '#b9a36a' },
  { name: 'Brown', colour: '#663931' },
  { name: 'Grey', colour: '#7f8a99' },
]

export const SHOE_COLOURS: Swatch[] = [
  { name: 'Brown', colour: '#8f563b' },
  { name: 'Black', colour: '#262b3d' },
  { name: 'White', colour: '#dfe6f0' },
  { name: 'Red', colour: '#d95763' },
]

export const ACCENT_COLOURS: Swatch[] = [
  { name: 'White', colour: '#f4f4f4' },
  { name: 'Red', colour: '#d95763' },
  { name: 'Yellow', colour: '#fbf236' },
  { name: 'Cyan', colour: '#5fcde4' },
  { name: 'Lime', colour: '#99e550' },
]

export interface CharacterChoices {
  skin: string
  hairStyle: string
  hairColour: string
  top: string
  topColour: string
  bottom: string
  bottomColour: string
  shoeColour: string
  accessory: string
  /** Used for small details: drawstrings, ties, logos, caps and headphone cups. */
  accent: string
}

export const DEFAULT_CHARACTER: CharacterChoices = {
  skin: must(SKIN_TONES[1]).colour,
  hairStyle: 'short',
  hairColour: must(HAIR_COLOURS[0]).colour,
  top: 'hoodie',
  topColour: must(TOP_COLOURS[0]).colour,
  bottom: 'trousers',
  bottomColour: must(BOTTOM_COLOURS[0]).colour,
  shoeColour: must(SHOE_COLOURS[0]).colour,
  accessory: 'none',
  accent: must(ACCENT_COLOURS[0]).colour,
}

function part(parts: Part[], id: string): Part {
  const found = parts.find((item) => item.id === id)
  if (!found) throw new Error(`Unknown part "${id}"`)
  return found
}

/** Lays maps on top of each other. Later layers cover earlier ones; dots let them show through. */
export function stack(layers: string[][]): string[] {
  return must(layers[0]).map((baseRow, y) =>
    [...baseRow]
      .map((_, x) =>
        layers.reduce((seen, rows) => {
          const char = must(rows[y])[x] ?? '.'
          return char === '.' ? seen : char
        }, '.'),
      )
      .join(''),
  )
}

/** Builds a character sprite from a set of choices. */
export function buildCharacter(choices: CharacterChoices): Sprite {
  const rows = stack([
    BODY,
    part(BOTTOMS, choices.bottom).rows,
    SHOES,
    part(TOPS, choices.top).rows,
    part(HAIR_STYLES, choices.hairStyle).rows,
    part(ACCESSORIES, choices.accessory).rows,
  ])
  const colours: Record<string, string> = {
    o: '#2b2233',
    e: '#222034',
    s: choices.skin,
    S: darken(choices.skin, 0.82),
    h: choices.hairColour,
    t: choices.topColour,
    T: darken(choices.topColour, 0.72),
    w: choices.accent,
    j: choices.bottomColour,
    J: darken(choices.bottomColour, 0.72),
    b: choices.shoeColour,
    a: '#3b3f52',
    A: choices.accent,
    c: choices.accent,
    C: darken(choices.accent, 0.75),
  }
  return {
    id: 'character',
    name: 'Character',
    tags: ['character', 'generated'],
    rows,
    palette: paletteFor(rows, colours),
  }
}

/** A random set of choices. Pass a random source to make it repeatable. */
export function randomCharacter(
  random: () => number = Math.random,
): CharacterChoices {
  const pick = <T>(items: T[]): T =>
    must(items[Math.floor(random() * items.length)])
  return {
    skin: pick(SKIN_TONES).colour,
    hairStyle: pick(HAIR_STYLES).id,
    hairColour: pick(HAIR_COLOURS).colour,
    top: pick(TOPS).id,
    topColour: pick(TOP_COLOURS).colour,
    bottom: pick(BOTTOMS).id,
    bottomColour: pick(BOTTOM_COLOURS).colour,
    shoeColour: pick(SHOE_COLOURS).colour,
    accessory: pick(ACCESSORIES).id,
    accent: pick(ACCENT_COLOURS).colour,
  }
}

// --- Animation ---------------------------------------------------------------------------

/** Frames that share one palette, played in order and looped. */
export interface SpriteAnimation {
  id: string
  name: string
  tags: string[]
  palette: Record<string, string>
  frames: string[][]
  /** How long each frame shows, in milliseconds. */
  frameMs: number
}

/** Moves the head and body down one pixel, as on the low point of a step or a breath out. */
function bob(rows: string[]): string[] {
  const legsStart = 16
  const upper = [BLANK, ...rows.slice(0, legsStart)]
  // The lowered body covers the top row of the legs.
  const legsTop = must(rows[legsStart])
  const merged = must(upper[legsStart])
    .split('')
    .map((char, x) => (char === '.' ? (legsTop[x] ?? '.') : char))
    .join('')
  return [...upper.slice(0, legsStart), merged, ...rows.slice(legsStart + 1)]
}

/** Lifts one leg a pixel off the ground. Legs occupy rows 19 to 23; the left one is columns 3 to 7. */
function liftLeg(rows: string[], side: 'left' | 'right'): string[] {
  const [from, to] = side === 'left' ? [3, 8] : [8, 13]
  return rows.map((row, y) => {
    if (y < 18) return row
    const below = (rows[y + 1] ?? BLANK).slice(from, to)
    // Row 18 is the hips: keep it, and only let the leg's own pixels move up into the gap.
    if (y === 18) return row
    return row.slice(0, from) + below + row.slice(to)
  })
}

/** A four-frame walk on the spot: left step, stand, right step, stand. */
export function walkFrames(rows: string[]): string[][] {
  return [liftLeg(rows, 'left'), bob(rows), liftLeg(rows, 'right'), bob(rows)]
}

/** A two-frame idle: standing, then a slight dip as if breathing. */
export function idleFrames(rows: string[]): string[][] {
  return [rows, bob(rows)]
}

/** Walk and idle animations for a character sprite. */
export function animateCharacter(character: Sprite): SpriteAnimation[] {
  const base = {
    palette: character.palette,
    tags: [...character.tags.filter((tag) => tag !== 'generated'), 'animation'],
  }
  return [
    {
      ...base,
      id: `${character.id}-walk`,
      name: `${character.name}, walking`,
      frames: walkFrames(character.rows),
      frameMs: 160,
    },
    {
      ...base,
      id: `${character.id}-idle`,
      name: `${character.name}, idle`,
      frames: idleFrames(character.rows),
      frameMs: 520,
    },
  ]
}

/** All frames of an animation side by side as one sprite, ready to save as a strip. */
export function animationStrip(animation: SpriteAnimation): Sprite {
  const rows = must(animation.frames[0]).map((_, y) =>
    animation.frames.map((frame) => must(frame[y])).join(''),
  )
  return {
    id: animation.id,
    name: animation.name,
    tags: animation.tags,
    palette: animation.palette,
    rows,
  }
}

/** One frame of an animation as a sprite. */
export function animationFrame(
  animation: SpriteAnimation,
  index: number,
): Sprite {
  return {
    id: animation.id,
    name: animation.name,
    tags: animation.tags,
    palette: animation.palette,
    rows: must(animation.frames[index % animation.frames.length]),
  }
}

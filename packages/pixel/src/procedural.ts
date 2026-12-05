import { fromHsl } from './color.js'
import { Draw } from './draw.js'
import type { Sprite } from './format.js'
import { paletteFor } from './palette.js'
import { must } from './must.js'

/**
 * Rule-based generators. Each takes a seed and always returns the same sprite for
 * the same seed, so a result can be found again from its number.
 */

/** A repeatable source of random numbers from 0 up to, but not including, 1. */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Combines a seed with a second number so different generators never share a sequence. */
const mixSeed = (seed: number, salt: number) =>
  (Math.imul(seed >>> 0, 2654435761) ^ Math.imul(salt + 1, 40503)) >>> 0

const SIZE = 16
const OUTLINE = '#2b2233'
const pickFrom = <T>(random: () => number, items: T[]): T =>
  must(items[Math.floor(random() * items.length)])
const between = (random: () => number, low: number, high: number) =>
  low + random() * (high - low)
const whole = (random: () => number, low: number, high: number) =>
  low + Math.floor(random() * (high - low + 1))

function finish(
  id: string,
  name: string,
  tags: string[],
  rows: string[],
  colours: Record<string, string>,
): Sprite {
  return {
    id,
    name,
    tags: [...tags, 'generated'],
    rows,
    palette: paletteFor(rows, colours),
  }
}

// --- Creatures -------------------------------------------------------------------------

type Cells = boolean[][]

const emptyCells = (): Cells =>
  Array.from({ length: SIZE }, () => Array<boolean>(SIZE).fill(false))

/** Whether a cell is filled. Anything outside the grid counts as empty. */
const filled = (cells: Cells, x: number, y: number): boolean =>
  cells[y]?.[x] ?? false

function fill(cells: Cells, x: number, y: number, value: boolean): void {
  const row = cells[y]
  if (row && x >= 0 && x < SIZE) row[x] = value
}

/** One attempt at a creature. Returns null when the shape came out too small to read. */
function tryCreature(random: () => number): string[] | null {
  // Work on the left half (columns 1 to 7) and mirror it, so the creature is symmetric.
  const alive = emptyCells()
  for (let y = 1; y <= 14; y++) {
    for (let x = 1; x <= 7; x++) {
      const towardsCentre = (x - 1) / 6
      const towardsMiddle = 1 - ((y - 7.5) / 7) ** 2
      fill(
        alive,
        x,
        y,
        random() <
          0.12 + 0.6 * towardsCentre * towardsMiddle + 0.15 * towardsMiddle,
      )
    }
  }
  // One smoothing pass turns noise into blobs with limbs.
  const at = (x: number, y: number) =>
    y < 1 || y > 14 || x < 1 ? false : filled(alive, Math.min(x, 15 - x), y)
  const smooth = alive.map((row, y) =>
    row.map((cell, x) => {
      if (y < 1 || y > 14 || x < 1 || x > 7) return false
      let neighbours = 0
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++)
          if ((dx || dy) && at(x + dx, y + dy)) neighbours++
      return neighbours >= 5 || (cell && neighbours >= 2)
    }),
  )
  // A solid patch for the face guarantees room for eyes.
  const eyeRow = whole(random, 5, 7)
  for (let y = eyeRow - 1; y <= eyeRow + 1; y++)
    for (let x = 4; x <= 7; x++) fill(smooth, x, y, true)
  for (let y = 0; y < SIZE; y++)
    for (let x = 8; x < SIZE; x++) fill(smooth, x, y, filled(smooth, 15 - x, y))

  // Keep only what is attached to the face, dropping any floating specks.
  const body = emptyCells()
  const queue: Array<[number, number]> = [[7, eyeRow]]
  let cells = 0
  while (queue.length) {
    const next = queue.pop()
    if (!next) break
    const [x, y] = next
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue
    if (filled(body, x, y) || !filled(smooth, x, y)) continue
    fill(body, x, y, true)
    cells++
    queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1])
  }
  if (cells < 44) return null

  const board = new Draw(SIZE, SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (!filled(body, x, y)) continue
      const openBelow = !filled(body, x, y + 1)
      const openAbove = !filled(body, x, y - 1)
      board.px(x, y, openBelow ? 's' : openAbove && y < 8 ? 'h' : 'b')
    }
  }
  board
    .dots('w', [
      [5, eyeRow],
      [10, eyeRow],
    ])
    .dots('p', [
      [6, eyeRow],
      [9, eyeRow],
    ])
  if (random() < 0.5 && body[eyeRow + 2]?.[7])
    board.dots('p', [
      [7, eyeRow + 2],
      [8, eyeRow + 2],
    ])
  return board.outline().rows()
}

/** A symmetric little monster. */
export function generateCreature(seed: number): Sprite {
  for (let attempt = 0; attempt < 50; attempt++) {
    const random = createRandom(mixSeed(seed, 100 + attempt))
    const rows = tryCreature(random)
    if (!rows) continue
    const hue = random() * 360
    const saturation = between(random, 0.45, 0.75)
    return finish('creature', 'Creature', ['creature'], rows, {
      o: OUTLINE,
      b: fromHsl(hue, saturation, 0.55),
      s: fromHsl(hue - 20, saturation, 0.38),
      h: fromHsl(hue + 20, saturation, 0.72),
      w: '#ffffff',
      p: '#222034',
    })
  }
  // Fifty failures in a row is practically impossible; this keeps the function total anyway.
  return finish(
    'creature',
    'Creature',
    ['creature'],
    new Draw(SIZE, SIZE).disc(8, 8, 5, 'b').outline().rows(),
    {
      o: OUTLINE,
      b: '#5b6ee1',
    },
  )
}

// --- Items -----------------------------------------------------------------------------

/** True where a pixel of the drawing touches empty space, counting only up, down, left and right. */
const onEdge = (board: Draw, x: number, y: number) =>
  [
    board.get(x - 1, y),
    board.get(x + 1, y),
    board.get(x, y - 1),
    board.get(x, y + 1),
  ].includes('.')

function potion(random: () => number) {
  const board = new Draw(SIZE, SIZE)
  const shape = pickFrom(random, ['round', 'square', 'flask'])
  if (shape === 'round') board.disc(8, 10, 4.6, 'g')
  if (shape === 'square') board.rect(4, 6, 8, 9, 'g')
  if (shape === 'flask')
    for (let y = 6; y <= 14; y++)
      board.hline(
        7 - Math.floor((y - 6) / 2),
        y,
        2 + Math.floor((y - 6) / 2) * 2,
        'g',
      )
  // Fill with liquid up to a level, leaving a rim of glass.
  const level = whole(random, 8, 10)
  const liquid: Array<[number, number]> = []
  for (let y = level; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      if (board.get(x, y) === 'g' && !onEdge(board, x, y)) liquid.push([x, y])
  board.dots('l', liquid)
  board.dots(
    'd',
    liquid.filter(([x, y]) => board.get(x, y + 1) !== 'l'),
  )
  board.dots(
    't',
    liquid.filter(([, y]) => y === level),
  )
  board
    .rect(7, 3, 2, 4, 'g')
    .rect(6, 3, 4, 1, 'g')
    .rect(7, 1, 2, 2, 'c')
    .px(6, 9, '1')
  const hue = random() * 360
  return {
    rows: board.outline().rows(),
    colours: {
      o: OUTLINE,
      g: '#dfe6f0',
      c: '#b97a45',
      '1': '#ffffff',
      l: fromHsl(hue, 0.7, 0.55),
      d: fromHsl(hue, 0.7, 0.4),
      t: fromHsl(hue, 0.8, 0.75),
    },
  }
}

function gem(random: () => number) {
  const board = new Draw(SIZE, SIZE)
  const shape = pickFrom(random, ['diamond', 'cut', 'round'])
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = Math.abs(x + 0.5 - 8)
      const dy = Math.abs(y + 0.5 - 8)
      const inside =
        shape === 'diamond'
          ? dx + dy <= 6.5
          : shape === 'cut'
            ? dx <= 5 && dy <= 6 && dx + dy <= 8.5
            : dx * dx + dy * dy <= 5.6 * 5.6
      if (!inside) continue
      // Light falls from the top left: three bands of shade along the diagonal.
      const band = x + y - 15
      board.px(x, y, band < -4 ? 'h' : band > 3 ? 's' : 'b')
    }
  }
  board.px(6, 5, '1').px(5, 6, '1')
  const hue = random() * 360
  return {
    rows: board.outline().rows(),
    colours: {
      o: OUTLINE,
      '1': '#ffffff',
      h: fromHsl(hue, 0.75, 0.75),
      b: fromHsl(hue, 0.75, 0.55),
      s: fromHsl(hue - 15, 0.75, 0.38),
    },
  }
}

function sword(random: () => number) {
  const board = new Draw(SIZE, SIZE)
  const length = whole(random, 7, 9)
  // The blade runs from the tip at the top right down towards the bottom left.
  for (let i = 0; i < length; i++)
    board
      .px(13 - i, 2 + i, 'h')
      .px(12 - i, 2 + i, 'b')
      .px(13 - i, 3 + i, 'b')
  board.px(13, 2, 'h')
  const gx = 12 - length
  const gy = 2 + length
  const guard = whole(random, 1, 2)
  for (let k = -guard; k <= guard; k++)
    board.px(gx + k, gy + k, 'g').px(gx + k + 1, gy + k, 'g')
  for (let j = 1; j <= 2; j++) board.px(gx - j, gy + j, 'k')
  board.px(gx - 3, gy + 3, 'g')
  // Nearly half the swords have an enchanted, coloured blade.
  const tinted = random() < 0.45
  const hue = random() * 360
  const metal = pickFrom<[string, string]>(random, [
    ['#fbf236', '#e8b930'],
    ['#dfe6f0', '#9badb7'],
    ['#d9a066', '#b97a45'],
  ])
  return {
    rows: board.outline().rows(),
    colours: {
      o: OUTLINE,
      h: tinted ? fromHsl(hue, 0.6, 0.85) : '#ffffff',
      b: tinted ? fromHsl(hue, 0.6, 0.65) : '#b8c4d6',
      g: metal[1],
      k: pickFrom(random, ['#663931', '#ac3232', '#3f3f74', '#37946e']),
    },
  }
}

function shield(random: () => number) {
  const board = new Draw(SIZE, SIZE)
  const halfWidths = [5, 5, 5, 5, 5, 5, 5, 4, 4, 3, 2, 1]
  halfWidths.forEach((half, index) =>
    board.hline(8 - half, 2 + index, half * 2, 'a'),
  )
  const emblem = pickFrom(random, [
    'stripe',
    'cross',
    'halves',
    'dot',
    'chevron',
    'band',
  ])
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (board.get(x, y) !== 'a') continue
      const mirrored = Math.min(x, 15 - x)
      const marked =
        emblem === 'stripe'
          ? mirrored === 7
          : emblem === 'cross'
            ? mirrored === 7 || y === 6 || y === 7
            : emblem === 'halves'
              ? x >= 8
              : emblem === 'dot'
                ? (x + 0.5 - 8) ** 2 + (y + 0.5 - 7) ** 2 <= 5
                : emblem === 'chevron'
                  ? y - (7 - mirrored) === 4 || y - (7 - mirrored) === 5
                  : y >= 6 && y <= 8
      if (marked) board.px(x, y, 'e')
    }
  }
  // A metal rim around the edge.
  const rim: Array<[number, number]> = []
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      if (board.get(x, y) !== '.' && onEdge(board, x, y)) rim.push([x, y])
  board.dots('m', rim)
  const hue = random() * 360
  return {
    rows: board.outline().rows(),
    colours: {
      o: OUTLINE,
      m: '#9badb7',
      a: fromHsl(hue, 0.6, 0.5),
      e: pickFrom(random, ['#f4f4f4', '#fbf236', fromHsl(hue + 180, 0.6, 0.6)]),
    },
  }
}

function key(random: () => number) {
  const board = new Draw(SIZE, SIZE)
  if (random() < 0.5) board.disc(4.5, 8, 3.1, 'g')
  else board.rect(2, 5, 5, 6, 'g')
  board.rect(7, 7, 7, 2, 'g').hline(7, 8, 7, 's')
  // Teeth near the tip, each one or two pixels long.
  const teeth = whole(random, 2, 3)
  for (let i = 0; i < teeth; i++)
    board.vline(13 - i * 2, 9, whole(random, 1, 2), 's')
  // Half the keys are a classic metal; the rest are enchanted, in any colour.
  const hue = random() * 360
  const metal: [string, string] =
    random() < 0.5
      ? pickFrom<[string, string]>(random, [
          ['#fbf236', '#e8b930'],
          ['#dfe6f0', '#9badb7'],
          ['#d9a066', '#b97a45'],
        ])
      : [fromHsl(hue, 0.7, 0.65), fromHsl(hue, 0.7, 0.45)]
  const rows = board.outline().rows()
  // Punch the hole in the bow after outlining, so it stays see-through.
  const holed = new Draw(SIZE, SIZE)
    .stamp(0, 0, rows)
    .rect(4, 7, 1, 2, 'o')
    .rows()
  return { rows: holed, colours: { o: OUTLINE, g: metal[0], s: metal[1] } }
}

const ITEM_MAKERS = { potion, gem, sword, shield, key }

export type ItemKind = keyof typeof ITEM_MAKERS

export const ITEM_KINDS: Array<{ id: ItemKind; name: string }> = [
  { id: 'potion', name: 'Potion' },
  { id: 'gem', name: 'Gem' },
  { id: 'sword', name: 'Sword' },
  { id: 'shield', name: 'Shield' },
  { id: 'key', name: 'Key' },
]

/** A 16 by 16 inventory icon. */
export function generateItem(seed: number, kind: ItemKind): Sprite {
  const index = ITEM_KINDS.findIndex((item) => item.id === kind)
  if (index < 0) throw new Error(`Unknown item kind "${kind}"`)
  const made: { rows: string[]; colours: Record<string, string> } = ITEM_MAKERS[
    kind
  ](createRandom(mixSeed(seed, 200 + index)))
  return finish(
    kind,
    must(ITEM_KINDS[index]).name,
    ['item'],
    made.rows,
    made.colours,
  )
}

// --- Floor tiles -----------------------------------------------------------------------

type Painter = (random: () => number) => (x: number, y: number) => string

/** Rows of bricks, each row offset by half a brick. */
const bricks: Painter = (random) => {
  const shades = Array.from({ length: 8 }, () =>
    pickFrom(random, ['a', 'a', 'b', 'c']),
  )
  return (x, y) => {
    const row = Math.floor(y / 4)
    const along = (x + (row % 2) * 4) % 16
    if (y % 4 === 3 || along % 8 === 7) return 'm'
    return must(shades[row * 2 + Math.floor(along / 8)])
  }
}

/** Four long planks, each with one joint in a random place and a few streaks of grain. */
const planks: Painter = (random) => {
  const joints = Array.from({ length: 4 }, () => whole(random, 0, 15))
  const shades = Array.from({ length: 4 }, () =>
    pickFrom(random, ['a', 'a', 'c']),
  )
  const grain = new Set<string>()
  for (let i = 0; i < 6; i++) {
    const start = whole(random, 0, 15)
    const y = whole(random, 0, 3) * 4 + whole(random, 0, 2)
    const length = whole(random, 2, 4)
    for (let k = 0; k < length; k++) grain.add(`${(start + k) % 16},${y}`)
  }
  return (x, y) => {
    const row = Math.floor(y / 4)
    if (y % 4 === 3 || x === joints[row]) return 'm'
    return grain.has(`${x},${y}`) ? 'b' : must(shades[row])
  }
}

/** Two colours in a checkerboard, with a few scuffs. */
const checker: Painter = (random) => {
  const scuffs = new Set(
    Array.from(
      { length: 12 },
      () => `${whole(random, 0, 15)},${whole(random, 0, 15)}`,
    ),
  )
  return (x, y) => {
    const dark = (Math.floor(x / 8) + Math.floor(y / 8)) % 2 === 1
    if (scuffs.has(`${x},${y}`)) return dark ? 'm' : 'b'
    return dark ? 'c' : 'a'
  }
}

/** Irregular stones: each pixel belongs to its nearest stone centre, measured around the edges. */
const cobbles: Painter = (random) => {
  const centres = Array.from(
    { length: 7 },
    () =>
      [
        random() * 16,
        random() * 16,
        pickFrom(random, ['a', 'a', 'b', 'c']),
      ] as const,
  )
  const stoneAt = (x: number, y: number) => {
    let best = 0
    let bestDistance = Infinity
    centres.forEach(([cx, cy], index) => {
      const dx = Math.min(Math.abs(x - cx), 16 - Math.abs(x - cx))
      const dy = Math.min(Math.abs(y - cy), 16 - Math.abs(y - cy))
      if (dx * dx + dy * dy < bestDistance) {
        bestDistance = dx * dx + dy * dy
        best = index
      }
    })
    return best
  }
  return (x, y) => {
    const stone = stoneAt(x + 0.5, y + 0.5)
    const gap =
      stone !== stoneAt(((x + 1) % 16) + 0.5, y + 0.5) ||
      stone !== stoneAt(x + 0.5, ((y + 1) % 16) + 0.5)
    return gap ? 'm' : must(centres[stone])[2]
  }
}

/** A plain ground with scattered light and dark specks: grass, gravel or carpet. */
const speckle: Painter = (random) => {
  const specks = new Map<string, string>()
  for (let i = 0; i < 44; i++)
    specks.set(
      `${whole(random, 0, 15)},${whole(random, 0, 15)}`,
      pickFrom(random, ['b', 'c', 'c']),
    )
  return (x, y) => specks.get(`${x},${y}`) ?? 'a'
}

const TILE_PAINTERS = { bricks, planks, checker, cobbles, speckle }

export type TileStyle = keyof typeof TILE_PAINTERS

export const TILE_STYLES: Array<{ id: TileStyle; name: string }> = [
  { id: 'bricks', name: 'Bricks' },
  { id: 'planks', name: 'Planks' },
  { id: 'checker', name: 'Checker' },
  { id: 'cobbles', name: 'Cobbles' },
  { id: 'speckle', name: 'Speckle' },
]

/** A 16 by 16 floor tile that repeats without visible seams. */
export function generateTile(seed: number, style: TileStyle): Sprite {
  const index = TILE_STYLES.findIndex((tile) => tile.id === style)
  if (index < 0) throw new Error(`Unknown tile style "${style}"`)
  const random = createRandom(mixSeed(seed, 300 + index))
  const paint = TILE_PAINTERS[style](random)
  const rows = Array.from({ length: SIZE }, (_, y) =>
    Array.from({ length: SIZE }, (_, x) => paint(x, y)).join(''),
  )
  const hue = random() * 360
  const saturation = between(random, 0.15, 0.5)
  const lightness = between(random, 0.4, 0.62)
  return finish(
    `${style}-tile`,
    `${must(TILE_STYLES[index]).name} tile`,
    ['tile'],
    rows,
    {
      a: fromHsl(hue, saturation, lightness),
      b: fromHsl(hue, saturation, lightness + 0.07),
      c: fromHsl(hue, saturation, lightness - 0.07),
      m: fromHsl(hue, saturation * 0.8, lightness - 0.2),
    },
  )
}

/** A sprite repeated across and down, for checking that a tile joins up with itself. */
export function repeatSprite(
  sprite: Sprite,
  across: number,
  down: number,
): Sprite {
  const rows = Array.from({ length: down }, () =>
    sprite.rows.map((row) => row.repeat(across)),
  ).flat()
  return { ...sprite, rows }
}

import { Draw } from '../draw.js'
import { make } from './make.js'

// The second half of the tech office set. Same palette and drawing style as the first.

// --- Furniture ---------------------------------------------------------------------------

const standingDesk = new Draw(32, 32)
  .rect(10, 2, 12, 9, 'M')
  .rect(11, 3, 10, 7, 'S')
  .hline(12, 4, 4, 'c')
  .hline(13, 6, 6, 'g')
  .hline(12, 8, 3, 'y')
  .rect(15, 11, 2, 2, 'm')
  .rect(24, 11, 2, 2, 'b')
  .rect(5, 12, 4, 1, 'P')
  .rect(2, 13, 28, 3, 'W')
  .hline(2, 15, 28, 'w')
  .rect(4, 16, 2, 13, 'm')
  .rect(26, 16, 2, 13, 'm')
  .rect(6, 18, 20, 1, 'M')
  .rect(2, 29, 6, 1, 'M')
  .rect(24, 29, 6, 1, 'M')
  .outline()
  .rows()

const meetingTable = new Draw(32, 24)
  .rect(5, 7, 22, 1, 'W')
  .rect(3, 8, 26, 6, 'W')
  .hline(3, 13, 26, 'w')
  .rect(5, 14, 22, 1, 'w')
  .rect(8, 9, 4, 2, 'p')
  .hline(8, 11, 4, 'K')
  .rect(17, 9, 3, 3, 'P')
  .px(18, 10, 'p')
  .rect(23, 9, 2, 2, 'b')
  .rect(8, 15, 2, 6, 'k')
  .rect(22, 15, 2, 6, 'k')
  .outline()
  .rows()

const beanBag = new Draw(16, 16)
  .disc(8, 11, 5.6, 'R')
  .disc(8, 10, 5.3, 'b')
  .disc(8, 7, 3.6, 'b')
  .dots('P', [
    [6, 6],
    [5, 7],
  ])
  .hline(5, 11, 6, 'R')
  .outline()
  .rows()

const coatRack = new Draw(16, 32)
  .rect(7, 2, 2, 2, 'W')
  .rect(7, 4, 2, 24, 'w')
  .dots('w', [
    [5, 6],
    [4, 5],
    [10, 6],
    [11, 5],
    [6, 6],
    [9, 6],
  ])
  .rect(9, 7, 4, 11, 'H')
  .vline(12, 7, 11, 'h')
  .hline(9, 7, 4, 'C')
  .rect(3, 7, 3, 8, 'b')
  .vline(3, 7, 8, 'R')
  .rect(4, 28, 8, 2, 'k')
  .outline()
  .rows()

const locker = (() => {
  const board = new Draw(16, 32).rect(2, 2, 12, 28, 'H').hline(2, 2, 12, 'C')
  for (const y of [3, 16]) {
    board
      .frame(3, y, 10, 13, 'h')
      .hline(5, y + 2, 6, 'h')
      .hline(5, y + 4, 6, 'h')
      .rect(10, y + 7, 1, 3, 'p')
  }
  return board.rect(3, 30, 2, 1, 'M').rect(11, 30, 2, 1, 'M').outline().rows()
})()

const receptionDesk = new Draw(32, 24)
  .rect(20, 1, 8, 5, 'M')
  .rect(21, 2, 6, 3, 'S')
  .hline(22, 3, 3, 'c')
  .disc(6, 3.5, 2.2, 'G')
  .px(5, 3, 'g')
  .rect(5, 5, 2, 1, 'w')
  .rect(1, 6, 30, 2, 'W')
  .rect(2, 8, 28, 13, 'w')
  .frame(4, 10, 24, 9, 'd')
  .rect(14, 12, 4, 4, 'O')
  .rect(15, 13, 2, 2, 'y')
  .hline(2, 20, 28, 'd')
  .outline()
  .rows()

const stool = new Draw(16, 16)
  .rect(4, 4, 8, 2, 'b')
  .hline(4, 5, 8, 'R')
  .vline(5, 6, 8, 'm')
  .vline(10, 6, 8, 'm')
  .hline(6, 10, 4, 'm')
  .outline()
  .rows()

const rug = (() => {
  const board = new Draw(32, 16).rect(2, 4, 28, 9, 'b').frame(3, 5, 26, 7, 'y')
  for (let x = 7; x <= 24; x += 4)
    board.dots('y', [
      [x, 8],
      [x + 1, 7],
      [x + 1, 9],
      [x + 2, 8],
    ])
  for (let x = 3; x <= 28; x += 2) board.px(x, 3, 's').px(x, 13, 's')
  return board.outline().rows()
})()

const pingPongTable = new Draw(32, 24)
  .rect(21, 7, 2, 2, 'P')
  .rect(15, 5, 2, 5, 'P')
  .hline(14, 5, 4, 'K')
  .rect(2, 10, 28, 3, 'f')
  .hline(2, 10, 28, 'G')
  .hline(2, 12, 28, 'F')
  .rect(5, 13, 2, 8, 'M')
  .rect(25, 13, 2, 8, 'M')
  .hline(7, 16, 18, 'M')
  .outline()
  .rows()

const cardboardBox = new Draw(16, 16)
  .rect(2, 4, 12, 2, 's')
  .rect(2, 6, 12, 8, 'W')
  .rect(7, 4, 2, 5, 'p')
  .vline(13, 6, 8, 'w')
  .hline(2, 13, 12, 'w')
  .rect(4, 9, 3, 3, 'P')
  .px(5, 10, 'b')
  .outline()
  .rows()

// --- Tech --------------------------------------------------------------------------------

const tvScreen = new Draw(32, 24)
  .rect(2, 2, 28, 17, 'M')
  .rect(3, 3, 26, 15, 'S')
  .hline(6, 5, 10, 'p')
  .rect(6, 12, 3, 5, 'c')
  .rect(11, 9, 3, 8, 'g')
  .rect(16, 11, 3, 6, 'y')
  .rect(21, 7, 3, 10, 'b')
  .rect(14, 19, 4, 2, 'm')
  .rect(10, 21, 12, 1, 'M')
  .outline()
  .rows()

const desktopTower = (() => {
  const board = new Draw(16, 24)
    .rect(4, 2, 8, 20, 'M')
    .rect(5, 3, 6, 18, 'm')
    .hline(6, 5, 4, 'M')
    .px(8, 8, 'c')
    .px(6, 10, 'g')
  for (const y of [13, 15, 17]) board.hline(6, y, 4, 'M')
  return board.outline().rows()
})()

const tablet = new Draw(16, 16)
  .rect(3, 2, 10, 12, 'M')
  .rect(4, 3, 8, 10, 'C')
  .rect(5, 4, 2, 2, 'y')
  .rect(9, 4, 2, 2, 'b')
  .rect(5, 7, 2, 2, 'g')
  .rect(9, 7, 2, 2, '1')
  .hline(6, 11, 4, 'L')
  .outline()
  .rows()

const phone = new Draw(16, 16)
  .rect(5, 2, 6, 12, 'M')
  .rect(6, 3, 4, 9, 'S')
  .hline(6, 4, 3, 'c')
  .hline(7, 6, 3, 'g')
  .hline(6, 8, 2, 'c')
  .hline(7, 10, 3, 'g')
  .hline(7, 13, 2, 'm')
  .outline()
  .rows()

const headphones = (() => {
  const board = new Draw(16, 16)
  for (let y = 0; y < 9; y++) {
    for (let x = 0; x < 16; x++) {
      const distance = Math.hypot(x + 0.5 - 8, y + 0.5 - 8.5)
      if (distance <= 6.2 && distance > 4.6) board.px(x, y, 'M')
    }
  }
  return board
    .rect(2, 8, 3, 5, 'b')
    .rect(11, 8, 3, 5, 'b')
    .vline(4, 9, 3, 'R')
    .vline(11, 9, 3, 'R')
    .outline()
    .rows()
})()

const router = new Draw(16, 16)
  .vline(3, 3, 6, 'M')
  .vline(12, 3, 6, 'M')
  .rect(2, 9, 12, 4, 'P')
  .hline(2, 12, 12, 'p')
  .dots('g', [
    [4, 10],
    [6, 10],
  ])
  .px(8, 10, 'y')
  .dots('M', [
    [3, 13],
    [12, 13],
  ])
  .outline()
  .rows()

const gameController = new Draw(16, 16)
  .rect(2, 6, 12, 5, 'm')
  .rect(2, 10, 3, 3, 'm')
  .rect(11, 10, 3, 3, 'm')
  .dots('M', [
    [4, 7],
    [3, 8],
    [4, 8],
    [5, 8],
    [4, 9],
    [7, 8],
    [8, 8],
  ])
  .px(11, 7, 'b')
  .px(12, 8, 'g')
  .px(10, 8, 'y')
  .px(11, 9, 'c')
  .outline()
  .rows()

const mouse = new Draw(16, 16)
  .vline(8, 1, 3, 'K')
  .rect(6, 4, 5, 9, 'P')
  .rect(5, 6, 7, 5, 'P')
  .vline(8, 4, 3, 'p')
  .px(8, 5, 'K')
  .hline(5, 7, 7, 'p')
  .hline(6, 12, 5, 'p')
  .outline()
  .rows()

const arcadeCabinet = new Draw(16, 32)
  .rect(2, 3, 12, 27, 'h')
  .rect(3, 4, 10, 3, 'y')
  .hline(5, 5, 6, 'b')
  .rect(3, 8, 10, 8, 'S')
  .dots('g', [
    [6, 10],
    [9, 10],
    [7, 11],
    [8, 11],
    [6, 12],
    [9, 12],
  ])
  .dots('c', [
    [7, 14],
    [8, 14],
  ])
  .px(8, 13, 'y')
  .rect(2, 17, 12, 3, 'm')
  .px(5, 16, 'b')
  .px(5, 17, 'M')
  .px(9, 18, 'b')
  .px(11, 18, 'y')
  .vline(4, 21, 8, 'H')
  .vline(11, 21, 8, 'H')
  .rect(7, 23, 2, 3, 'M')
  .outline()
  .rows()

// --- Kitchen -----------------------------------------------------------------------------

const fridge = new Draw(16, 32)
  .rect(2, 2, 12, 27, 'l')
  .hline(2, 2, 12, '1')
  .hline(2, 11, 12, 'q')
  .rect(4, 5, 1, 4, 'K')
  .rect(4, 14, 1, 6, 'K')
  .vline(13, 3, 26, 'p')
  .px(9, 15, 'b')
  .px(11, 17, 'c')
  .rect(8, 19, 3, 3, 'y')
  .rect(3, 29, 2, 1, 'M')
  .rect(11, 29, 2, 1, 'M')
  .outline()
  .rows()

const microwave = new Draw(16, 16)
  .rect(1, 4, 14, 9, 'p')
  .hline(1, 4, 14, 'l')
  .rect(2, 5, 9, 7, 'S')
  .hline(4, 10, 5, 'K')
  .rect(5, 8, 3, 2, 'y')
  .rect(12, 5, 2, 2, 'g')
  .dots('M', [
    [12, 8],
    [13, 8],
    [12, 10],
    [13, 10],
    [2, 13],
    [13, 13],
  ])
  .outline()
  .rows()

const vendingMachine = (() => {
  const board = new Draw(16, 32)
    .rect(2, 2, 12, 28, 'b')
    .rect(3, 3, 10, 3, 'R')
    .hline(4, 4, 8, 'y')
    .rect(3, 7, 7, 14, 'S')
  const drinks = [
    ['c', 'g', 'y'],
    ['y', 'O', 'c'],
    ['g', 'c', 'O'],
  ]
  drinks.forEach((row, index) => {
    row.forEach((colour, slot) =>
      board.rect(4 + slot * 2, 8 + index * 4, 1, 2, colour),
    )
    board.hline(3, 10 + index * 4, 7, 'M')
  })
  return board
    .rect(11, 8, 2, 4, 'p')
    .hline(11, 14, 2, 'M')
    .rect(3, 23, 10, 3, 'M')
    .vline(13, 6, 24, 'R')
    .rect(3, 30, 2, 1, 'x')
    .rect(11, 30, 2, 1, 'x')
    .outline()
    .rows()
})()

const pizzaBox = new Draw(16, 16)
  .rect(2, 2, 12, 6, 'w')
  .frame(3, 3, 10, 4, 'd')
  .rect(1, 8, 14, 5, 'W')
  .rect(3, 9, 10, 3, 'Y')
  .hline(3, 11, 10, 'w')
  .dots('b', [
    [5, 10],
    [8, 9],
    [10, 10],
  ])
  .outline()
  .rows()

const donut = new Draw(16, 16)
  .disc(8, 8.5, 5.6, 'w')
  .disc(8, 7.5, 5.2, 'b')
  .disc(8, 8, 1.7, '.')
  .dots('y', [
    [5, 6],
    [10, 9],
    [8, 4],
  ])
  .dots('c', [
    [10, 5],
    [5, 9],
  ])
  .dots('1', [
    [7, 11],
    [11, 7],
    [4, 7],
  ])
  .outline()
  .rows()

const energyDrink = new Draw(16, 16)
  .rect(5, 3, 6, 11, 'G')
  .hline(5, 3, 6, 'p')
  .hline(5, 13, 6, 'q')
  .vline(10, 4, 9, 'F')
  .dots('y', [
    [8, 5],
    [7, 6],
    [7, 7],
    [8, 7],
    [8, 8],
    [8, 9],
    [7, 10],
  ])
  .outline()
  .rows()

// --- Decor -------------------------------------------------------------------------------

const cactus = new Draw(16, 16)
  .px(8, 2, 'b')
  .rect(7, 3, 3, 9, 'G')
  .vline(8, 4, 7, 'g')
  .rect(4, 6, 2, 3, 'G')
  .px(6, 8, 'G')
  .rect(11, 5, 2, 3, 'G')
  .px(10, 7, 'G')
  .rect(5, 12, 7, 3, 'w')
  .hline(5, 12, 7, 'W')
  .outline()
  .rows()

const pictureFrame = new Draw(16, 16)
  .rect(2, 2, 12, 12, 'w')
  .rect(3, 3, 10, 10, 'C')
  .rect(10, 4, 2, 2, 'y')
  .hline(7, 7, 2, 'f')
  .hline(6, 8, 4, 'f')
  .hline(5, 9, 6, 'f')
  .hline(4, 10, 8, 'f')
  .px(7, 7, '1')
  .rect(3, 11, 10, 2, 'G')
  .outline()
  .rows()

const trophy = new Draw(16, 16)
  .rect(5, 2, 6, 5, 'y')
  .hline(6, 7, 4, 'y')
  .dots('Y', [
    [4, 3],
    [3, 3],
    [3, 4],
    [3, 5],
    [4, 5],
    [11, 3],
    [12, 3],
    [12, 4],
    [12, 5],
    [11, 5],
  ])
  .vline(6, 3, 3, '1')
  .vline(10, 2, 5, 'Y')
  .rect(7, 8, 2, 2, 'Y')
  .rect(5, 10, 6, 1, 'Y')
  .rect(4, 11, 8, 3, 'k')
  .hline(6, 12, 4, 'y')
  .outline()
  .rows()

const stickyNotes = new Draw(16, 16)
  .rect(2, 3, 7, 7, 'y')
  .hline(3, 5, 4, 'Y')
  .hline(3, 7, 3, 'Y')
  .rect(7, 5, 7, 7, 'g')
  .hline(8, 7, 4, 'G')
  .hline(8, 9, 3, 'G')
  .rect(4, 8, 7, 6, 'c')
  .hline(5, 10, 4, 'j')
  .hline(5, 12, 3, 'j')
  .outline()
  .rows()

const calendar = (() => {
  const board = new Draw(16, 16)
    .rect(2, 3, 12, 11, 'P')
    .rect(2, 3, 12, 3, 'b')
    .dots('M', [
      [5, 2],
      [10, 2],
    ])
  for (const y of [7, 9, 11]) for (const x of [4, 6, 8, 10]) board.px(x, y, 'q')
  return board.rect(8, 9, 2, 2, 'b').hline(2, 13, 12, 'p').outline().rows()
})()

const fireExtinguisher = new Draw(16, 24)
  .hline(6, 3, 5, 'M')
  .px(6, 4, 'M')
  .rect(7, 5, 2, 2, 'M')
  .dots('M', [
    [11, 4],
    [12, 5],
    [12, 6],
    [12, 7],
    [12, 8],
    [12, 9],
  ])
  .rect(5, 7, 6, 14, 'b')
  .vline(10, 7, 14, 'R')
  .vline(6, 8, 3, 'P')
  .rect(6, 12, 4, 4, 'P')
  .hline(7, 13, 2, 'b')
  .hline(5, 20, 6, 'R')
  .outline()
  .rows()

const bookStack = new Draw(16, 16)
  .rect(3, 4, 9, 3, 'G')
  .vline(11, 4, 3, 'P')
  .hline(3, 5, 2, 'l')
  .rect(4, 7, 9, 3, 'H')
  .vline(12, 7, 3, 'P')
  .hline(4, 8, 2, 'l')
  .rect(3, 10, 10, 3, 'b')
  .vline(12, 10, 3, 'P')
  .hline(3, 11, 2, 'l')
  .outline()
  .rows()

// --- Structure ---------------------------------------------------------------------------

const elevator = new Draw(32, 32)
  .rect(2, 2, 28, 28, 'q')
  .rect(13, 3, 6, 2, 'S')
  .dots('g', [
    [15, 3],
    [16, 4],
  ])
  .rect(5, 6, 22, 24, 'p')
  .vline(6, 7, 22, 'l')
  .vline(17, 7, 22, 'l')
  .rect(15, 6, 2, 24, 'K')
  .rect(28, 15, 1, 2, 'y')
  .hline(2, 29, 28, 'K')
  .outline()
  .rows()

const tiledFloor = new Draw(16, 16)
  .rect(0, 0, 16, 16, 'l')
  .dots('P', [
    [2, 2],
    [10, 3],
    [4, 11],
    [12, 12],
  ])
  .hline(0, 7, 16, 'p')
  .hline(0, 15, 16, 'p')
  .vline(7, 0, 16, 'p')
  .vline(15, 0, 16, 'p')
  .rows()

const brickWall = (() => {
  const board = new Draw(16, 16).rect(0, 0, 16, 16, 'b')
  board
    .rect(8, 0, 7, 3, 'R')
    .rect(4, 4, 7, 3, 'R')
    .rect(0, 8, 7, 3, 'R')
    .rect(12, 12, 3, 3, 'R')
    .rect(0, 12, 3, 3, 'R')
  for (const y of [3, 7, 11, 15]) board.hline(0, y, 16, 'T')
  ;[
    [7, 15],
    [3, 11],
    [7, 15],
    [3, 11],
  ].forEach((joints, row) =>
    joints.forEach((x) => board.vline(x, row * 4, 3, 'T')),
  )
  return board.rows()
})()

export const MORE_SPRITES = [
  make('standing-desk', 'Standing desk', ['furniture', 'tech'], standingDesk),
  make('meeting-table', 'Meeting table', ['furniture'], meetingTable),
  make('reception-desk', 'Reception desk', ['furniture'], receptionDesk),
  make('bean-bag', 'Bean bag', ['furniture'], beanBag),
  make('stool', 'Stool', ['furniture'], stool),
  make('locker', 'Locker', ['furniture'], locker),
  make('coat-rack', 'Coat rack', ['furniture', 'decor'], coatRack),
  make(
    'ping-pong-table',
    'Ping-pong table',
    ['furniture', 'fun'],
    pingPongTable,
  ),
  make('rug', 'Rug', ['decor'], rug),
  make('cardboard-box', 'Cardboard box', ['decor'], cardboardBox),
  make('tv-screen', 'Wall screen', ['tech'], tvScreen),
  make('desktop-tower', 'Desktop tower', ['tech'], desktopTower),
  make('tablet', 'Tablet', ['tech'], tablet),
  make('phone', 'Phone', ['tech'], phone),
  make('headphones', 'Headphones', ['tech'], headphones),
  make('router', 'Router', ['tech'], router),
  make('mouse', 'Mouse', ['tech'], mouse),
  make('game-controller', 'Game controller', ['tech', 'fun'], gameController),
  make('arcade-cabinet', 'Arcade cabinet', ['tech', 'fun'], arcadeCabinet),
  make('fridge', 'Fridge', ['kitchen'], fridge),
  make('microwave', 'Microwave', ['kitchen'], microwave),
  make('vending-machine', 'Vending machine', ['kitchen'], vendingMachine),
  make('pizza-box', 'Pizza box', ['kitchen', 'fun'], pizzaBox),
  make('donut', 'Donut', ['kitchen'], donut),
  make('energy-drink', 'Energy drink', ['kitchen'], energyDrink),
  make('cactus', 'Cactus', ['decor'], cactus),
  make('picture-frame', 'Picture frame', ['decor'], pictureFrame),
  make('trophy', 'Trophy', ['decor'], trophy),
  make('sticky-notes', 'Sticky notes', ['decor'], stickyNotes),
  make('calendar', 'Calendar', ['decor'], calendar),
  make(
    'fire-extinguisher',
    'Fire extinguisher',
    ['decor', 'structure'],
    fireExtinguisher,
  ),
  make('book-stack', 'Stack of books', ['decor'], bookStack),
  make('elevator', 'Elevator', ['structure'], elevator),
  make('tiled-floor-tile', 'Tiled floor tile', ['tile'], tiledFloor),
  make('brick-wall-tile', 'Brick wall tile', ['tile', 'structure'], brickWall),
]

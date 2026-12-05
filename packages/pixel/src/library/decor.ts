import { Draw } from '../draw.js'
import { art, make } from './make.js'

const coffeeMug = new Draw(16, 16)
  .rect(4, 5, 7, 8, 'b')
  .hline(5, 5, 5, 'k')
  .vline(10, 6, 7, 'R')
  .hline(4, 12, 7, 'R')
  .vline(5, 7, 2, 'P')
  .dots('b', [
    [11, 7],
    [12, 7],
    [12, 8],
    [12, 9],
    [12, 10],
    [11, 10],
  ])
  .outline()
  .dots('p', [
    [6, 2],
    [7, 1],
    [9, 2],
    [10, 1],
  ])
  .rows()

const pottedPlant = new Draw(16, 32)
  // Shadow side of the leaves, one pixel lower than the leaves themselves.
  .disc(8, 10, 4.6, 'f')
  .disc(4.5, 14, 3.4, 'f')
  .disc(11.5, 14, 3.4, 'f')
  .disc(8, 16, 4.2, 'f')
  .disc(8, 9, 4.6, 'G')
  .disc(4.5, 13, 3.4, 'G')
  .disc(11.5, 13, 3.4, 'G')
  .disc(8, 15, 4.2, 'G')
  .disc(7, 7.5, 2.4, 'g')
  .disc(4, 12, 1.6, 'g')
  .disc(11, 12, 1.6, 'g')
  .dots('g', [
    [7, 14],
    [8, 15],
    [9, 13],
  ])
  .rect(7, 20, 2, 2, 'k')
  .rect(3, 22, 10, 2, 'w')
  .hline(3, 22, 10, 'W')
  .rect(4, 24, 8, 6, 'w')
  .vline(11, 24, 6, 'd')
  .hline(4, 29, 8, 'd')
  .outline()
  .rows()

const trashBin = new Draw(16, 16)
  .dots('P', [
    [6, 2],
    [5, 3],
    [6, 3],
    [7, 3],
    [5, 4],
    [6, 4],
    [7, 4],
    [9, 3],
    [10, 3],
    [9, 4],
    [10, 4],
  ])
  .px(6, 3, 'p')
  .rect(3, 5, 10, 2, 'q')
  .hline(3, 5, 10, 'p')
  .rect(4, 7, 8, 7, 'K')
  .vline(6, 8, 5, 'm')
  .vline(9, 8, 5, 'm')
  .outline()
  .rows()

const wallClock = new Draw(16, 16)
  .disc(7.5, 7.5, 6.5, 'H')
  .disc(7.5, 7.5, 5.3, 'P')
  .dots('K', [
    [7, 3],
    [7, 11],
    [3, 7],
    [11, 7],
  ])
  .vline(7, 4, 4, 'M')
  .hline(8, 7, 3, 'M')
  .px(7, 7, 'b')
  .outline()
  .rows()

const deskLamp = new Draw(16, 16)
  .hline(9, 2, 4, 'b')
  .hline(8, 3, 6, 'b')
  .hline(8, 4, 7, 'b')
  .dots('R', [
    [13, 3],
    [14, 4],
    [13, 4],
  ])
  .hline(9, 5, 5, 'y')
  .dots('m', [
    [7, 4],
    [6, 5],
  ])
  .vline(6, 6, 6, 'm')
  .hline(4, 12, 6, 'm')
  .hline(3, 13, 8, 'M')
  .outline()
  .rows()

const duck = art(16, [
  '................',
  '......yyyy......',
  '.....yyyyyy.....',
  '.....yyxyyy.....',
  '...OOyyyyyy.....',
  '....Oyyyyyy.....',
  '.....yyyyy...y..',
  '...yyyyyyyyyyy..',
  '..yyyyyyyyyyyy..',
  '..yyyYYYYyyyyy..',
  '..yyyyYYYyyyy...',
  '...yyyyyyyyy....',
  '....yyyyyyy.....',
])

const rubberDuck = new Draw(16, 16).stamp(0, 1, duck).outline().rows()

const whiteboard = new Draw(32, 32)
  .rect(2, 3, 28, 19, 'p')
  .rect(3, 4, 26, 17, '1')
  .hline(5, 6, 8, 'H')
  .hline(5, 8, 11, 'H')
  .hline(5, 10, 6, 'H')
  .frame(19, 6, 8, 5, 'b')
  .hline(21, 8, 4, 'b')
  .vline(6, 13, 6, 'M')
  .hline(6, 18, 11, 'M')
  .rect(8, 16, 2, 2, 'c')
  .rect(11, 14, 2, 4, 'G')
  .rect(14, 15, 2, 3, 'Y')
  .rect(20, 13, 4, 4, 'y')
  .rect(24, 15, 4, 4, 'g')
  .rect(8, 22, 16, 1, 'K')
  .hline(10, 21, 2, 'b')
  .hline(13, 21, 2, 'H')
  .vline(6, 23, 7, 'm')
  .vline(25, 23, 7, 'm')
  .hline(4, 30, 5, 'm')
  .hline(23, 30, 5, 'm')
  .outline()
  .rows()

export const DECOR = [
  make('coffee-mug', 'Coffee mug', ['decor', 'kitchen'], coffeeMug),
  make('potted-plant', 'Potted plant', ['decor'], pottedPlant),
  make('trash-bin', 'Trash bin', ['decor'], trashBin),
  make('wall-clock', 'Wall clock', ['decor'], wallClock),
  make('desk-lamp', 'Desk lamp', ['decor'], deskLamp),
  make('rubber-duck', 'Rubber duck', ['decor'], rubberDuck),
  make('whiteboard', 'Whiteboard', ['decor', 'furniture'], whiteboard),
]

import { Draw } from '../draw.js'
import { art, make } from './make.js'

const window = new Draw(32, 32)
  .rect(2, 2, 28, 26, 'P')
  .rect(4, 4, 24, 22, 'C')
  .rect(4, 12, 24, 14, 'L')
  .rect(6, 6, 5, 2, '1')
  .rect(7, 5, 3, 1, '1')
  .rect(20, 9, 5, 2, '1')
  .rect(21, 8, 3, 1, '1')
  .rect(5, 19, 4, 7, 'j')
  .rect(9, 16, 5, 10, 'h')
  .rect(17, 20, 4, 6, 'h')
  .rect(21, 17, 4, 9, 'j')
  .rect(25, 21, 3, 5, 'h')
  .dots('y', [
    [10, 18],
    [12, 20],
    [22, 19],
    [23, 22],
    [6, 21],
    [18, 22],
  ])
  .rect(15, 4, 2, 22, 'P')
  .rect(4, 14, 24, 2, 'P')
  .hline(2, 27, 28, 'p')
  .rect(1, 28, 30, 2, 'p')
  .hline(1, 28, 30, 'l')
  .outline()
  .rows()

const door = new Draw(16, 32)
  .rect(1, 1, 14, 30, 'k')
  .rect(2, 2, 12, 29, 'w')
  .rect(4, 4, 8, 10, 'W')
  .frame(4, 4, 8, 10, 'd')
  .rect(4, 17, 8, 11, 'W')
  .frame(4, 17, 8, 11, 'd')
  .px(11, 15, 'y')
  .px(11, 16, 'Y')
  .outline()
  .rows()

const carpet = art(16, [
  'aaaaaaaabaaaaaaa',
  'aacaaaaabaaaaaaa',
  'aaaaaaaabaaaacaa',
  'aaaaaaaabaaaaaaa',
  'aaaaacaabaaaaaaa',
  'aaaaaaaabaaaaaaa',
  'aaaaaaaabaacaaaa',
  'bbbbbbbbbbbbbbbb',
  'baaaaaaaaaaaaaaa',
  'baaaaaacaaaaaaaa',
  'baaaaaaaaaaaaaca',
  'baacaaaaaaaaaaaa',
  'baaaaaaaaaacaaaa',
  'baaaaaaaaaaaaaaa',
  'baaaaacaaaaaaaaa',
  'bbbbbbbbbbbbbbbb',
])

const woodFloor = new Draw(16, 16)
  .rect(0, 0, 16, 16, 'W')
  .dots('s', [
    [1, 1],
    [9, 1],
    [13, 5],
    [4, 5],
    [7, 9],
    [12, 9],
    [2, 13],
    [13, 13],
  ])
  .hline(0, 3, 16, 'w')
  .hline(0, 7, 16, 'w')
  .hline(0, 11, 16, 'w')
  .hline(0, 15, 16, 'w')
  .vline(5, 0, 3, 'w')
  .vline(11, 4, 3, 'w')
  .vline(3, 8, 3, 'w')
  .vline(9, 12, 3, 'w')
  .rows()

const wall = new Draw(16, 16)
  .rect(0, 0, 16, 16, 't')
  .dots('T', [
    [3, 2],
    [11, 5],
    [6, 8],
    [13, 9],
  ])
  .hline(0, 11, 16, 'T')
  .rect(0, 12, 16, 4, 'm')
  .hline(0, 12, 16, 'K')
  .hline(0, 15, 16, 'M')
  .rows()

export const STRUCTURE = [
  make('window', 'Window', ['structure'], window),
  make('door', 'Door', ['structure'], door),
  make('carpet-tile', 'Carpet tile', ['tile'], carpet, {
    a: '#4b5672',
    b: '#465069',
    c: '#525e7c',
  }),
  make('wood-floor-tile', 'Wood floor tile', ['tile'], woodFloor),
  make('wall-tile', 'Wall tile', ['tile', 'structure'], wall),
]

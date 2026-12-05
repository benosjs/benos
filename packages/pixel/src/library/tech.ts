import { Draw } from '../draw.js'
import { make } from './make.js'
import { must } from '../must.js'

const monitor = new Draw(16, 16)
  .rect(1, 1, 14, 10, 'M')
  .rect(2, 2, 12, 8, 'S')
  .hline(3, 3, 4, 'c')
  .hline(8, 3, 3, 'g')
  .hline(4, 5, 6, 'y')
  .hline(3, 7, 3, 'c')
  .hline(7, 7, 5, 'g')
  .px(12, 10, 'g')
  .rect(7, 11, 2, 2, 'm')
  .rect(4, 13, 8, 1, 'M')
  .outline()
  .rows()

const laptop = new Draw(16, 16)
  .rect(3, 2, 10, 7, 'p')
  .rect(4, 3, 8, 5, 'S')
  .hline(5, 4, 3, 'c')
  .px(9, 4, 'y')
  .hline(5, 6, 5, 'g')
  .hline(3, 9, 10, 'K')
  .rect(2, 10, 12, 1, 'q')
  .rect(1, 11, 14, 1, 'p')
  .hline(6, 11, 4, 'q')
  .rect(1, 12, 14, 1, 'K')
  .outline()
  .rows()

const keyboard = new Draw(16, 16)
  .rect(1, 4, 14, 8, 'p')
  .dots(
    'K',
    [2, 4, 6, 8, 10, 12].map((x) => [x, 5]),
  )
  .dots(
    'K',
    [3, 5, 7, 9, 11, 13].map((x) => [x, 7]),
  )
  .dots('K', [
    [2, 9],
    [4, 9],
    [12, 9],
  ])
  .hline(6, 9, 5, 'K')
  .hline(1, 11, 14, 'q')
  .outline()
  .rows()

const printer = new Draw(16, 16)
  .rect(5, 1, 6, 4, 'P')
  .hline(6, 2, 4, 'p')
  .rect(2, 5, 12, 6, 'p')
  .hline(2, 5, 12, 'l')
  .px(12, 7, 'g')
  .px(10, 7, 'K')
  .hline(4, 8, 8, 'M')
  .rect(2, 11, 12, 2, 'q')
  .rect(4, 9, 8, 5, 'P')
  .hline(5, 10, 5, 'q')
  .hline(5, 12, 4, 'q')
  .outline()
  .rows()

const serverRack = (() => {
  const board = new Draw(16, 32).rect(2, 2, 12, 28, 'M').hline(2, 2, 12, 'm')
  const secondLight = ['g', 'y', 'g', 'b', 'g', 'g']
  ;[4, 8, 12, 16, 20, 24].forEach((y, index) => {
    board
      .rect(3, y, 10, 3, 'm')
      .px(4, y + 1, 'g')
      .px(6, y + 1, must(secondLight[index]))
      .hline(8, y + 1, 4, 'M')
  })
  return board.rect(3, 30, 2, 1, 'x').rect(11, 30, 2, 1, 'x').outline().rows()
})()

const coffeeMachine = new Draw(16, 24)
  .rect(2, 2, 12, 19, 'm')
  .rect(2, 2, 12, 3, 'M')
  .rect(4, 6, 5, 3, 'S')
  .hline(5, 7, 2, 'g')
  .px(11, 6, 'b')
  .px(11, 8, 'g')
  .rect(4, 11, 8, 8, 'M')
  .rect(7, 11, 2, 2, 'K')
  .rect(6, 15, 4, 4, 'P')
  .hline(6, 15, 4, 'k')
  .vline(10, 16, 2, 'P')
  .rect(3, 19, 10, 1, 'K')
  .rect(2, 20, 12, 2, 'M')
  .outline()
  .rows()

const waterCooler = new Draw(16, 32)
  .rect(6, 1, 4, 1, 'C')
  .rect(5, 2, 6, 9, 'c')
  .rect(5, 2, 6, 2, 'L')
  .vline(6, 4, 6, '1')
  .vline(10, 4, 7, 'C')
  .rect(6, 11, 4, 1, 'H')
  .rect(3, 12, 10, 17, 'P')
  .hline(3, 12, 10, '1')
  .vline(12, 13, 16, 'p')
  .rect(5, 15, 6, 5, 'p')
  .px(6, 17, 'H')
  .px(9, 17, 'b')
  .rect(5, 21, 6, 1, 'K')
  .rect(5, 22, 6, 1, 'q')
  .rect(3, 29, 2, 1, 'm')
  .rect(11, 29, 2, 1, 'm')
  .outline()
  .rows()

export const TECH = [
  make('monitor', 'Monitor', ['tech'], monitor),
  make('laptop', 'Laptop', ['tech'], laptop),
  make('keyboard', 'Keyboard', ['tech'], keyboard),
  make('printer', 'Printer', ['tech'], printer),
  make('server-rack', 'Server rack', ['tech'], serverRack),
  make('coffee-machine', 'Coffee machine', ['tech', 'kitchen'], coffeeMachine),
  make('water-cooler', 'Water cooler', ['kitchen'], waterCooler),
]

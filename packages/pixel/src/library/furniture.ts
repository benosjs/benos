import { Draw } from '../draw.js'
import { art, make } from './make.js'

const codingDesk = art(32, [
  '................................',
  '................................',
  '.........oooooooooooooo.........',
  '.........oMMMMMMMMMMMMo.........',
  '.........oMSSSSSSSSSSMo.........',
  '.........oMScccSSggSSMo.........',
  '.........oMSSyyyyySSSMo.........',
  '.........oMSccSSccccSMo.........',
  '.........oMSSggggSSSSMo.........',
  '.........oMSSSSSSSSSSMo.........',
  '.........oMMMMMMMMMMMMo.........',
  '.........oooooooooooooo.........',
  '.............ommmmo.............',
  '.oooooooooooooMMMMooooooooooooo.',
  '.oWPPPPPWWWWWWWWWWWWWWWbbbWWWWo.',
  '.oWPppPPWWWWWWWWWWWWWWWbPbbWWWo.',
  '.oWPPPPPWWKKKKKKKKKKKKWWbbbWWWo.',
  '.oWPppPPWWKpKpKpKpKpKKWWdddWWWo.',
  '.oWPPPPPWWKKKKKKKKKKKKWWWWWWWWo.',
  '.oWdddddWWddddddddddddWWWWWWWWo.',
  '.oWWWWWWWWWWWWWWWWWWWWWWWWWWWWo.',
  '.owwwwwwwwwwwwwwwwwwwwwwwwwwwwo.',
  '.oddddddddddddddddddddddddddddo.',
  '.odwwwwwwwwwwwwwwwwdwwwwwwwwwdo.',
  '.odwwwwwwwoooooooooooowwKKwwwdo.',
  '.odwwwwwwwoHHHHHHHHHHowwwwwwwdo.',
  '.odddddddoHHHHHHHHHHHHodddddddo.',
  '.oooooooooHhHHHHHHHHhHooooooooo.',
  '..kk.....oHhHHHHHHHHhHo.....kk..',
  '..kk.....ohhhhhhhhhhhho.....kk..',
  '.........oooooooooooooo.........',
  '............oo....oo............',
])

const officeChair = new Draw(16, 16)
  .rect(4, 1, 8, 6, 'H')
  .hline(4, 1, 8, 'C')
  .vline(11, 2, 5, 'h')
  .rect(7, 7, 2, 1, 'm')
  .rect(3, 8, 10, 3, 'H')
  .hline(3, 10, 10, 'h')
  .rect(7, 11, 2, 2, 'm')
  .hline(4, 13, 8, 'M')
  .dots('M', [
    [4, 14],
    [7, 14],
    [8, 14],
    [11, 14],
  ])
  .outline()
  .rows()

const sofa = new Draw(32, 24)
  .rect(4, 5, 24, 9, 'H')
  .hline(4, 5, 24, 'C')
  .vline(16, 6, 8, 'h')
  .rect(2, 10, 4, 10, 'H')
  .hline(2, 10, 4, 'C')
  .rect(26, 10, 4, 10, 'H')
  .hline(26, 10, 4, 'C')
  .vline(5, 11, 9, 'h')
  .vline(26, 11, 9, 'h')
  .rect(6, 14, 20, 4, 'C')
  .vline(16, 14, 4, 'H')
  .hline(6, 17, 20, 'H')
  .rect(6, 18, 20, 2, 'h')
  .rect(3, 20, 2, 2, 'k')
  .rect(27, 20, 2, 2, 'k')
  .outline()
  .rows()

function bookshelf(): string[] {
  const board = new Draw(32, 32)
    .rect(2, 2, 28, 28, 'w')
    .hline(2, 2, 28, 'W')
    .vline(29, 3, 27, 'd')
  const shelves: Array<{
    bottom: number
    books: Array<[number, number, string] | number>
  }> = [
    {
      bottom: 10,
      books: [
        [2, 6, 'b'],
        [2, 5, 'H'],
        [3, 6, 'G'],
        [2, 4, 'y'],
        [2, 6, 'C'],
        [1, 5, 'P'],
        [3, 6, 'R'],
        [2, 5, 'f'],
        [2, 6, 'O'],
        [2, 4, 'H'],
        1,
        [2, 6, 'b'],
      ],
    },
    {
      bottom: 19,
      books: [
        [3, 6, 'H'],
        [2, 6, 'Y'],
        [2, 5, 'b'],
        [2, 6, 'f'],
        3,
        [2, 5, 'C'],
        [3, 6, 'm'],
        [2, 4, 'G'],
        [2, 6, 'b'],
        [1, 5, 'P'],
        [2, 6, 'O'],
      ],
    },
    {
      bottom: 28,
      books: [
        [2, 5, 'G'],
        [2, 6, 'R'],
        [3, 6, 'C'],
        [2, 5, 'y'],
        [2, 6, 'H'],
        [2, 6, 'b'],
        [3, 5, 'f'],
        [2, 6, 'P'],
        [2, 4, 'O'],
        [2, 6, 'j'],
        [2, 5, 'Y'],
      ],
    },
  ]
  for (const shelf of shelves) {
    board.rect(4, shelf.bottom - 6, 24, 7, 'k')
    let x = 4
    for (const book of shelf.books) {
      if (typeof book === 'number') {
        x += book
        continue
      }
      const [width, height, colour] = book
      const top = shelf.bottom - height + 1
      board.rect(x, top, width, height, colour)
      // A pale band near the top of the wider spines.
      if (width >= 2 && height >= 5) board.hline(x, top + 1, width, 'l')
      x += width
    }
  }
  return board.outline().rows()
}

const filingCabinet = (() => {
  const board = new Draw(16, 32).rect(2, 3, 12, 27, 'q').rect(2, 3, 12, 2, 'p')
  for (const y of [6, 14, 22]) {
    board
      .rect(3, y, 10, 7, 'p')
      .frame(3, y, 10, 7, 'K')
      .rect(6, y + 1, 4, 2, 'P')
      .hline(6, y + 4, 4, 'M')
  }
  return board.vline(13, 5, 25, 'K').outline().rows()
})()

export const FURNITURE = [
  make('coding-desk', 'Coding desk', ['furniture', 'tech'], codingDesk),
  make('office-chair', 'Office chair', ['furniture'], officeChair),
  make('sofa', 'Sofa', ['furniture'], sofa),
  make('bookshelf', 'Bookshelf', ['furniture'], bookshelf()),
  make('filing-cabinet', 'Filing cabinet', ['furniture'], filingCabinet),
]

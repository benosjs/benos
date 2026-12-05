import { art, make } from './make.js'

const developer = art(16, [
  '................',
  '.....oooooo.....',
  '....ohhhhhho....',
  '...ohhhhhhhho...',
  '...ohhhhhhhho...',
  '...ohssssssho...',
  '...osesssseso...',
  '...osssssssso...',
  '....ossSSsso....',
  '.....oooooo.....',
  '...otttttttto...',
  '..otttttttttto..',
  '..otTttttttTto..',
  '..otTttwwttTto..',
  '..osTttttttTso..',
  '..ooTttttttToo..',
  '....ojjjjjjo....',
  '....ojjjjjjo....',
  '....ojjJJjjo....',
  '....ojjoojjo....',
  '....ojjoojjo....',
  '....oJJooJJo....',
  '...obbboobbbo...',
  '...oooo..oooo...',
])

export const PEOPLE = [
  make('developer', 'Developer', ['character'], developer, {
    o: '#2b2233', // outline
    h: '#45283c', // hair
    s: '#eec39a', // skin
    S: '#d9a066', // skin shadow
    e: '#222034', // eyes
    t: '#5b6ee1', // hoodie
    T: '#3f3f74', // hoodie shadow
    w: '#f4f4f4', // drawstrings
    j: '#306082', // jeans
    J: '#22324f', // jeans shadow
    b: '#8f563b', // shoes
  }),
]

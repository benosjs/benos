// Deterministic rows shared by both grids: same seed, same values, same order.
const firstNames = [
  'Amina',
  'Daniel',
  'Lina',
  'Omar',
  'Sara',
  'Yusuf',
  'Maya',
  'Karim',
  'Nour',
  'Elias',
  'Rania',
  'Tarek',
  'Hana',
  'Sami',
  'Leila',
  'Fadi',
]
const lastNames = [
  'Saleh',
  'Haddad',
  'Aziz',
  'Nasser',
  'Khoury',
  'Mansour',
  'Farah',
  'Rizk',
  'Hamdan',
  'Sabbagh',
  'Daher',
  'Issa',
  'Karam',
  'Najjar',
  'Shami',
  'Tannous',
]
const cities = ['Beirut', 'Cairo', 'Dubai', 'Amman', 'Tunis', 'Doha', 'Rabat']

export function createRows(count, seed = 42) {
  let state = seed >>> 0
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const rows = new Array(count)
  for (let index = 0; index < count; index++) {
    rows[index] = {
      id: index + 1,
      name:
        firstNames[Math.floor(next() * firstNames.length)] +
        ' ' +
        lastNames[Math.floor(next() * lastNames.length)],
      city: cities[Math.floor(next() * cities.length)],
      age: 18 + Math.floor(next() * 60),
      score: Math.round(next() * 100_000) / 100,
    }
  }
  return rows
}

export const ROW_HEIGHT = 36
export const VIEWPORT_HEIGHT = 600
export const VIEWPORT_WIDTH = 960
export const OVERSCAN = 4

export const columns = [
  { key: 'id', header: 'ID', numeric: true, width: '80px' },
  { key: 'name', header: 'Name' },
  { key: 'city', header: 'City' },
  { key: 'age', header: 'Age', numeric: true, width: '80px' },
  { key: 'score', header: 'Score', numeric: true },
]

/** The same CSS grid template the Benos component computes for these columns. */
export const template = [
  '2.75rem',
  ...columns.map((column) => column.width ?? 'minmax(6rem, 1fr)'),
].join(' ')

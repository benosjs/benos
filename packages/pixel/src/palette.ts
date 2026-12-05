/**
 * The house palette. Library sprites draw from these colours so that they sit well
 * together. A sprite's own palette holds only the entries it uses.
 */
export const HOUSE_PALETTE: Record<string, string> = {
  o: '#2b2233', // outline
  x: '#262b3d', // near black

  k: '#663931', // dark wood
  d: '#8f563b', // wood shadow
  w: '#b97a45', // wood
  W: '#d9a066', // light wood
  s: '#eec39a', // cream

  M: '#3b3f52', // dark slate
  m: '#5a6078', // slate
  K: '#7f8a99', // grey
  q: '#9badb7', // light grey
  p: '#b8c4d6', // pale grey
  l: '#dfe6f0', // off white
  P: '#f4f4f4', // paper
  '1': '#ffffff', // white

  S: '#1f2f4a', // screen
  J: '#22324f', // navy
  j: '#306082', // denim
  h: '#3f3f74', // indigo
  H: '#5b6ee1', // blue
  C: '#639bff', // sky blue
  c: '#5fcde4', // cyan
  L: '#cbdbfc', // ice

  F: '#4b692f', // olive
  f: '#37946e', // deep green
  G: '#6abe30', // green
  g: '#99e550', // lime

  y: '#fbf236', // yellow
  Y: '#e8b930', // gold
  O: '#df7126', // orange

  b: '#d95763', // red
  R: '#ac3232', // dark red

  t: '#e4dccf', // wall
  T: '#cfc5b4', // wall shadow
  u: '#a89f8f', // wall trim
}

/** The subset of a palette that a set of rows actually uses. */
export function paletteFor(
  rows: string[],
  source: Record<string, string> = HOUSE_PALETTE,
): Record<string, string> {
  const palette: Record<string, string> = {}
  for (const char of new Set(rows.join(''))) {
    if (char === '.') continue
    const colour = source[char]
    if (colour === undefined) throw new Error(`No colour for '${char}'`)
    palette[char] = colour
  }
  return palette
}

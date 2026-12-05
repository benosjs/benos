import { TRANSPARENT } from './format.js'
import { must } from './must.js'

/**
 * A small drawing board for building a sprite's text map from shapes instead of
 * typing every row. `rows()` returns the finished map.
 */
export class Draw {
  readonly width: number
  readonly height: number
  private readonly grid: string[][]

  constructor(width: number, height: number) {
    this.width = width
    this.height = height
    this.grid = Array.from({ length: height }, () =>
      Array<string>(width).fill(TRANSPARENT),
    )
  }

  get(x: number, y: number): string {
    return this.grid[y]?.[x] ?? TRANSPARENT
  }

  px(x: number, y: number, char: string): this {
    if (x >= 0 && y >= 0 && x < this.width && y < this.height)
      must(this.grid[y])[x] = char
    return this
  }

  /** Several single pixels in one colour: [[x, y], ...]. */
  dots(char: string, points: Array<[number, number]>): this {
    for (const [x, y] of points) this.px(x, y, char)
    return this
  }

  rect(
    x: number,
    y: number,
    width: number,
    height: number,
    char: string,
  ): this {
    for (let dy = 0; dy < height; dy++)
      for (let dx = 0; dx < width; dx++) this.px(x + dx, y + dy, char)
    return this
  }

  /** A one-pixel border just inside the given rectangle. */
  frame(
    x: number,
    y: number,
    width: number,
    height: number,
    char: string,
  ): this {
    return this.hline(x, y, width, char)
      .hline(x, y + height - 1, width, char)
      .vline(x, y, height, char)
      .vline(x + width - 1, y, height, char)
  }

  hline(x: number, y: number, length: number, char: string): this {
    return this.rect(x, y, length, 1, char)
  }

  vline(x: number, y: number, length: number, char: string): this {
    return this.rect(x, y, 1, length, char)
  }

  /** A filled circle. Use a centre ending in .5 for an even diameter. */
  disc(cx: number, cy: number, radius: number, char: string): this {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= radius ** 2)
          this.px(x, y, char)
      }
    }
    return this
  }

  /** Stamps a text map at a position. '.' leaves what is underneath. */
  stamp(x: number, y: number, rows: string[]): this {
    rows.forEach((row, dy) => {
      ;[...row].forEach((char, dx) => {
        if (char !== TRANSPARENT) this.px(x + dx, y + dy, char)
      })
    })
    return this
  }

  /** Outlines the drawing: every empty pixel that touches a filled one is filled. */
  outline(char = 'o'): this {
    const edge: Array<[number, number]> = []
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.get(x, y) !== TRANSPARENT) continue
        const touches = [
          this.get(x - 1, y),
          this.get(x + 1, y),
          this.get(x, y - 1),
          this.get(x, y + 1),
        ]
        if (touches.some((neighbour) => neighbour !== TRANSPARENT))
          edge.push([x, y])
      }
    }
    return this.dots(char, edge)
  }

  rows(): string[] {
    return this.grid.map((row) => row.join(''))
  }
}

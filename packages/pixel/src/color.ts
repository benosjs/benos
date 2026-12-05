/** Colour maths on "#rrggbb" strings. */

export type Rgb = [number, number, number]

export function toRgb(hex: string): Rgb {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
}

export function toHex([r, g, b]: Rgb): string {
  const part = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0')
  return `#${part(r)}${part(g)}${part(b)}`
}

/** Hue in degrees from 0 to 360; saturation and lightness from 0 to 1. */
export function toHsl(hex: string): [number, number, number] {
  const [red, green, blue] = toRgb(hex)
  const r = red / 255
  const g = green / 255
  const b = blue / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const lightness = (max + min) / 2
  if (max === min) return [0, 0, lightness]
  const spread = max - min
  const saturation = spread / (1 - Math.abs(2 * lightness - 1))
  const hue =
    max === r
      ? ((g - b) / spread + 6) % 6
      : max === g
        ? (b - r) / spread + 2
        : (r - g) / spread + 4
  return [hue * 60, saturation, lightness]
}

export function fromHsl(
  hue: number,
  saturation: number,
  lightness: number,
): string {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation
  const sector = (((hue % 360) + 360) % 360) / 60
  const second = chroma * (1 - Math.abs((sector % 2) - 1))
  const [r, g, b] =
    sector < 1
      ? [chroma, second, 0]
      : sector < 2
        ? [second, chroma, 0]
        : sector < 3
          ? [0, chroma, second]
          : sector < 4
            ? [0, second, chroma]
            : sector < 5
              ? [second, 0, chroma]
              : [chroma, 0, second]
  const lift = lightness - chroma / 2
  return toHex([(r + lift) * 255, (g + lift) * 255, (b + lift) * 255])
}

/** How bright a colour looks, from 0 (black) to 1 (white). */
export function brightness(hex: string): number {
  const [r, g, b] = toRgb(hex)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

/** Scales a colour towards black. 1 leaves it alone, 0 gives black. */
export function darken(hex: string, amount: number): string {
  return toHex(toRgb(hex).map((value) => value * amount) as Rgb)
}

/** Blends two colours. 0 gives the first, 1 the second. */
export function mix(from: string, to: string, amount: number): string {
  const a = toRgb(from)
  const b = toRgb(to)
  const blend = (start: number, end: number) => start + (end - start) * amount
  return toHex([blend(a[0], b[0]), blend(a[1], b[1]), blend(a[2], b[2])])
}

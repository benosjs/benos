# @benosjs/pixel

![Benos logo](https://raw.githubusercontent.com/benosjs/benos/main/assets/brand/benos-mark-navy.png)

Pixel art for Benos. A sprite is a small text map plus a palette: one character
per pixel, a dot for transparent. Everything else in the package works on that
one format, so a sprite from the library, a generated creature and a converted
photo can all be recoloured, rendered and saved the same way.

```ts
import { findSprite, recolour, renderSprite } from '@benosjs/pixel'

const desk = findSprite('coding-desk')
if (desk) {
  // Swap one palette entry, then draw it four times larger.
  const pink = recolour(desk, { W: '#ff7ab6' })
  const bitmap = renderSprite(pink, 4)
  context.putImageData(
    new ImageData(
      new Uint8ClampedArray(bitmap.data),
      bitmap.width,
      bitmap.height,
    ),
    0,
    0,
  )
}
```

## What is in it

- **The format:** `Sprite`, `validateSprite`, and `Draw`, a small drawing board
  for building a text map from rectangles, lines and circles.
- **Rendering:** `renderSprite` and `drawSprite` produce RGBA pixels that fit a
  canvas `ImageData`. `packSheet` lays many sprites out on one sheet.
- **A sprite set:** `SPRITES` is a 68-piece tech office set in one shared
  palette, and `SPRITE_ANIMATIONS` holds walk and idle frames for eight
  characters: a designer, a manager, a software engineer, a tech lead, a QA
  engineer, a DevOps engineer, a product manager and an intern.
- **Recolouring:** `recolour`, `shiftHue`, `mapPalette` and a few presets.
- **A character builder:** `buildCharacter` stacks body, hair, clothes and an
  accessory into a sprite; `animateCharacter` gives any of them a walk and an
  idle.
- **Image to pixel art:** `pixelate` shrinks a bitmap, reduces it to a found or
  fixed palette, and can dither.
- **Seeded generators:** `generateCreature`, `generateItem` and `generateTile`
  return the same sprite for the same number.

The main entry uses no platform APIs and runs in a browser, on a server, or in
a worker. Writing PNG files needs Node and lives in its own entry:

```ts
import { writeFileSync } from 'node:fs'
import { findSprite, renderSprite } from '@benosjs/pixel'
import { encodePng } from '@benosjs/pixel/png'

const sprite = findSprite('rubber-duck')
if (sprite) writeFileSync('duck.png', encodePng(renderSprite(sprite, 8)))
```

In a browser, draw the bitmap to a canvas and let the browser encode it.

This package is not published yet. It is marked private until its first
release is decided.

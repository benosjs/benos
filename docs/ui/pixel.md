# Pixel set

The pixel set is a second look for Benos UI: hard borders, square corners and
offset shadows, in the style of pixel art. Its components sit beside the
standard ones and are added the same way. Every name starts with `pixel-`, so
`button` and `pixel-button` can live in one application.

## Add a component

```sh
npx benos add pixel-button pixel-card
```

`benos add` also copies what a component depends on. Every pixel component
depends on `pixel-tokens`, a small stylesheet holding the set's colours, sizes
and fonts.

Import the styles for the components you added, once, from your application
entry point:

```tsx
import '../styles/pixel-button.css'
import '../styles/pixel-card.css'
```

## Components

| Item             | Exports                                                           | Notes                                                   |
| ---------------- | ----------------------------------------------------------------- | ------------------------------------------------------- |
| `pixel-button`   | `PixelButton`                                                     | Variants `default`, `primary`, `ghost`; three sizes.    |
| `pixel-card`     | `PixelCard`, `PixelCardTitle`, `PixelCardText`, `PixelCardFooter` | `accent` adds a top bar; `flat` removes the shadow.     |
| `pixel-input`    | `PixelInput`, `PixelField`                                        | `PixelField` adds a label and a hint or an error.       |
| `pixel-textarea` | `PixelTextarea`                                                   | Use inside `PixelField`.                                |
| `pixel-select`   | `PixelSelect`                                                     | Keeps the browser's own menu.                           |
| `pixel-checkbox` | `PixelCheckbox`                                                   | Children become the label.                              |
| `pixel-radio`    | `PixelRadio`                                                      | Radios with the same `name` form a group.               |
| `pixel-toggle`   | `PixelToggle`                                                     | A checkbox announced as a switch.                       |
| `pixel-progress` | `PixelProgress`                                                   | Fills in blocks; `success` variant and a `small` size.  |
| `pixel-badge`    | `PixelBadge`                                                      | Variants `default`, `accent`, `success`, `danger`.      |
| `pixel-tabs`     | `PixelTabs`                                                       | Same behaviour and props as [Tabs](components/tabs.md). |
| `pixel-dialog`   | `PixelDialog`                                                     | Same behaviour as [Dialog](components/dialog.md).       |

The checkbox, radio and toggle are native inputs, so they work in a plain
`<form>` with no extra wiring. Tabs and dialog use the same accessible
primitives as the standard components: arrow keys move between tabs, and the
dialog traps focus, closes on Escape and returns focus to its trigger.

## More components

Another 112 pixel components ship as a stylesheet plus markup to copy. They
have no script and no component file, so they work in any template.

```sh
npx benos add pixel-hero pixel-dialogue-box
```

Each group has a reference page with the markup and classes for every
component in it:

- [Actions](pixel/actions.md): icon button, split button, chip and more.
- [Forms](pixel/forms.md): slider, rating, pin input, file drop and more.
- [Feedback](pixel/feedback.md): alert, toast, tooltip, spinner and more.
- [Layout](pixel/layout.md): window, accordion, frame, scroll area and more.
- [Navigation](pixel/navigation.md): navbar, breadcrumb, stepper, tree and more.
- [Data display](pixel/data.md): table, calendar, bar chart, timeline and more.
- [Game interface](pixel/game.md): hearts, inventory, dialogue box, d-pad and more.
- [Page sections](pixel/sections.md): hero, pricing, FAQ, marquee and more.

Many examples use small SVG icons. `pixel-icon` holds the one class that
sizes and colours them, and is added automatically where it is needed.

## Pixel wall

`pixel-wall` is a section background made of even square cells. The grid is
plain CSS; the hover reaction is a small script that draws only the lit cells
on a canvas, and stops when nothing is lit. Visitors who ask for reduced
motion get the still grid.

```tsx
import { PixelButton } from '@/components/ui/pixel-button'
import { PixelWall } from '@/components/ui/pixel-wall'

export function Hero() {
  return (
    <PixelWall dark reaction="both" cellSize={24}>
      <h1>Ship it in pixels</h1>
      <PixelButton variant="primary">Get started</PixelButton>
    </PixelWall>
  )
}
```

| Prop       | What it does                                                           |
| ---------- | ---------------------------------------------------------------------- |
| `reaction` | `trail` (default), `spotlight`, `both` or `none`.                      |
| `look`     | `lines` (default) draws a thin grid; `blocks` draws squares with gaps. |
| `dark`     | Dark background with pale lines.                                       |
| `cellSize` | Width and height of one cell in pixels. Defaults to 32.                |
| `fade`     | How long a lit cell takes to fade, in milliseconds. Defaults to 900.   |
| `radius`   | How far the spotlight reaches, in cells. Defaults to 4.5.              |

## Example

```tsx
import { signal } from '@benosjs/core'
import { PixelButton } from '@/components/ui/pixel-button'
import {
  PixelCard,
  PixelCardText,
  PixelCardTitle,
} from '@/components/ui/pixel-card'
import { PixelProgress } from '@/components/ui/pixel-progress'

export function Quest() {
  const steps = signal(1)

  return (
    <PixelCard accent>
      <PixelCardTitle>Find the missing semicolon</PixelCardTitle>
      <PixelCardText>{steps()} of 5 clues found.</PixelCardText>
      <PixelProgress value={steps()} max={5} />
      <PixelButton
        variant="primary"
        onClick={() => steps.set(Math.min(5, steps() + 1))}
      >
        Search
      </PixelButton>
    </PixelCard>
  )
}
```

## Restyle it

Override the token variables after importing the stylesheets. All of them
start with `--benos-pixel-`.

```css
:root {
  --benos-pixel-accent: #3f5bd6;
  --benos-pixel-shadow: 6px;
}
```

| Variable                     | What it sets                                        |
| ---------------------------- | --------------------------------------------------- |
| `--benos-pixel-ink`          | Borders, shadows and text.                          |
| `--benos-pixel-paper`        | The page-coloured background.                       |
| `--benos-pixel-surface`      | The fill of buttons, cards and fields.              |
| `--benos-pixel-accent`       | The main action colour.                             |
| `--benos-pixel-border`       | Border thickness. Defaults to `2px`.                |
| `--benos-pixel-shadow`       | How far the hard shadow is offset. Defaults to 4px. |
| `--benos-pixel-font`         | The monospace font for data and fields.             |
| `--benos-pixel-font-display` | The font for headings, buttons and labels.          |

Headings, buttons and labels use Pixelify Sans when the page loads it, and
fall back to the monospace font when it does not. The set works without it.

## Status

The pixel items are in the registry source and are published with the next
Benos UI registry release.

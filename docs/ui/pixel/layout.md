# Pixel set: layout

14 pixel components. Each is a stylesheet plus markup to copy. See the [pixel set guide](../pixel.md) for how to add and restyle them.

- [Divider](#divider)
- [Stack](#stack)
- [Cluster](#cluster)
- [Grid](#grid)
- [Container](#container)
- [Panel](#panel)
- [Window](#window)
- [Accordion](#accordion)
- [Frame](#frame)
- [Scroll area](#scroll-area)
- [Section header](#section-header)
- [Media object](#media-object)
- [Sticky note](#sticky-note)
- [Well](#well)

## Divider

A horizontal rule for separating content. Comes solid, dashed or with a label in the middle.

```sh
npx benos add pixel-divider
```

Also adds `pixel-button`, which its styles or its examples use.

**Solid, dashed and labelled.**

```html
<hr class="benos-pixel-divider" />
<hr class="benos-pixel-divider benos-pixel-divider--dashed" />
<div class="benos-pixel-divider benos-pixel-divider--labelled" role="separator">
  Bonus stage
</div>
```

**Labelled.** Put the text in a div with role="separator", because an hr cannot hold text.

```html
<button class="benos-pixel-button benos-pixel-button--primary">Continue</button>
<div class="benos-pixel-divider benos-pixel-divider--labelled" role="separator">
  or
</div>
<button class="benos-pixel-button">New game</button>
```

| Class                           | What it does                                     |
| ------------------------------- | ------------------------------------------------ |
| `benos-pixel-divider`           | A solid line. Use it on an hr.                   |
| `benos-pixel-divider--dashed`   | Square dashes instead of a solid line.           |
| `benos-pixel-divider--labelled` | A line with text in the middle. Use it on a div. |

## Stack

Puts its children in a column with an even gap between them.

```sh
npx benos add pixel-stack
```

Also adds `pixel-badge`, `pixel-card`, which its styles or its examples use.

**Basic.**

```html
<div class="benos-pixel-stack benos-pixel-stack--small">
  <div class="benos-pixel-card benos-pixel-card--flat">Slot 1</div>
  <div class="benos-pixel-card benos-pixel-card--flat">Slot 2</div>
</div>
```

**Gap sizes.** Small is 8px, the default is 16px and large is 32px. Set --bk-stack-gap for anything else.

```html
<div class="benos-pixel-stack benos-pixel-stack--large">
  <div class="benos-pixel-stack benos-pixel-stack--small">
    <span class="benos-pixel-badge">Small gap</span>
    <span class="benos-pixel-badge">Small gap</span>
  </div>
  <div class="benos-pixel-stack">
    <span class="benos-pixel-badge">Default gap</span>
    <span class="benos-pixel-badge">Default gap</span>
  </div>
</div>
```

| Class                      | What it does                                                   |
| -------------------------- | -------------------------------------------------------------- |
| `benos-pixel-stack`        | A column with a 16px gap. Removes the margins of its children. |
| `benos-pixel-stack--small` | An 8px gap.                                                    |
| `benos-pixel-stack--large` | A 32px gap.                                                    |

## Cluster

A row that wraps onto new lines, for groups of buttons or tags.

```sh
npx benos add pixel-cluster
```

Also adds `pixel-badge`, `pixel-button`, which its styles or its examples use.

**Tags.**

```html
<ul class="benos-pixel-cluster benos-pixel-cluster--small" aria-label="Tags">
  <li><span class="benos-pixel-badge">Platformer</span></li>
  <li><span class="benos-pixel-badge">Co-op</span></li>
  <li><span class="benos-pixel-badge benos-pixel-badge--accent">New</span></li>
  <li><span class="benos-pixel-badge">Retro</span></li>
  <li><span class="benos-pixel-badge">Speedrun</span></li>
  <li><span class="benos-pixel-badge">Puzzle</span></li>
</ul>
```

**Buttons.**

```html
<div class="benos-pixel-cluster">
  <button class="benos-pixel-button benos-pixel-button--primary">
    Save game
  </button>
  <button class="benos-pixel-button">Load game</button>
  <button class="benos-pixel-button benos-pixel-button--ghost">Quit</button>
</div>
```

**Spread.** Pushes the first and last items to opposite ends.

```html
<div class="benos-pixel-cluster benos-pixel-cluster--spread">
  <span class="benos-pixel-badge">Lv 12</span>
  <button class="benos-pixel-button benos-pixel-button--small">Level up</button>
</div>
```

| Class                         | What it does                                              |
| ----------------------------- | --------------------------------------------------------- |
| `benos-pixel-cluster`         | A wrapping row with a 12px gap. Works on a div or a list. |
| `benos-pixel-cluster--small`  | A 6px gap, for tags.                                      |
| `benos-pixel-cluster--spread` | Spreads the items across the full width.                  |

## Grid

A grid that fits as many equal columns as the space allows, with a minimum column width.

```sh
npx benos add pixel-grid
```

Also adds `pixel-card`, which its styles or its examples use.

**Basic.** Set --bk-grid-min to the narrowest a column may get. The default is 160px.

```html
<div
  class="benos-pixel-grid benos-pixel-grid--small"
  style="--benos-pixel-grid-min: 64px"
>
  <div class="benos-pixel-card benos-pixel-card--flat">1</div>
  <div class="benos-pixel-card benos-pixel-card--flat">2</div>
  <div class="benos-pixel-card benos-pixel-card--flat">3</div>
  <div class="benos-pixel-card benos-pixel-card--flat">4</div>
  <div class="benos-pixel-card benos-pixel-card--flat">5</div>
  <div class="benos-pixel-card benos-pixel-card--flat">6</div>
</div>
```

**Cards.**

```html
<div class="benos-pixel-grid" style="--benos-pixel-grid-min: 180px">
  <div class="benos-pixel-card">
    <h3 class="benos-pixel-card__title">Forest</h3>
    <p class="benos-pixel-card__text">12 levels</p>
  </div>
  <div class="benos-pixel-card">
    <h3 class="benos-pixel-card__title">Cave</h3>
    <p class="benos-pixel-card__text">8 levels</p>
  </div>
  <div class="benos-pixel-card">
    <h3 class="benos-pixel-card__title">Castle</h3>
    <p class="benos-pixel-card__text">5 levels</p>
  </div>
</div>
```

| Class                     | What it does                                                        |
| ------------------------- | ------------------------------------------------------------------- |
| `benos-pixel-grid`        | The grid. Columns are at least --bk-grid-min wide, with a 16px gap. |
| `benos-pixel-grid--small` | An 8px gap.                                                         |

## Container

Centres page content and stops it getting too wide. Has padding on the left and right.

```sh
npx benos add pixel-container
```

**Basic.** The width is set small here so the centring shows. The default is 960px.

```html
<div
  class="benos-pixel-container benos-pixel-container--outlined"
  style="--benos-pixel-container-max: 180px"
>
  <p>Centred, with room on both sides.</p>
</div>
```

**Narrow and wide.** Narrow is 640px, for text. Wide is 1200px.

```html
<div
  class="benos-pixel-container benos-pixel-container--narrow benos-pixel-container--outlined"
>
  <p>Narrow, for patch notes and other reading.</p>
</div>
<div
  class="benos-pixel-container benos-pixel-container--wide benos-pixel-container--outlined"
>
  <p>Wide, for a level select screen.</p>
</div>
```

| Class                             | What it does                                                         |
| --------------------------------- | -------------------------------------------------------------------- |
| `benos-pixel-container`           | A centred wrapper, 960px at most. Change it with --bk-container-max. |
| `benos-pixel-container--narrow`   | 640px at most.                                                       |
| `benos-pixel-container--wide`     | 1200px at most.                                                      |
| `benos-pixel-container--outlined` | Shows a dashed outline, for checking a layout.                       |

## Panel

A bordered box with a filled title bar across the top and a body below.

```sh
npx benos add pixel-panel
```

Also adds `pixel-button`, which its styles or its examples use.

**Basic.**

```html
<section class="benos-pixel-panel" aria-labelledby="demo-panel-stats">
  <h3 class="benos-pixel-panel__title" id="demo-panel-stats">Stats</h3>
  <div class="benos-pixel-panel__body">
    <p>Strength 14</p>
    <p>Speed 9</p>
  </div>
</section>
```

**Accent.**

```html
<section
  class="benos-pixel-panel benos-pixel-panel--accent"
  aria-labelledby="demo-panel-quest"
>
  <h3 class="benos-pixel-panel__title" id="demo-panel-quest">Daily quest</h3>
  <div class="benos-pixel-panel__body">
    <p>Collect 50 coins before midnight.</p>
    <button class="benos-pixel-button benos-pixel-button--small">Accept</button>
  </div>
</section>
```

| Class                       | What it does                                |
| --------------------------- | ------------------------------------------- |
| `benos-pixel-panel`         | The box, with a border and a hard shadow.   |
| `benos-pixel-panel--accent` | Fills the title bar with the accent colour. |
| `benos-pixel-panel__title`  | The filled bar across the top.              |
| `benos-pixel-panel__body`   | The padded content area.                    |

## Window

A desktop-style window with a title bar, three square control buttons and a body.

```sh
npx benos add pixel-window
```

Also adds `pixel-button`, `pixel-cluster`, which its styles or its examples use.

**Basic.**

```html
<section class="benos-pixel-window" aria-labelledby="demo-window-title">
  <div class="benos-pixel-window__bar">
    <h3 class="benos-pixel-window__title" id="demo-window-title">
      save_01.dat
    </h3>
    <div class="benos-pixel-window__controls">
      <button
        class="benos-pixel-window__control"
        type="button"
        aria-label="Minimise"
      >
        _
      </button>
      <button
        class="benos-pixel-window__control"
        type="button"
        aria-label="Maximise"
      >
        +
      </button>
      <button
        class="benos-pixel-window__control"
        type="button"
        aria-label="Close"
      >
        x
      </button>
    </div>
  </div>
  <div class="benos-pixel-window__body">
    <p>World 3, 42 coins, 2 lives left.</p>
  </div>
</section>
```

**With actions.**

```html
<section class="benos-pixel-window" aria-labelledby="demo-window-quit-title">
  <div class="benos-pixel-window__bar">
    <h3 class="benos-pixel-window__title" id="demo-window-quit-title">
      Quit game
    </h3>
    <div class="benos-pixel-window__controls">
      <button
        class="benos-pixel-window__control"
        type="button"
        aria-label="Minimise"
      >
        _
      </button>
      <button
        class="benos-pixel-window__control"
        type="button"
        aria-label="Maximise"
      >
        +
      </button>
      <button
        class="benos-pixel-window__control"
        type="button"
        aria-label="Close"
      >
        x
      </button>
    </div>
  </div>
  <div class="benos-pixel-window__body">
    <p>Progress since the last checkpoint will be lost.</p>
    <div class="benos-pixel-cluster">
      <button class="benos-pixel-button benos-pixel-button--primary">
        Save and quit
      </button>
      <button class="benos-pixel-button">Cancel</button>
    </div>
  </div>
</section>
```

| Class                          | What it does                                         |
| ------------------------------ | ---------------------------------------------------- |
| `benos-pixel-window`           | The window, with a border and a hard shadow.         |
| `benos-pixel-window__bar`      | The title bar. Holds the title and the controls.     |
| `benos-pixel-window__title`    | The window title. Long titles are cut off with dots. |
| `benos-pixel-window__controls` | The row of control buttons on the right.             |
| `benos-pixel-window__control`  | One square button. Give it an aria-label.            |
| `benos-pixel-window__body`     | The padded content area.                             |

## Accordion

Stacked rows that open and close. Built on details and summary, so it needs no script.

```sh
npx benos add pixel-accordion
```

**Basic.**

```html
<div class="benos-pixel-accordion">
  <details class="benos-pixel-accordion__item" open>
    <summary class="benos-pixel-accordion__summary">Controls</summary>
    <p class="benos-pixel-accordion__body">
      Arrow keys to move, space to jump.
    </p>
  </details>
  <details class="benos-pixel-accordion__item">
    <summary class="benos-pixel-accordion__summary">Saving</summary>
    <p class="benos-pixel-accordion__body">
      The game saves at every checkpoint.
    </p>
  </details>
  <details class="benos-pixel-accordion__item">
    <summary class="benos-pixel-accordion__summary">Credits</summary>
    <p class="benos-pixel-accordion__body">Made by a team of two.</p>
  </details>
</div>
```

**One open at a time.** Give every details element the same name and the browser closes the others.

```html
<div class="benos-pixel-accordion">
  <details class="benos-pixel-accordion__item" name="demo-accordion-modes" open>
    <summary class="benos-pixel-accordion__summary">Story mode</summary>
    <p class="benos-pixel-accordion__body">
      Play the levels in order and unlock the ending.
    </p>
  </details>
  <details class="benos-pixel-accordion__item" name="demo-accordion-modes">
    <summary class="benos-pixel-accordion__summary">Time trial</summary>
    <p class="benos-pixel-accordion__body">
      Race the clock on any level you have finished.
    </p>
  </details>
</div>
```

| Class                            | What it does                                               |
| -------------------------------- | ---------------------------------------------------------- |
| `benos-pixel-accordion`          | The outer box around all the rows.                         |
| `benos-pixel-accordion__item`    | One row. Use it on a details element.                      |
| `benos-pixel-accordion__summary` | The clickable heading. Shows a plus, or a minus when open. |
| `benos-pixel-accordion__body`    | The content shown when the row is open.                    |

## Frame

A decorative pixel border with notched corners that goes around any content.

```sh
npx benos add pixel-frame
```

Also adds `pixel-cluster`, which its styles or its examples use.

**Basic.**

```html
<div class="benos-pixel-frame">
  <strong>Item found</strong>
  <p>You picked up the rusty key.</p>
</div>
```

**Raised and accent.** Set --bk-frame-size to change how thick the border and its notches are.

```html
<div class="benos-pixel-cluster">
  <div class="benos-pixel-frame benos-pixel-frame--raised">Raised</div>
  <div class="benos-pixel-frame benos-pixel-frame--accent">Accent</div>
  <div
    class="benos-pixel-frame benos-pixel-frame--raised"
    style="--benos-pixel-frame-size: 6px"
  >
    Thicker
  </div>
</div>
```

| Class                       | What it does                                                                                   |
| --------------------------- | ---------------------------------------------------------------------------------------------- |
| `benos-pixel-frame`         | The frame. It has a margin as wide as the border, because the border is drawn outside the box. |
| `benos-pixel-frame--accent` | Draws the border in the accent colour.                                                         |
| `benos-pixel-frame--raised` | Adds a stepped shadow below and to the right.                                                  |

## Scroll area

A fixed-height box that scrolls its content, with a chunky square scrollbar.

```sh
npx benos add pixel-scroll-area
```

**Basic.** Add tabindex="0" and a label so it can be scrolled with the keyboard.

```html
<div
  class="benos-pixel-scroll-area"
  tabindex="0"
  role="region"
  aria-label="Patch notes"
>
  <p>1.4 Added the ice world.</p>
  <p>1.3 Fixed the double jump bug.</p>
  <p>1.2 New boss in the castle.</p>
  <p>1.1 Faster loading screens.</p>
  <p>1.0 First release.</p>
  <p>0.9 Open beta.</p>
</div>
```

**Custom height.** Set --bk-scroll-area-height. The default is 140px.

```html
<div
  class="benos-pixel-scroll-area"
  style="--benos-pixel-scroll-area-height: 96px"
  tabindex="0"
  role="region"
  aria-label="High scores"
>
  <ol>
    <li>AAA 98,200</li>
    <li>KIM 91,750</li>
    <li>ZED 88,010</li>
    <li>MAX 80,400</li>
    <li>JOY 76,330</li>
    <li>BOB 70,120</li>
  </ol>
</div>
```

| Class                     | What it does                                                      |
| ------------------------- | ----------------------------------------------------------------- |
| `benos-pixel-scroll-area` | The scrolling box. Its height comes from --bk-scroll-area-height. |

## Section header

A heading with a small label above it and an optional action on the right.

```sh
npx benos add pixel-section-header
```

Also adds `pixel-button`, which its styles or its examples use.

**With an action.**

```html
<header class="benos-pixel-section-header">
  <div class="benos-pixel-section-header__text">
    <p class="benos-pixel-section-header__label">Chapter 2</p>
    <h2 class="benos-pixel-section-header__title">Inventory</h2>
  </div>
  <a
    class="benos-pixel-button benos-pixel-button--small benos-pixel-section-header__action"
    href="#"
    >Sort</a
  >
</header>
```

**Without an action.**

```html
<header class="benos-pixel-section-header">
  <div class="benos-pixel-section-header__text">
    <p class="benos-pixel-section-header__label">This week</p>
    <h2 class="benos-pixel-section-header__title">Leaderboard</h2>
  </div>
</header>
```

| Class                                | What it does                            |
| ------------------------------------ | --------------------------------------- |
| `benos-pixel-section-header`         | The row, with a line underneath.        |
| `benos-pixel-section-header__text`   | Wraps the label and the title.          |
| `benos-pixel-section-header__label`  | The small capital text above the title. |
| `benos-pixel-section-header__title`  | The heading.                            |
| `benos-pixel-section-header__action` | A button or link on the right.          |

## Media object

An image or icon box on the left with a title and text on the right.

```sh
npx benos add pixel-media-object
```

Also adds `pixel-icon`, `pixel-stack`, which its styles or its examples use.

**With an icon.**

```html
<div class="benos-pixel-media-object">
  <span class="benos-pixel-media-object__media"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M4 1h4v1h-4zM3 2h6v1h-6zM3 3h6v1h-6zM3 4h6v1h-6zM4 5h4v1h-4zM2 7h8v1h-8zM1 8h10v1h-10zM1 9h10v1h-10zM1 10h10v1h-10z"
      /></svg
  ></span>
  <div class="benos-pixel-media-object__body">
    <h3 class="benos-pixel-media-object__title">Pixel Knight</h3>
    <p class="benos-pixel-media-object__text">Lv 12. Last seen in the cave.</p>
  </div>
</div>
```

**In a list.** The centre variant lines the text up with the middle of the box.

```html
<ul class="benos-pixel-stack benos-pixel-stack--small">
  <li class="benos-pixel-media-object benos-pixel-media-object--center">
    <span class="benos-pixel-media-object__media"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M3 1h6v1h-6zM2 2h1v1h-1zM9 2h1v1h-1zM1 3h1v1h-1zM5 3h2v1h-2zM10 3h1v1h-1zM1 4h1v1h-1zM5 4h2v1h-2zM10 4h1v1h-1zM1 5h1v1h-1zM5 5h2v1h-2zM10 5h1v1h-1zM1 6h1v1h-1zM5 6h2v1h-2zM10 6h1v1h-1zM1 7h1v1h-1zM5 7h2v1h-2zM10 7h1v1h-1zM1 8h1v1h-1zM5 8h2v1h-2zM10 8h1v1h-1zM2 9h1v1h-1zM9 9h1v1h-1zM3 10h6v1h-6z"
        /></svg
    ></span>
    <div class="benos-pixel-media-object__body">
      <h3 class="benos-pixel-media-object__title">Coin purse</h3>
      <p class="benos-pixel-media-object__text">Holds 200 coins.</p>
    </div>
  </li>
  <li class="benos-pixel-media-object benos-pixel-media-object--center">
    <span class="benos-pixel-media-object__media"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
        /></svg
    ></span>
    <div class="benos-pixel-media-object__body">
      <h3 class="benos-pixel-media-object__title">Extra life</h3>
      <p class="benos-pixel-media-object__text">
        Used when you run out of hearts.
      </p>
    </div>
  </li>
</ul>
```

| Class                              | What it does                                             |
| ---------------------------------- | -------------------------------------------------------- |
| `benos-pixel-media-object`         | The row. The media and the body line up at the top.      |
| `benos-pixel-media-object--center` | Lines them up in the middle instead.                     |
| `benos-pixel-media-object__media`  | A 48px bordered box. Use it on an img or around an icon. |
| `benos-pixel-media-object__body`   | Wraps the title and text.                                |
| `benos-pixel-media-object__title`  | The heading.                                             |
| `benos-pixel-media-object__text`   | Muted text under the title.                              |

## Sticky note

A coloured note with a folded corner, for reminders and short asides.

```sh
npx benos add pixel-sticky-note
```

Also adds `pixel-grid`, which its styles or its examples use.

**Basic.**

```html
<div class="benos-pixel-sticky-note">
  <h3 class="benos-pixel-sticky-note__title">To do</h3>
  <p class="benos-pixel-sticky-note__text">
    Feed the slime before the boss fight.
  </p>
</div>
```

**Accent and paper.**

```html
<div class="benos-pixel-grid" style="--benos-pixel-grid-min: 140px">
  <div class="benos-pixel-sticky-note benos-pixel-sticky-note--accent">
    <h3 class="benos-pixel-sticky-note__title">Warning</h3>
    <p class="benos-pixel-sticky-note__text">No save points past this door.</p>
  </div>
  <div class="benos-pixel-sticky-note benos-pixel-sticky-note--paper">
    <h3 class="benos-pixel-sticky-note__title">Hint</h3>
    <p class="benos-pixel-sticky-note__text">Try the lever twice.</p>
  </div>
</div>
```

| Class                             | What it does                                    |
| --------------------------------- | ----------------------------------------------- |
| `benos-pixel-sticky-note`         | The note, in a light tint of the accent colour. |
| `benos-pixel-sticky-note--accent` | Fills the note with the full accent colour.     |
| `benos-pixel-sticky-note--paper`  | Fills the note with the paper colour.           |
| `benos-pixel-sticky-note__title`  | The heading.                                    |
| `benos-pixel-sticky-note__text`   | The note text.                                  |

## Well

A sunken area with a hard inner shadow, for holding secondary content.

```sh
npx benos add pixel-well
```

Also adds `pixel-card`, which its styles or its examples use.

**Basic.**

```html
<div class="benos-pixel-well">
  <span class="benos-pixel-well__label">Seed</span>
  <p>4815-1623-42</p>
</div>
```

**Inside a card.**

```html
<div class="benos-pixel-card">
  <h3 class="benos-pixel-card__title">Last run</h3>
  <div class="benos-pixel-well benos-pixel-well--small">
    <p>Time 04:12. Coins 87. Deaths 3.</p>
  </div>
</div>
```

| Class                     | What it does                             |
| ------------------------- | ---------------------------------------- |
| `benos-pixel-well`        | The sunken box.                          |
| `benos-pixel-well--small` | Tighter padding.                         |
| `benos-pixel-well__label` | A small capital label above the content. |

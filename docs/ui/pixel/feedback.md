# Pixel set: feedback

14 pixel components. Each is a stylesheet plus markup to copy. See the [pixel set guide](../pixel.md) for how to add and restyle them.

- [Alert](#alert)
- [Toast](#toast)
- [Banner](#banner)
- [Tooltip](#tooltip)
- [Popover](#popover)
- [Spinner](#spinner)
- [Loading dots](#loading-dots)
- [Skeleton](#skeleton)
- [Meter](#meter)
- [Empty state](#empty-state)
- [Callout](#callout)
- [Status dot](#status-dot)
- [Counter badge](#counter-badge)
- [Loading bar](#loading-bar)

## Alert

An inline message box with a thick coloured bar on the left, for notes, successes and errors.

```sh
npx benos add pixel-alert
```

**With a title.**

```html
<div class="benos-pixel-alert benos-pixel-alert--success" role="status">
  <p class="benos-pixel-alert__title">Game saved</p>
  <p class="benos-pixel-alert__text">Slot 2, Lv 12, 340 coins.</p>
</div>
```

**Variants.** Use role="alert" only for messages that need attention straight away.

```html
<div class="benos-pixel-alert">
  <p class="benos-pixel-alert__text">Autosave runs every five minutes.</p>
</div>
<div class="benos-pixel-alert benos-pixel-alert--accent">
  <p class="benos-pixel-alert__text">A new patch is ready to install.</p>
</div>
<div class="benos-pixel-alert benos-pixel-alert--danger" role="alert">
  <p class="benos-pixel-alert__title">Build failed</p>
  <p class="benos-pixel-alert__text">Missing semicolon on line 42.</p>
</div>
```

| Class                        | What it does                                     |
| ---------------------------- | ------------------------------------------------ |
| `benos-pixel-alert`          | The message box. The left bar is ink by default. |
| `benos-pixel-alert__title`   | An optional bold heading.                        |
| `benos-pixel-alert__text`    | The message text.                                |
| `benos-pixel-alert--success` | Green bar, for things that went well.            |
| `benos-pixel-alert--danger`  | Red bar, for errors.                             |
| `benos-pixel-alert--accent`  | Accent bar, for things worth noticing.           |

## Toast

A small raised notification with a title, a line of text and a close button.

```sh
npx benos add pixel-toast
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.** The toast sits in normal flow. Place it in a fixed corner yourself if it should float.

```html
<div class="benos-pixel-toast" role="status">
  <div class="benos-pixel-toast__body">
    <p class="benos-pixel-toast__title">Achievement unlocked</p>
    <p class="benos-pixel-toast__text">First boss defeated.</p>
  </div>
  <button class="benos-pixel-toast__close" type="button" aria-label="Dismiss">
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
      />
    </svg>
  </button>
</div>
```

**Variants.**

```html
<div class="benos-pixel-toast benos-pixel-toast--success" role="status">
  <div class="benos-pixel-toast__body">
    <p class="benos-pixel-toast__title">Deploy finished</p>
    <p class="benos-pixel-toast__text">Version 1.4 is live.</p>
  </div>
  <button class="benos-pixel-toast__close" type="button" aria-label="Dismiss">
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
      />
    </svg>
  </button>
</div>
<div class="benos-pixel-toast benos-pixel-toast--danger" role="alert">
  <div class="benos-pixel-toast__body">
    <p class="benos-pixel-toast__title">Connection lost</p>
    <p class="benos-pixel-toast__text">Trying again in 5 seconds.</p>
  </div>
  <button class="benos-pixel-toast__close" type="button" aria-label="Dismiss">
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
      />
    </svg>
  </button>
</div>
```

| Class                        | What it does                                        |
| ---------------------------- | --------------------------------------------------- |
| `benos-pixel-toast`          | The raised box. At most 320px wide.                 |
| `benos-pixel-toast__body`    | Holds the title and text and takes the spare width. |
| `benos-pixel-toast__title`   | The bold heading.                                   |
| `benos-pixel-toast__text`    | Muted text under the title.                         |
| `benos-pixel-toast__close`   | The square close button. Give it an aria-label.     |
| `benos-pixel-toast--success` | Thick green top edge.                               |
| `benos-pixel-toast--danger`  | Thick red top edge.                                 |

## Banner

A full-width announcement strip with a short message and a link or button.

```sh
npx benos add pixel-banner
```

Also adds `pixel-button`, which its styles or its examples use.

**With a link.**

```html
<div class="benos-pixel-banner" role="region" aria-label="Announcement">
  <p class="benos-pixel-banner__text">Season 3 starts Friday.</p>
  <a class="benos-pixel-banner__link" href="#">Patch notes</a>
</div>
```

**Accent with a button.**

```html
<div
  class="benos-pixel-banner benos-pixel-banner--accent"
  role="region"
  aria-label="Sale"
>
  <p class="benos-pixel-banner__text">Double coins all weekend.</p>
  <a class="benos-pixel-button benos-pixel-button--small" href="#">Play now</a>
</div>
```

| Class                        | What it does                                                   |
| ---------------------------- | -------------------------------------------------------------- |
| `benos-pixel-banner`         | The strip. Dark with light text, and as wide as its container. |
| `benos-pixel-banner__text`   | The message.                                                   |
| `benos-pixel-banner__link`   | A bold underlined link in the banner text colour.              |
| `benos-pixel-banner--accent` | Accent background.                                             |

## Tooltip

A small label that appears next to a control on hover and on keyboard focus, with no script.

```sh
npx benos add pixel-tooltip
```

Also adds `pixel-button`, which its styles or its examples use.

**Always open.** The open class keeps the tip visible, which is handy for demos and onboarding.

```html
<span
  class="benos-pixel-tooltip benos-pixel-tooltip--bottom benos-pixel-tooltip--open"
>
  <button
    class="benos-pixel-button"
    type="button"
    aria-describedby="demo-tooltip-open-tip"
  >
    Quick save
  </button>
  <span
    class="benos-pixel-tooltip__tip"
    role="tooltip"
    id="demo-tooltip-open-tip"
    >Shortcut: F5</span
  >
</span>
```

**On hover and focus.** The tip shows above by default. Link it to the control with aria-describedby.

```html
<span class="benos-pixel-tooltip">
  <button
    class="benos-pixel-button"
    type="button"
    aria-describedby="demo-tooltip-hover-tip"
  >
    Inventory
  </button>
  <span
    class="benos-pixel-tooltip__tip"
    role="tooltip"
    id="demo-tooltip-hover-tip"
    >12 of 20 slots used</span
  >
</span>
<span class="benos-pixel-tooltip benos-pixel-tooltip--bottom">
  <button
    class="benos-pixel-button"
    type="button"
    aria-describedby="demo-tooltip-below-tip"
  >
    Map
  </button>
  <span
    class="benos-pixel-tooltip__tip"
    role="tooltip"
    id="demo-tooltip-below-tip"
    >Opens below</span
  >
</span>
```

| Class                         | What it does                                      |
| ----------------------------- | ------------------------------------------------- |
| `benos-pixel-tooltip`         | Wraps the control and its tip.                    |
| `benos-pixel-tooltip__tip`    | The tip itself. Hidden until hover or focus.      |
| `benos-pixel-tooltip--bottom` | Shows the tip below the control instead of above. |
| `benos-pixel-tooltip--open`   | Keeps the tip visible all the time.               |

## Popover

A button that opens a small raised panel beneath it, built on details and summary.

```sh
npx benos add pixel-popover
```

Also adds `pixel-button`, which its styles or its examples use.

**Basic.** Press the button again to close the panel.

```html
<details class="benos-pixel-popover">
  <summary class="benos-pixel-button benos-pixel-popover__toggle">
    Player info
  </summary>
  <div class="benos-pixel-popover__panel">
    <p class="benos-pixel-popover__title">Pixel Knight</p>
    <p class="benos-pixel-popover__text">Lv 12, 340 coins, 3 quests open.</p>
  </div>
</details>
```

**Aligned right with actions.**

```html
<details class="benos-pixel-popover benos-pixel-popover--right">
  <summary class="benos-pixel-button benos-pixel-popover__toggle">
    Delete save
  </summary>
  <div class="benos-pixel-popover__panel">
    <p class="benos-pixel-popover__title">Are you sure?</p>
    <p class="benos-pixel-popover__text">Slot 2 will be erased.</p>
    <p class="benos-pixel-popover__text"><a href="#">Yes, delete it</a></p>
  </div>
</details>
```

| Class                         | What it does                                          |
| ----------------------------- | ----------------------------------------------------- |
| `benos-pixel-popover`         | Goes on the details element.                          |
| `benos-pixel-popover__toggle` | Goes on the summary. Combine it with bk-button.       |
| `benos-pixel-popover__panel`  | The raised panel that opens under the button.         |
| `benos-pixel-popover__title`  | A bold heading in the panel.                          |
| `benos-pixel-popover__text`   | Muted text in the panel.                              |
| `benos-pixel-popover--right`  | Lines the panel up with the right edge of the button. |
| `benos-pixel-button`          | Makes the summary look like a button.                 |

## Spinner

A loading spinner made of four squares that light up in turn.

```sh
npx benos add pixel-spinner
```

Also adds `pixel-button`, which its styles or its examples use.

**Sizes and colours.**

```html
<span
  class="benos-pixel-spinner benos-pixel-spinner--small"
  role="status"
  aria-label="Loading"
></span>
<span class="benos-pixel-spinner" role="status" aria-label="Loading"></span>
<span
  class="benos-pixel-spinner benos-pixel-spinner--large benos-pixel-spinner--accent"
  role="status"
  aria-label="Loading"
></span>
```

**In a button.** The spinner takes the text colour of whatever it sits in.

```html
<button class="benos-pixel-button benos-pixel-button--primary" type="button">
  <span
    class="benos-pixel-spinner benos-pixel-spinner--small"
    aria-hidden="true"
    style="color: inherit"
  ></span>
  Saving
</button>
```

| Class                         | What it does                                          |
| ----------------------------- | ----------------------------------------------------- |
| `benos-pixel-spinner`         | The spinner. 20px square and ink coloured by default. |
| `benos-pixel-spinner--small`  | A 10px spinner, for buttons and inline text.          |
| `benos-pixel-spinner--large`  | A 30px spinner.                                       |
| `benos-pixel-spinner--accent` | Accent colour.                                        |

## Loading dots

Three square dots that blink one after the other, for short waits and typing indicators.

```sh
npx benos add pixel-loading-dots
```

**Basic.**

```html
<span class="benos-pixel-loading-dots" role="status" aria-label="Loading">
  <span class="benos-pixel-loading-dots__dot"></span>
  <span class="benos-pixel-loading-dots__dot"></span>
  <span class="benos-pixel-loading-dots__dot"></span>
</span>
```

**Accent, next to text.**

```html
<p>
  Connecting to server
  <span
    class="benos-pixel-loading-dots benos-pixel-loading-dots--accent"
    aria-hidden="true"
  >
    <span class="benos-pixel-loading-dots__dot"></span>
    <span class="benos-pixel-loading-dots__dot"></span>
    <span class="benos-pixel-loading-dots__dot"></span>
  </span>
</p>
```

| Class                              | What it does                                       |
| ---------------------------------- | -------------------------------------------------- |
| `benos-pixel-loading-dots`         | The row of dots. Takes exactly three dot children. |
| `benos-pixel-loading-dots__dot`    | One square dot.                                    |
| `benos-pixel-loading-dots--accent` | Accent colour.                                     |

## Skeleton

Grey placeholder blocks that stand in for text and images while content loads.

```sh
npx benos add pixel-skeleton
```

Also adds `pixel-card`, which its styles or its examples use.

**Text placeholder.**

```html
<div aria-hidden="true">
  <span class="benos-pixel-skeleton benos-pixel-skeleton--title"></span>
  <span class="benos-pixel-skeleton"></span>
  <span class="benos-pixel-skeleton"></span>
  <span class="benos-pixel-skeleton benos-pixel-skeleton--short"></span>
</div>
```

**Card placeholder.** Hide skeletons from screen readers and mark the loading region with aria-busy.

```html
<div class="benos-pixel-card" aria-busy="true">
  <div aria-hidden="true">
    <span class="benos-pixel-skeleton benos-pixel-skeleton--box"></span>
    <span class="benos-pixel-skeleton benos-pixel-skeleton--title"></span>
    <span class="benos-pixel-skeleton"></span>
  </div>
</div>
```

| Class                         | What it does                                                      |
| ----------------------------- | ----------------------------------------------------------------- |
| `benos-pixel-skeleton`        | A full-width line, 12px tall. Stacked skeletons space themselves. |
| `benos-pixel-skeleton--title` | A taller, shorter line for a heading.                             |
| `benos-pixel-skeleton--short` | A line 40% wide, for the last line of a paragraph.                |
| `benos-pixel-skeleton--box`   | A tall block for an image or a chart.                             |

## Meter

A chunky gauge on the standard meter element that changes colour when the value is low or high.

```sh
npx benos add pixel-meter
```

Also adds `pixel-input`, which its styles or its examples use.

**Good, middling and poor.** The browser picks the colour from the low, high and optimum attributes.

```html
<meter
  class="benos-pixel-meter"
  min="0"
  max="100"
  low="30"
  high="70"
  optimum="90"
  value="85"
  aria-label="Health"
>
  85 of 100
</meter>
<meter
  class="benos-pixel-meter"
  min="0"
  max="100"
  low="30"
  high="70"
  optimum="90"
  value="50"
  aria-label="Stamina"
>
  50 of 100
</meter>
<meter
  class="benos-pixel-meter"
  min="0"
  max="100"
  low="30"
  high="70"
  optimum="90"
  value="15"
  aria-label="Mana"
>
  15 of 100
</meter>
```

**Small, with a label.**

```html
<label class="benos-pixel-field">
  <span class="benos-pixel-label">Disk space used</span>
  <meter
    class="benos-pixel-meter benos-pixel-meter--small"
    min="0"
    max="100"
    low="60"
    high="85"
    optimum="0"
    value="92"
  >
    92%
  </meter>
</label>
```

| Class                      | What it does                                                        |
| -------------------------- | ------------------------------------------------------------------- |
| `benos-pixel-meter`        | Goes on a meter element. Set value, low, high and optimum as usual. |
| `benos-pixel-meter--small` | A thinner bar.                                                      |

## Empty state

A centred block with a title, a line of text and a button, for places with nothing in them yet.

```sh
npx benos add pixel-empty-state
```

Also adds `pixel-button`, `pixel-icon`, which its styles or its examples use.

**Basic.**

```html
<div class="benos-pixel-empty-state">
  <h3 class="benos-pixel-empty-state__title">No saved games</h3>
  <p class="benos-pixel-empty-state__text">
    Start a run and it will show up here.
  </p>
  <button
    class="benos-pixel-button benos-pixel-button--primary benos-pixel-button--small"
    type="button"
  >
    New game
  </button>
</div>
```

**With an icon.**

```html
<div class="benos-pixel-empty-state">
  <span class="benos-pixel-empty-state__icon"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M3 1h4v1h-4zM2 2h1v1h-1zM7 2h1v1h-1zM1 3h1v1h-1zM8 3h1v1h-1zM1 4h1v1h-1zM8 4h1v1h-1zM1 5h1v1h-1zM8 5h1v1h-1zM1 6h1v1h-1zM8 6h1v1h-1zM2 7h1v1h-1zM7 7h2v1h-2zM3 8h4v1h-4zM8 8h2v1h-2zM9 9h2v1h-2zM10 10h1v1h-1z"
      /></svg
  ></span>
  <h3 class="benos-pixel-empty-state__title">No items found</h3>
  <p class="benos-pixel-empty-state__text">
    Try a shorter search, or clear the filters.
  </p>
  <button class="benos-pixel-button benos-pixel-button--small" type="button">
    Clear filters
  </button>
</div>
```

| Class                            | What it does                            |
| -------------------------------- | --------------------------------------- |
| `benos-pixel-empty-state`        | The centred block with a dashed border. |
| `benos-pixel-empty-state__icon`  | An optional muted icon above the title. |
| `benos-pixel-empty-state__title` | The heading.                            |
| `benos-pixel-empty-state__text`  | Muted text under the heading.           |

## Callout

A note box with a label tab on its top edge, for tips, notes and warnings in longer text.

```sh
npx benos add pixel-callout
```

**Tip.**

```html
<div class="benos-pixel-callout benos-pixel-callout--tip">
  <span class="benos-pixel-callout__label">Tip</span>
  <p class="benos-pixel-callout__text">Hold jump to glide over the spikes.</p>
</div>
```

**Note and warning.**

```html
<div class="benos-pixel-callout">
  <span class="benos-pixel-callout__label">Note</span>
  <p class="benos-pixel-callout__text">
    Saves sync when you return to the menu.
  </p>
</div>
<div class="benos-pixel-callout benos-pixel-callout--warning">
  <span class="benos-pixel-callout__label">Warning</span>
  <p class="benos-pixel-callout__text">
    Hard mode cannot be turned off mid-run.
  </p>
</div>
```

| Class                          | What it does                                   |
| ------------------------------ | ---------------------------------------------- |
| `benos-pixel-callout`          | The note box. Leaves room above for the label. |
| `benos-pixel-callout__label`   | The tab on the top edge. Dark by default.      |
| `benos-pixel-callout__text`    | The note text.                                 |
| `benos-pixel-callout--tip`     | Green label.                                   |
| `benos-pixel-callout--warning` | Red label.                                     |

## Status dot

A small square indicator with a label, for showing whether a player or service is online.

```sh
npx benos add pixel-status-dot
```

**States.**

```html
<span class="benos-pixel-status-dot benos-pixel-status-dot--online"
  >Online</span
>
<span class="benos-pixel-status-dot benos-pixel-status-dot--away">Away</span>
<span class="benos-pixel-status-dot benos-pixel-status-dot--busy">Busy</span>
<span class="benos-pixel-status-dot benos-pixel-status-dot--offline"
  >Offline</span
>
```

**Blinking.** Keep the label, so the state does not depend on colour alone.

```html
<span
  class="benos-pixel-status-dot benos-pixel-status-dot--busy benos-pixel-status-dot--blink"
  >Recording</span
>
<span
  class="benos-pixel-status-dot benos-pixel-status-dot--online benos-pixel-status-dot--blink"
  >Server live</span
>
```

| Class                             | What it does                                                      |
| --------------------------------- | ----------------------------------------------------------------- |
| `benos-pixel-status-dot`          | The label with a square in front. The square is empty by default. |
| `benos-pixel-status-dot--online`  | Green square.                                                     |
| `benos-pixel-status-dot--away`    | Accent square.                                                    |
| `benos-pixel-status-dot--busy`    | Red square.                                                       |
| `benos-pixel-status-dot--offline` | Grey square.                                                      |
| `benos-pixel-status-dot--blink`   | Makes the square blink once a second.                             |

## Counter badge

A small count pinned to the corner of another element, such as an icon button.

```sh
npx benos add pixel-counter-badge
```

Also adds `pixel-button`, `pixel-icon`, which its styles or its examples use.

**On buttons.** The count is hidden from screen readers here because the button label already says it.

```html
<span class="benos-pixel-counter-badge">
  <button
    class="benos-pixel-button"
    type="button"
    aria-label="Favourites, 3 new"
  >
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
      />
    </svg>
  </button>
  <span class="benos-pixel-counter-badge__count" aria-hidden="true">3</span>
</span>
<span class="benos-pixel-counter-badge">
  <button class="benos-pixel-button" type="button" aria-label="Quests, 12 open">
    Quests
  </button>
  <span
    class="benos-pixel-counter-badge__count benos-pixel-counter-badge__count--danger"
    aria-hidden="true"
    >12</span
  >
</span>
```

**Dot only.**

```html
<span class="benos-pixel-counter-badge">
  <button
    class="benos-pixel-button"
    type="button"
    aria-label="Profile, new activity"
  >
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M4 1h4v1h-4zM3 2h6v1h-6zM3 3h6v1h-6zM3 4h6v1h-6zM4 5h4v1h-4zM2 7h8v1h-8zM1 8h10v1h-10zM1 9h10v1h-10zM1 10h10v1h-10z"
      />
    </svg>
  </button>
  <span
    class="benos-pixel-counter-badge__count benos-pixel-counter-badge__count--dot"
    aria-hidden="true"
  ></span>
</span>
```

| Class                                      | What it does                               |
| ------------------------------------------ | ------------------------------------------ |
| `benos-pixel-counter-badge`                | Wraps the target element and the count.    |
| `benos-pixel-counter-badge__count`         | The count, pinned to the top right corner. |
| `benos-pixel-counter-badge__count--danger` | Red instead of the accent colour.          |
| `benos-pixel-counter-badge__count--dot`    | A small empty square with no number.       |

## Loading bar

A bar with a block that marches across in steps, for work with no known length.

```sh
npx benos add pixel-loading-bar
```

**Basic.**

```html
<div
  class="benos-pixel-loading-bar"
  role="progressbar"
  aria-label="Loading level"
></div>
```

**Raised and green.**

```html
<div
  class="benos-pixel-loading-bar benos-pixel-loading-bar--raised benos-pixel-loading-bar--success"
  role="progressbar"
  aria-label="Syncing saves"
></div>
```

| Class                              | What it does                              |
| ---------------------------------- | ----------------------------------------- |
| `benos-pixel-loading-bar`          | The bar. Full width with an accent block. |
| `benos-pixel-loading-bar--success` | Green block.                              |
| `benos-pixel-loading-bar--raised`  | Adds the hard shadow.                     |

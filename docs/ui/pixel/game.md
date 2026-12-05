# Pixel set: game interface

16 pixel components. Each is a stylesheet plus markup to copy. See the [pixel set guide](../pixel.md) for how to add and restyle them.

- [Hearts](#hearts)
- [XP bar](#xp-bar)
- [Inventory](#inventory)
- [Item slot](#item-slot)
- [Hotbar](#hotbar)
- [Dialogue box](#dialogue-box)
- [Nameplate](#nameplate)
- [Score](#score)
- [Coin counter](#coin-counter)
- [Quest log](#quest-log)
- [Achievement](#achievement)
- [Level badge](#level-badge)
- [Cooldown](#cooldown)
- [Start menu](#start-menu)
- [D-pad](#d-pad)
- [Key hint](#key-hint)

## Hearts

A row of hearts for lives or health, with full and empty states.

```sh
npx benos add pixel-hearts
```

Also adds `pixel-icon`, which its styles or its examples use.

**Three of five.** The row is one image to screen readers, so put the count in its aria-label.

```html
<div class="benos-pixel-hearts" role="img" aria-label="3 of 5 lives">
  <span class="benos-pixel-hearts__heart"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
      /></svg
  ></span>
  <span class="benos-pixel-hearts__heart"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
      /></svg
  ></span>
  <span class="benos-pixel-hearts__heart"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
      /></svg
  ></span>
  <span class="benos-pixel-hearts__heart benos-pixel-hearts__heart--empty"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
      /></svg
  ></span>
  <span class="benos-pixel-hearts__heart benos-pixel-hearts__heart--empty"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
      /></svg
  ></span>
</div>
```

**Small.**

```html
<div
  class="benos-pixel-hearts benos-pixel-hearts--small"
  role="img"
  aria-label="2 of 3 lives"
>
  <span class="benos-pixel-hearts__heart"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
      /></svg
  ></span>
  <span class="benos-pixel-hearts__heart"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
      /></svg
  ></span>
  <span class="benos-pixel-hearts__heart benos-pixel-hearts__heart--empty"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
      /></svg
  ></span>
</div>
```

| Class                              | What it does                          |
| ---------------------------------- | ------------------------------------- |
| `benos-pixel-hearts`               | The row of hearts.                    |
| `benos-pixel-hearts__heart`        | One full heart. Wraps the heart icon. |
| `benos-pixel-hearts__heart--empty` | A lost heart, drawn in grey.          |
| `benos-pixel-hearts--small`        | Half-size hearts for tight spaces.    |

## XP bar

An experience bar with a level label and a points readout.

```sh
npx benos add pixel-xp-bar
```

**Level progress.** Set --value from 0 to 100 on the wrapper to size the fill.

```html
<div
  class="benos-pixel-xp-bar"
  style="--value: 64"
  role="progressbar"
  aria-label="Experience"
  aria-valuemin="0"
  aria-valuemax="500"
  aria-valuenow="320"
>
  <span class="benos-pixel-xp-bar__level">Lv 7</span>
  <span class="benos-pixel-xp-bar__track"
    ><span class="benos-pixel-xp-bar__fill"></span
  ></span>
  <span class="benos-pixel-xp-bar__text">320 / 500</span>
</div>
```

**Nearly there.**

```html
<div
  class="benos-pixel-xp-bar"
  style="--value: 96"
  role="progressbar"
  aria-label="Experience"
  aria-valuemin="0"
  aria-valuemax="1200"
  aria-valuenow="1152"
>
  <span class="benos-pixel-xp-bar__level">Lv 12</span>
  <span class="benos-pixel-xp-bar__track"
    ><span class="benos-pixel-xp-bar__fill"></span
  ></span>
  <span class="benos-pixel-xp-bar__text">1152 / 1200</span>
</div>
```

| Class                       | What it does                               |
| --------------------------- | ------------------------------------------ |
| `benos-pixel-xp-bar`        | The wrapper. Set --value (0 to 100) on it. |
| `benos-pixel-xp-bar__level` | The dark level label on the left.          |
| `benos-pixel-xp-bar__track` | The bordered bar.                          |
| `benos-pixel-xp-bar__fill`  | The blocky fill inside the track.          |
| `benos-pixel-xp-bar__text`  | The points readout under the bar.          |

## Inventory

A grid of square item slots. Slots can be filled, empty or selected.

```sh
npx benos add pixel-inventory
```

Also adds `pixel-icon`, which its styles or its examples use.

**Backpack.** Each slot is a button. Mark the chosen one with aria-pressed="true".

```html
<ul class="benos-pixel-inventory" aria-label="Backpack">
  <li>
    <button
      class="benos-pixel-inventory__slot"
      type="button"
      aria-label="Heart potion"
      aria-pressed="false"
    >
      <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
        />
      </svg>
    </button>
  </li>
  <li>
    <button
      class="benos-pixel-inventory__slot"
      type="button"
      aria-label="Lucky star"
      aria-pressed="true"
    >
      <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
        />
      </svg>
    </button>
  </li>
  <li>
    <button
      class="benos-pixel-inventory__slot"
      type="button"
      aria-label="Gold coin"
      aria-pressed="false"
    >
      <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M3 1h6v1h-6zM2 2h1v1h-1zM9 2h1v1h-1zM1 3h1v1h-1zM5 3h2v1h-2zM10 3h1v1h-1zM1 4h1v1h-1zM5 4h2v1h-2zM10 4h1v1h-1zM1 5h1v1h-1zM5 5h2v1h-2zM10 5h1v1h-1zM1 6h1v1h-1zM5 6h2v1h-2zM10 6h1v1h-1zM1 7h1v1h-1zM5 7h2v1h-2zM10 7h1v1h-1zM1 8h1v1h-1zM5 8h2v1h-2zM10 8h1v1h-1zM2 9h1v1h-1zM9 9h1v1h-1zM3 10h6v1h-6z"
        />
      </svg>
    </button>
  </li>
  <li>
    <button
      class="benos-pixel-inventory__slot benos-pixel-inventory__slot--empty"
      type="button"
      aria-label="Empty slot"
    ></button>
  </li>
  <li>
    <button
      class="benos-pixel-inventory__slot"
      type="button"
      aria-label="Magnifying glass"
      aria-pressed="false"
    >
      <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M3 1h4v1h-4zM2 2h1v1h-1zM7 2h1v1h-1zM1 3h1v1h-1zM8 3h1v1h-1zM1 4h1v1h-1zM8 4h1v1h-1zM1 5h1v1h-1zM8 5h1v1h-1zM1 6h1v1h-1zM8 6h1v1h-1zM2 7h1v1h-1zM7 7h2v1h-2zM3 8h4v1h-4zM8 8h2v1h-2zM9 9h2v1h-2zM10 10h1v1h-1z"
        />
      </svg>
    </button>
  </li>
  <li>
    <button
      class="benos-pixel-inventory__slot benos-pixel-inventory__slot--empty"
      type="button"
      aria-label="Empty slot"
    ></button>
  </li>
  <li>
    <button
      class="benos-pixel-inventory__slot benos-pixel-inventory__slot--empty"
      type="button"
      aria-label="Empty slot"
    ></button>
  </li>
  <li>
    <button
      class="benos-pixel-inventory__slot benos-pixel-inventory__slot--empty"
      type="button"
      aria-label="Empty slot"
    ></button>
  </li>
</ul>
```

**Three columns.** Set --bk-inventory-columns to change how many slots sit in a row.

```html
<ul
  class="benos-pixel-inventory"
  style="--benos-pixel-inventory-columns: 3"
  aria-label="Pouch"
>
  <li>
    <button
      class="benos-pixel-inventory__slot benos-pixel-inventory__slot--selected"
      type="button"
      aria-label="Gold coin"
    >
      <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M3 1h6v1h-6zM2 2h1v1h-1zM9 2h1v1h-1zM1 3h1v1h-1zM5 3h2v1h-2zM10 3h1v1h-1zM1 4h1v1h-1zM5 4h2v1h-2zM10 4h1v1h-1zM1 5h1v1h-1zM5 5h2v1h-2zM10 5h1v1h-1zM1 6h1v1h-1zM5 6h2v1h-2zM10 6h1v1h-1zM1 7h1v1h-1zM5 7h2v1h-2zM10 7h1v1h-1zM1 8h1v1h-1zM5 8h2v1h-2zM10 8h1v1h-1zM2 9h1v1h-1zM9 9h1v1h-1zM3 10h6v1h-6z"
        />
      </svg>
    </button>
  </li>
  <li>
    <button
      class="benos-pixel-inventory__slot"
      type="button"
      aria-label="House key"
    >
      <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M5 1h2v1h-2zM4 2h4v1h-4zM3 3h6v1h-6zM2 4h8v1h-8zM1 5h10v1h-10zM2 6h8v1h-8zM2 7h3v1h-3zM7 7h3v1h-3zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h3v1h-3zM7 9h3v1h-3zM2 10h3v1h-3zM7 10h3v1h-3z"
        />
      </svg>
    </button>
  </li>
  <li>
    <button
      class="benos-pixel-inventory__slot benos-pixel-inventory__slot--empty"
      type="button"
      aria-label="Empty slot"
    ></button>
  </li>
</ul>
```

| Class                                   | What it does                                                         |
| --------------------------------------- | -------------------------------------------------------------------- |
| `benos-pixel-inventory`                 | The grid. Four columns unless --bk-inventory-columns says otherwise. |
| `benos-pixel-inventory__slot`           | One square slot. Use a button so it can be picked.                   |
| `benos-pixel-inventory__slot--empty`    | A greyed slot with nothing in it.                                    |
| `benos-pixel-inventory__slot--selected` | Draws the accent ring. aria-pressed="true" does the same.            |

## Item slot

A single framed item with a quantity in the corner and border colours for rarity.

```sh
npx benos add pixel-item-slot
```

Also adds `pixel-icon`, which its styles or its examples use.

**Rarities.**

```html
<span class="benos-pixel-item-slot" role="img" aria-label="Heart potion, 3">
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
    />
  </svg>
  <span class="benos-pixel-item-slot__count">3</span>
</span>
<span
  class="benos-pixel-item-slot benos-pixel-item-slot--uncommon"
  role="img"
  aria-label="Gold coin, 12, uncommon"
>
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M3 1h6v1h-6zM2 2h1v1h-1zM9 2h1v1h-1zM1 3h1v1h-1zM5 3h2v1h-2zM10 3h1v1h-1zM1 4h1v1h-1zM5 4h2v1h-2zM10 4h1v1h-1zM1 5h1v1h-1zM5 5h2v1h-2zM10 5h1v1h-1zM1 6h1v1h-1zM5 6h2v1h-2zM10 6h1v1h-1zM1 7h1v1h-1zM5 7h2v1h-2zM10 7h1v1h-1zM1 8h1v1h-1zM5 8h2v1h-2zM10 8h1v1h-1zM2 9h1v1h-1zM9 9h1v1h-1zM3 10h6v1h-6z"
    />
  </svg>
  <span class="benos-pixel-item-slot__count">12</span>
</span>
<span
  class="benos-pixel-item-slot benos-pixel-item-slot--rare"
  role="img"
  aria-label="Lucky star, rare"
>
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
    />
  </svg>
</span>
```

**Cursed and empty.**

```html
<span
  class="benos-pixel-item-slot benos-pixel-item-slot--cursed"
  role="img"
  aria-label="Cursed lens, 1"
>
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M3 1h4v1h-4zM2 2h1v1h-1zM7 2h1v1h-1zM1 3h1v1h-1zM8 3h1v1h-1zM1 4h1v1h-1zM8 4h1v1h-1zM1 5h1v1h-1zM8 5h1v1h-1zM1 6h1v1h-1zM8 6h1v1h-1zM2 7h1v1h-1zM7 7h2v1h-2zM3 8h4v1h-4zM8 8h2v1h-2zM9 9h2v1h-2zM10 10h1v1h-1z"
    />
  </svg>
  <span class="benos-pixel-item-slot__count">1</span>
</span>
<span
  class="benos-pixel-item-slot benos-pixel-item-slot--empty"
  role="img"
  aria-label="Empty slot"
></span>
```

| Class                             | What it does                             |
| --------------------------------- | ---------------------------------------- |
| `benos-pixel-item-slot`           | The square frame around one item.        |
| `benos-pixel-item-slot__count`    | The quantity in the bottom right corner. |
| `benos-pixel-item-slot--uncommon` | Green border and shadow.                 |
| `benos-pixel-item-slot--rare`     | Accent border and shadow.                |
| `benos-pixel-item-slot--cursed`   | Red border and shadow.                   |
| `benos-pixel-item-slot--empty`    | A flat grey slot with no item.           |

## Hotbar

A row of numbered quick slots with one active, for tools or abilities.

```sh
npx benos add pixel-hotbar
```

Also adds `pixel-icon`, which its styles or its examples use.

**Five slots.** Mark the slot in use with aria-pressed="true".

```html
<div class="benos-pixel-hotbar" role="toolbar" aria-label="Quick slots">
  <button
    class="benos-pixel-hotbar__slot"
    type="button"
    aria-label="Slot 1, heart potion"
    aria-pressed="false"
  >
    <span class="benos-pixel-hotbar__key">1</span
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
      />
    </svg>
  </button>
  <button
    class="benos-pixel-hotbar__slot"
    type="button"
    aria-label="Slot 2, lucky star"
    aria-pressed="true"
  >
    <span class="benos-pixel-hotbar__key">2</span
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      />
    </svg>
  </button>
  <button
    class="benos-pixel-hotbar__slot"
    type="button"
    aria-label="Slot 3, magnifying glass"
    aria-pressed="false"
  >
    <span class="benos-pixel-hotbar__key">3</span
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M3 1h4v1h-4zM2 2h1v1h-1zM7 2h1v1h-1zM1 3h1v1h-1zM8 3h1v1h-1zM1 4h1v1h-1zM8 4h1v1h-1zM1 5h1v1h-1zM8 5h1v1h-1zM1 6h1v1h-1zM8 6h1v1h-1zM2 7h1v1h-1zM7 7h2v1h-2zM3 8h4v1h-4zM8 8h2v1h-2zM9 9h2v1h-2zM10 10h1v1h-1z"
      />
    </svg>
  </button>
  <button
    class="benos-pixel-hotbar__slot"
    type="button"
    aria-label="Slot 4, empty"
    aria-pressed="false"
  >
    <span class="benos-pixel-hotbar__key">4</span>
  </button>
  <button
    class="benos-pixel-hotbar__slot"
    type="button"
    aria-label="Slot 5, empty"
    aria-pressed="false"
  >
    <span class="benos-pixel-hotbar__key">5</span>
  </button>
</div>
```

| Class                              | What it does                                              |
| ---------------------------------- | --------------------------------------------------------- |
| `benos-pixel-hotbar`               | The row of slots.                                         |
| `benos-pixel-hotbar__slot`         | One slot. Use a button.                                   |
| `benos-pixel-hotbar__key`          | The small number in the corner of a slot.                 |
| `benos-pixel-hotbar__slot--active` | Draws the accent ring. aria-pressed="true" does the same. |

## Dialogue box

An RPG text box with a speaker name tab and a blinking arrow for the next line.

```sh
npx benos add pixel-dialogue-box
```

Also adds `pixel-icon`, which its styles or its examples use.

**A line of dialogue.**

```html
<div class="benos-pixel-dialogue-box">
  <span class="benos-pixel-dialogue-box__name">Old wizard</span>
  <div class="benos-pixel-dialogue-box__body">
    <p class="benos-pixel-dialogue-box__text">
      It is dangerous to deploy alone. Take this.
    </p>
    <span class="benos-pixel-dialogue-box__next" aria-hidden="true"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M4 1h4v1h-4zM4 2h4v1h-4zM4 3h4v1h-4zM4 4h4v1h-4zM4 5h4v1h-4zM1 6h10v1h-10zM2 7h8v1h-8zM3 8h6v1h-6zM4 9h4v1h-4zM5 10h2v1h-2z"
        /></svg
    ></span>
  </div>
</div>
```

**Without a speaker.** Leave out the name tab for narration.

```html
<div class="benos-pixel-dialogue-box">
  <div class="benos-pixel-dialogue-box__body">
    <p class="benos-pixel-dialogue-box__text">
      You found a rusty key. It hums faintly.
    </p>
    <span class="benos-pixel-dialogue-box__next" aria-hidden="true"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M4 1h4v1h-4zM4 2h4v1h-4zM4 3h4v1h-4zM4 4h4v1h-4zM4 5h4v1h-4zM1 6h10v1h-10zM2 7h8v1h-8zM3 8h6v1h-6zM4 9h4v1h-4zM5 10h2v1h-2z"
        /></svg
    ></span>
  </div>
</div>
```

| Class                            | What it does                                   |
| -------------------------------- | ---------------------------------------------- |
| `benos-pixel-dialogue-box`       | The wrapper around the name tab and the box.   |
| `benos-pixel-dialogue-box__name` | The speaker name tab on the top edge.          |
| `benos-pixel-dialogue-box__body` | The bordered box that holds the text.          |
| `benos-pixel-dialogue-box__text` | The line being spoken.                         |
| `benos-pixel-dialogue-box__next` | The blinking arrow in the bottom right corner. |

## Nameplate

A compact plate with a character name, a level and a thin health bar.

```sh
npx benos add pixel-nameplate
```

**Player and enemy.** Set --value from 0 to 100 on the health bar.

```html
<div class="benos-pixel-nameplate">
  <span class="benos-pixel-nameplate__name">Pixel knight</span>
  <span class="benos-pixel-nameplate__level">Lv 12</span>
  <span
    class="benos-pixel-nameplate__health"
    style="--value: 72"
    role="img"
    aria-label="Health 72%"
  ></span>
</div>
<div class="benos-pixel-nameplate benos-pixel-nameplate--enemy">
  <span class="benos-pixel-nameplate__name">Bug swarm</span>
  <span class="benos-pixel-nameplate__level">Lv 9</span>
  <span
    class="benos-pixel-nameplate__health"
    style="--value: 35"
    role="img"
    aria-label="Health 35%"
  ></span>
</div>
```

| Class                           | What it does                                       |
| ------------------------------- | -------------------------------------------------- |
| `benos-pixel-nameplate`         | The plate.                                         |
| `benos-pixel-nameplate__name`   | The character name.                                |
| `benos-pixel-nameplate__level`  | The level, in small muted text.                    |
| `benos-pixel-nameplate__health` | The thin health bar. Set --value (0 to 100) on it. |
| `benos-pixel-nameplate--enemy`  | Red name and red health, for hostile characters.   |

## Score

A labelled score readout with large monospace digits.

```sh
npx benos add pixel-score
```

**Light and dark.**

```html
<div class="benos-pixel-score">
  <span class="benos-pixel-score__label">Score</span>
  <span class="benos-pixel-score__value">004250</span>
</div>
<div class="benos-pixel-score benos-pixel-score--dark">
  <span class="benos-pixel-score__label">High score</span>
  <span class="benos-pixel-score__value">128900</span>
</div>
```

| Class                      | What it does                                               |
| -------------------------- | ---------------------------------------------------------- |
| `benos-pixel-score`        | The framed readout.                                        |
| `benos-pixel-score__label` | The small label above the digits.                          |
| `benos-pixel-score__value` | The digits. They keep an even width as the number changes. |
| `benos-pixel-score--dark`  | Light digits on a dark panel.                              |

## Coin counter

A coin icon next to a count, for currency in a header or a shop.

```sh
npx benos add pixel-coin-counter
```

Also adds `pixel-icon`, which its styles or its examples use.

**Sizes.**

```html
<span class="benos-pixel-coin-counter" role="img" aria-label="1,250 coins">
  <span class="benos-pixel-coin-counter__icon"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M3 1h6v1h-6zM2 2h1v1h-1zM9 2h1v1h-1zM1 3h1v1h-1zM5 3h2v1h-2zM10 3h1v1h-1zM1 4h1v1h-1zM5 4h2v1h-2zM10 4h1v1h-1zM1 5h1v1h-1zM5 5h2v1h-2zM10 5h1v1h-1zM1 6h1v1h-1zM5 6h2v1h-2zM10 6h1v1h-1zM1 7h1v1h-1zM5 7h2v1h-2zM10 7h1v1h-1zM1 8h1v1h-1zM5 8h2v1h-2zM10 8h1v1h-1zM2 9h1v1h-1zM9 9h1v1h-1zM3 10h6v1h-6z"
      /></svg
  ></span>
  <span class="benos-pixel-coin-counter__count">1,250</span>
</span>
<span
  class="benos-pixel-coin-counter benos-pixel-coin-counter--large"
  role="img"
  aria-label="48 coins"
>
  <span class="benos-pixel-coin-counter__icon"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M3 1h6v1h-6zM2 2h1v1h-1zM9 2h1v1h-1zM1 3h1v1h-1zM5 3h2v1h-2zM10 3h1v1h-1zM1 4h1v1h-1zM5 4h2v1h-2zM10 4h1v1h-1zM1 5h1v1h-1zM5 5h2v1h-2zM10 5h1v1h-1zM1 6h1v1h-1zM5 6h2v1h-2zM10 6h1v1h-1zM1 7h1v1h-1zM5 7h2v1h-2zM10 7h1v1h-1zM1 8h1v1h-1zM5 8h2v1h-2zM10 8h1v1h-1zM2 9h1v1h-1zM9 9h1v1h-1zM3 10h6v1h-6z"
      /></svg
  ></span>
  <span class="benos-pixel-coin-counter__count">48</span>
</span>
```

**Plain.** Without the frame it sits inside a card or a bar.

```html
<span
  class="benos-pixel-coin-counter benos-pixel-coin-counter--plain"
  role="img"
  aria-label="300 coins"
>
  <span class="benos-pixel-coin-counter__icon"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M3 1h6v1h-6zM2 2h1v1h-1zM9 2h1v1h-1zM1 3h1v1h-1zM5 3h2v1h-2zM10 3h1v1h-1zM1 4h1v1h-1zM5 4h2v1h-2zM10 4h1v1h-1zM1 5h1v1h-1zM5 5h2v1h-2zM10 5h1v1h-1zM1 6h1v1h-1zM5 6h2v1h-2zM10 6h1v1h-1zM1 7h1v1h-1zM5 7h2v1h-2zM10 7h1v1h-1zM1 8h1v1h-1zM5 8h2v1h-2zM10 8h1v1h-1zM2 9h1v1h-1zM9 9h1v1h-1zM3 10h6v1h-6z"
      /></svg
  ></span>
  <span class="benos-pixel-coin-counter__count">300</span>
</span>
```

| Class                             | What it does                        |
| --------------------------------- | ----------------------------------- |
| `benos-pixel-coin-counter`        | The framed counter.                 |
| `benos-pixel-coin-counter__icon`  | Wraps the coin icon and colours it. |
| `benos-pixel-coin-counter__count` | The number.                         |
| `benos-pixel-coin-counter--large` | Bigger icon and digits.             |
| `benos-pixel-coin-counter--plain` | No border, fill or shadow.          |

## Quest log

A list of quests with box markers that show which are done and which is active.

```sh
npx benos add pixel-quest-log
```

Also adds `pixel-icon`, which its styles or its examples use.

**Quests.**

```html
<section class="benos-pixel-quest-log" aria-labelledby="demo-quest-log-heading">
  <h3 class="benos-pixel-quest-log__heading" id="demo-quest-log-heading">
    Quests
  </h3>
  <ul class="benos-pixel-quest-log__list">
    <li class="benos-pixel-quest-log__item benos-pixel-quest-log__item--done">
      <span class="benos-pixel-quest-log__marker" aria-hidden="true"
        ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M10 2h2v1h-2zM9 3h2v1h-2zM8 4h2v1h-2zM7 5h2v1h-2zM0 6h2v1h-2zM6 6h2v1h-2zM1 7h2v1h-2zM5 7h2v1h-2zM2 8h4v1h-4zM3 9h2v1h-2z"
          /></svg
      ></span>
      <span class="benos-pixel-quest-log__name">Fix the build</span>
      <span class="benos-pixel-quest-log__meta">Done</span>
    </li>
    <li class="benos-pixel-quest-log__item benos-pixel-quest-log__item--active">
      <span class="benos-pixel-quest-log__marker" aria-hidden="true"></span>
      <span class="benos-pixel-quest-log__name">Find the semicolon</span>
      <span class="benos-pixel-quest-log__meta">Active</span>
    </li>
    <li class="benos-pixel-quest-log__item">
      <span class="benos-pixel-quest-log__marker" aria-hidden="true"></span>
      <span class="benos-pixel-quest-log__name">Ship on Friday</span>
    </li>
  </ul>
</section>
```

| Class                                 | What it does                                                       |
| ------------------------------------- | ------------------------------------------------------------------ |
| `benos-pixel-quest-log`               | The framed panel.                                                  |
| `benos-pixel-quest-log__heading`      | The dark title bar.                                                |
| `benos-pixel-quest-log__list`         | The list of quests.                                                |
| `benos-pixel-quest-log__item`         | One quest row.                                                     |
| `benos-pixel-quest-log__item--done`   | Green marker and struck-through name.                              |
| `benos-pixel-quest-log__item--active` | Tinted row with a filled accent marker.                            |
| `benos-pixel-quest-log__marker`       | The box at the start of a row. Put the check icon in it when done. |
| `benos-pixel-quest-log__name`         | The quest name.                                                    |
| `benos-pixel-quest-log__meta`         | Small status text at the end of a row.                             |

## Achievement

An "achievement unlocked" toast with an icon tile, a small label and a title.

```sh
npx benos add pixel-achievement
```

Also adds `pixel-icon`, which its styles or its examples use.

**Unlocked.**

```html
<div class="benos-pixel-achievement" role="status">
  <span class="benos-pixel-achievement__icon" aria-hidden="true"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      /></svg
  ></span>
  <span class="benos-pixel-achievement__body">
    <span class="benos-pixel-achievement__label">Achievement unlocked</span>
    <span class="benos-pixel-achievement__title">First commit</span>
  </span>
</div>
```

**Green tile.**

```html
<div
  class="benos-pixel-achievement benos-pixel-achievement--success"
  role="status"
>
  <span class="benos-pixel-achievement__icon" aria-hidden="true"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M10 2h2v1h-2zM9 3h2v1h-2zM8 4h2v1h-2zM7 5h2v1h-2zM0 6h2v1h-2zM6 6h2v1h-2zM1 7h2v1h-2zM5 7h2v1h-2zM2 8h4v1h-4zM3 9h2v1h-2z"
      /></svg
  ></span>
  <span class="benos-pixel-achievement__body">
    <span class="benos-pixel-achievement__label">Quest complete</span>
    <span class="benos-pixel-achievement__title">Zero open bugs</span>
  </span>
</div>
```

| Class                              | What it does                     |
| ---------------------------------- | -------------------------------- |
| `benos-pixel-achievement`          | The toast.                       |
| `benos-pixel-achievement__icon`    | The square icon tile.            |
| `benos-pixel-achievement__body`    | Stacks the label over the title. |
| `benos-pixel-achievement__label`   | The small line above the title.  |
| `benos-pixel-achievement__title`   | The name of the achievement.     |
| `benos-pixel-achievement--success` | Green icon tile.                 |

## Level badge

A square emblem that shows a level number under a small "LV" label.

```sh
npx benos add pixel-level-badge
```

**Colours.**

```html
<span class="benos-pixel-level-badge" role="img" aria-label="Level 7">
  <span class="benos-pixel-level-badge__label">Lv</span>
  <span class="benos-pixel-level-badge__number">7</span>
</span>
<span
  class="benos-pixel-level-badge benos-pixel-level-badge--accent"
  role="img"
  aria-label="Level 12"
>
  <span class="benos-pixel-level-badge__label">Lv</span>
  <span class="benos-pixel-level-badge__number">12</span>
</span>
<span
  class="benos-pixel-level-badge benos-pixel-level-badge--dark"
  role="img"
  aria-label="Level 99"
>
  <span class="benos-pixel-level-badge__label">Lv</span>
  <span class="benos-pixel-level-badge__number">99</span>
</span>
```

| Class                             | What it does                           |
| --------------------------------- | -------------------------------------- |
| `benos-pixel-level-badge`         | The square emblem with a double frame. |
| `benos-pixel-level-badge__label`  | The small "LV" text.                   |
| `benos-pixel-level-badge__number` | The level number.                      |
| `benos-pixel-level-badge--accent` | Accent fill.                           |
| `benos-pixel-level-badge--dark`   | Dark fill with light text.             |

## Cooldown

An ability slot with a dark overlay and a seconds number while it recharges.

```sh
npx benos add pixel-cooldown
```

Also adds `pixel-icon`, which its styles or its examples use.

**Recharging and ready.** Set --value from 0 to 100 to the share of the cooldown still left.

```html
<button
  class="benos-pixel-cooldown"
  type="button"
  style="--value: 75"
  aria-label="Heal, ready in 6 seconds"
  disabled
>
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
    />
  </svg>
  <span class="benos-pixel-cooldown__time">6</span>
</button>
<button
  class="benos-pixel-cooldown"
  type="button"
  style="--value: 30"
  aria-label="Star strike, ready in 2 seconds"
  disabled
>
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
    />
  </svg>
  <span class="benos-pixel-cooldown__time">2</span>
</button>
<button
  class="benos-pixel-cooldown benos-pixel-cooldown--ready"
  type="button"
  aria-label="Dash, ready"
>
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M6 1h1v1h-1zM6 2h2v1h-2zM6 3h3v1h-3zM1 4h9v1h-9zM1 5h10v1h-10zM1 6h10v1h-10zM1 7h9v1h-9zM6 8h3v1h-3zM6 9h2v1h-2zM6 10h1v1h-1z"
    />
  </svg>
</button>
```

| Class                         | What it does                                                     |
| ----------------------------- | ---------------------------------------------------------------- |
| `benos-pixel-cooldown`        | The ability slot. Set --value (0 to 100) for the overlay height. |
| `benos-pixel-cooldown__time`  | The seconds left, on a dark chip in the middle.                  |
| `benos-pixel-cooldown--ready` | Accent border and shadow for an ability that can be used.        |

## Start menu

A vertical title-screen menu. A pointer arrow marks the hovered or focused item.

```sh
npx benos add pixel-start-menu
```

**Title screen.**

```html
<ul class="benos-pixel-start-menu" aria-label="Main menu">
  <li>
    <button
      class="benos-pixel-start-menu__item benos-pixel-start-menu__item--selected"
      type="button"
    >
      New game
    </button>
  </li>
  <li>
    <button class="benos-pixel-start-menu__item" type="button">Continue</button>
  </li>
  <li>
    <button class="benos-pixel-start-menu__item" type="button">Options</button>
  </li>
  <li>
    <button class="benos-pixel-start-menu__item" type="button" disabled>
      Online play
    </button>
  </li>
</ul>
```

**With links.** The item class works on links as well as buttons.

```html
<ul class="benos-pixel-start-menu" aria-label="Pause menu">
  <li><a class="benos-pixel-start-menu__item" href="#">Resume</a></li>
  <li><a class="benos-pixel-start-menu__item" href="#">Save game</a></li>
  <li><a class="benos-pixel-start-menu__item" href="#">Quit to title</a></li>
</ul>
```

| Class                                    | What it does                                           |
| ---------------------------------------- | ------------------------------------------------------ |
| `benos-pixel-start-menu`                 | The list of menu items.                                |
| `benos-pixel-start-menu__item`           | One item. The arrow shows on hover and keyboard focus. |
| `benos-pixel-start-menu__item--selected` | Keeps the arrow showing, for the default choice.       |

## D-pad

Four direction buttons in a plus shape around a centre block, for on-screen controls.

```sh
npx benos add pixel-d-pad
```

Also adds `pixel-icon`, which its styles or its examples use.

**Direction pad.** Keep the centre block first in the markup so the buttons cover its shadow.

```html
<div class="benos-pixel-d-pad" role="group" aria-label="Direction pad">
  <span class="benos-pixel-d-pad__centre"></span>
  <button
    class="benos-pixel-d-pad__button benos-pixel-d-pad__button--up"
    type="button"
    aria-label="Up"
  >
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM4 2h4v1h-4zM3 3h6v1h-6zM2 4h8v1h-8zM1 5h10v1h-10zM4 6h4v1h-4zM4 7h4v1h-4zM4 8h4v1h-4zM4 9h4v1h-4zM4 10h4v1h-4z"
      />
    </svg>
  </button>
  <button
    class="benos-pixel-d-pad__button benos-pixel-d-pad__button--left"
    type="button"
    aria-label="Left"
  >
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h1v1h-1zM4 2h2v1h-2zM3 3h3v1h-3zM2 4h9v1h-9zM1 5h10v1h-10zM1 6h10v1h-10zM2 7h9v1h-9zM3 8h3v1h-3zM4 9h2v1h-2zM5 10h1v1h-1z"
      />
    </svg>
  </button>
  <button
    class="benos-pixel-d-pad__button benos-pixel-d-pad__button--right"
    type="button"
    aria-label="Right"
  >
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M6 1h1v1h-1zM6 2h2v1h-2zM6 3h3v1h-3zM1 4h9v1h-9zM1 5h10v1h-10zM1 6h10v1h-10zM1 7h9v1h-9zM6 8h3v1h-3zM6 9h2v1h-2zM6 10h1v1h-1z"
      />
    </svg>
  </button>
  <button
    class="benos-pixel-d-pad__button benos-pixel-d-pad__button--down"
    type="button"
    aria-label="Down"
  >
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M4 1h4v1h-4zM4 2h4v1h-4zM4 3h4v1h-4zM4 4h4v1h-4zM4 5h4v1h-4zM1 6h10v1h-10zM2 7h8v1h-8zM3 8h6v1h-6zM4 9h4v1h-4zM5 10h2v1h-2z"
      />
    </svg>
  </button>
</div>
```

| Class                              | What it does                                              |
| ---------------------------------- | --------------------------------------------------------- |
| `benos-pixel-d-pad`                | The three by three grid.                                  |
| `benos-pixel-d-pad__centre`        | The solid block in the middle.                            |
| `benos-pixel-d-pad__button`        | A direction button. Add one of the four position classes. |
| `benos-pixel-d-pad__button--up`    | Places the button on the top arm.                         |
| `benos-pixel-d-pad__button--left`  | Places the button on the left arm.                        |
| `benos-pixel-d-pad__button--right` | Places the button on the right arm.                       |
| `benos-pixel-d-pad__button--down`  | Places the button on the bottom arm.                      |

## Key hint

A short control hint that pairs a key cap with an action, like "Press A to jump".

```sh
npx benos add pixel-key-hint
```

**Controls.**

```html
<span class="benos-pixel-key-hint">
  Press <kbd class="benos-pixel-key-hint__key">A</kbd> to
  <span class="benos-pixel-key-hint__label">jump</span>
</span>
<span class="benos-pixel-key-hint">
  <kbd class="benos-pixel-key-hint__key">Esc</kbd>
  <span class="benos-pixel-key-hint__label">Pause</span>
</span>
```

**Muted, with two keys.**

```html
<span class="benos-pixel-key-hint benos-pixel-key-hint--muted">
  Hold <kbd class="benos-pixel-key-hint__key">Shift</kbd> +
  <kbd class="benos-pixel-key-hint__key">X</kbd> to
  <span class="benos-pixel-key-hint__label">dash</span>
</span>
```

| Class                         | What it does                                            |
| ----------------------------- | ------------------------------------------------------- |
| `benos-pixel-key-hint`        | The hint. Lines the key cap up with the text.           |
| `benos-pixel-key-hint__key`   | The key cap. Use it on a kbd element.                   |
| `benos-pixel-key-hint__label` | The action name, in the display font.                   |
| `benos-pixel-key-hint--muted` | Grey text for hints that should stay in the background. |

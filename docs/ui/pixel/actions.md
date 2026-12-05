# Pixel set: actions

9 pixel components. Each is a stylesheet plus markup to copy. See the [pixel set guide](../pixel.md) for how to add and restyle them.

- [Icon button](#icon-button)
- [Button group](#button-group)
- [Split button](#split-button)
- [Floating action button](#floating-action-button)
- [Link](#link)
- [Chip](#chip)
- [Close button](#close-button)
- [Toggle button](#toggle-button)
- [Pill button](#pill-button)

## Icon button

A square button that holds only an icon. Use it for common actions in tight spaces.

```sh
npx benos add pixel-icon-button
```

Also adds `pixel-button`, `pixel-icon`, which its styles or its examples use.

**Variants.** There is no visible text, so every icon button needs an aria-label.

```html
<button class="benos-pixel-icon-button" aria-label="Search">
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M3 1h4v1h-4zM2 2h1v1h-1zM7 2h1v1h-1zM1 3h1v1h-1zM8 3h1v1h-1zM1 4h1v1h-1zM8 4h1v1h-1zM1 5h1v1h-1zM8 5h1v1h-1zM1 6h1v1h-1zM8 6h1v1h-1zM2 7h1v1h-1zM7 7h2v1h-2zM3 8h4v1h-4zM8 8h2v1h-2zM9 9h2v1h-2zM10 10h1v1h-1z"
    />
  </svg>
</button>
<button class="benos-pixel-icon-button" aria-label="Add to favourites">
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
    />
  </svg>
</button>
<button
  class="benos-pixel-icon-button benos-pixel-icon-button--accent"
  aria-label="New item"
>
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M5 1h2v1h-2zM5 2h2v1h-2zM5 3h2v1h-2zM5 4h2v1h-2zM1 5h10v1h-10zM1 6h10v1h-10zM5 7h2v1h-2zM5 8h2v1h-2zM5 9h2v1h-2zM5 10h2v1h-2z"
    />
  </svg>
</button>
```

**Small.**

```html
<button
  class="benos-pixel-icon-button benos-pixel-icon-button--small"
  aria-label="Previous level"
>
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M5 1h1v1h-1zM4 2h2v1h-2zM3 3h3v1h-3zM2 4h9v1h-9zM1 5h10v1h-10zM1 6h10v1h-10zM2 7h9v1h-9zM3 8h3v1h-3zM4 9h2v1h-2zM5 10h1v1h-1z"
    />
  </svg>
</button>
<button
  class="benos-pixel-icon-button benos-pixel-icon-button--small"
  aria-label="Next level"
>
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M6 1h1v1h-1zM6 2h2v1h-2zM6 3h3v1h-3zM1 4h9v1h-9zM1 5h10v1h-10zM1 6h10v1h-10zM1 7h9v1h-9zM6 8h3v1h-3zM6 9h2v1h-2zM6 10h1v1h-1z"
    />
  </svg>
</button>
<button
  class="benos-pixel-icon-button benos-pixel-icon-button--small benos-pixel-icon-button--accent"
  aria-label="Download save"
>
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M5 1h2v1h-2zM5 2h2v1h-2zM5 3h2v1h-2zM5 4h2v1h-2zM2 5h8v1h-8zM3 6h6v1h-6zM4 7h4v1h-4zM5 8h2v1h-2zM1 10h10v1h-10z"
    />
  </svg>
</button>
```

**Disabled.**

```html
<button class="benos-pixel-icon-button" aria-label="Open menu" disabled>
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M1 2h10v1h-10zM1 3h10v1h-10zM1 5h10v1h-10zM1 6h10v1h-10zM1 8h10v1h-10zM1 9h10v1h-10z"
    />
  </svg>
</button>
```

| Class                             | What it does                               |
| --------------------------------- | ------------------------------------------ |
| `benos-pixel-icon-button`         | The base square button, 36px on each side. |
| `benos-pixel-icon-button--accent` | Accent colour, for the main action.        |
| `benos-pixel-icon-button--small`  | A 28px button with a smaller icon.         |

## Button group

Several buttons joined edge to edge, for a set of related actions or views.

```sh
npx benos add pixel-button-group
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.**

```html
<div class="benos-pixel-button-group" role="group" aria-label="Game speed">
  <button class="benos-pixel-button-group__item">Slow</button>
  <button
    class="benos-pixel-button-group__item benos-pixel-button-group__item--active"
    aria-pressed="true"
  >
    Normal
  </button>
  <button class="benos-pixel-button-group__item">Fast</button>
</div>
```

**With icons.**

```html
<div class="benos-pixel-button-group" role="group" aria-label="Zoom">
  <button class="benos-pixel-button-group__item" aria-label="Zoom out">
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M1 5h10v1h-10zM1 6h10v1h-10z" />
    </svg>
  </button>
  <button class="benos-pixel-button-group__item">100%</button>
  <button class="benos-pixel-button-group__item" aria-label="Zoom in">
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM5 3h2v1h-2zM5 4h2v1h-2zM1 5h10v1h-10zM1 6h10v1h-10zM5 7h2v1h-2zM5 8h2v1h-2zM5 9h2v1h-2zM5 10h2v1h-2z"
      />
    </svg>
  </button>
</div>
```

| Class                                    | What it does                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------ |
| `benos-pixel-button-group`               | The wrapper. Lays the items out in a row and draws one shadow for all of them. |
| `benos-pixel-button-group__item`         | One button in the group. Shares a border with its neighbours.                  |
| `benos-pixel-button-group__item--active` | Marks the item that is currently chosen.                                       |

## Split button

A main action joined to an arrow that opens a short menu of related actions.

```sh
npx benos add pixel-split-button
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.** The menu is a details element, so it opens and closes without a script.

```html
<div class="benos-pixel-split-button">
  <button class="benos-pixel-split-button__main">Save game</button>
  <details class="benos-pixel-split-button__menu">
    <summary
      class="benos-pixel-split-button__toggle"
      aria-label="More save options"
    >
      <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M4 1h4v1h-4zM4 2h4v1h-4zM4 3h4v1h-4zM4 4h4v1h-4zM4 5h4v1h-4zM1 6h10v1h-10zM2 7h8v1h-8zM3 8h6v1h-6zM4 9h4v1h-4zM5 10h2v1h-2z"
        />
      </svg>
    </summary>
    <ul class="benos-pixel-split-button__list">
      <li>
        <button class="benos-pixel-split-button__item">Save as new slot</button>
      </li>
      <li>
        <button class="benos-pixel-split-button__item">Save and quit</button>
      </li>
      <li>
        <a class="benos-pixel-split-button__item" href="#">Export save</a>
      </li>
    </ul>
  </details>
</div>
```

| Class                              | What it does                                                    |
| ---------------------------------- | --------------------------------------------------------------- |
| `benos-pixel-split-button`         | The wrapper. Joins the two parts and draws one shadow for both. |
| `benos-pixel-split-button__main`   | The main action button.                                         |
| `benos-pixel-split-button__menu`   | The details element that holds the arrow and the menu.          |
| `benos-pixel-split-button__toggle` | The arrow. Put it on the summary element.                       |
| `benos-pixel-split-button__list`   | The menu panel, shown below the button while open.              |
| `benos-pixel-split-button__item`   | One row in the menu. Works on buttons and links.                |

## Floating action button

A large square button for the one main action on a screen, usually pinned to a corner.

```sh
npx benos add pixel-fab
```

Also adds `pixel-icon`, which its styles or its examples use.

**In a corner.** The corner variant is positioned against the nearest positioned parent.

```html
<div class="benos-pixel-fab__frame">
  Inventory: 3 of 20 slots used
  <button class="benos-pixel-fab benos-pixel-fab--corner" aria-label="Add item">
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM5 3h2v1h-2zM5 4h2v1h-2zM1 5h10v1h-10zM1 6h10v1h-10zM5 7h2v1h-2zM5 8h2v1h-2zM5 9h2v1h-2zM5 10h2v1h-2z"
      />
    </svg>
  </button>
</div>
```

**Variants.**

```html
<button class="benos-pixel-fab" aria-label="New quest">
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M5 1h2v1h-2zM5 2h2v1h-2zM5 3h2v1h-2zM5 4h2v1h-2zM1 5h10v1h-10zM1 6h10v1h-10zM5 7h2v1h-2zM5 8h2v1h-2zM5 9h2v1h-2zM5 10h2v1h-2z"
    />
  </svg>
</button>
<button class="benos-pixel-fab benos-pixel-fab--plain" aria-label="Back to top">
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M5 1h2v1h-2zM4 2h4v1h-4zM3 3h6v1h-6zM2 4h8v1h-8zM1 5h10v1h-10zM4 6h4v1h-4zM4 7h4v1h-4zM4 8h4v1h-4zM4 9h4v1h-4zM4 10h4v1h-4z"
    />
  </svg>
</button>
```

| Class                     | What it does                                                  |
| ------------------------- | ------------------------------------------------------------- |
| `benos-pixel-fab`         | The base button, 56px on each side, in the accent colour.     |
| `benos-pixel-fab--plain`  | White fill, for a second, quieter button.                     |
| `benos-pixel-fab--corner` | Pins the button to the bottom right of its positioned parent. |
| `benos-pixel-fab__frame`  | A positioned box that a cornered button can sit inside.       |

## Link

A text link with a solid pixel underline that gets thicker on hover.

```sh
npx benos add pixel-link
```

Also adds `pixel-icon`, which its styles or its examples use.

**Variants.**

```html
<p><a class="benos-pixel-link" href="#">Read the patch notes</a></p>
<p>
  <a class="benos-pixel-link benos-pixel-link--muted" href="#"
    >Reset progress</a
  >
</p>
<p>
  <a class="benos-pixel-link" href="#"
    >Next level<svg
      class="benos-pixel-icon benos-pixel-link__arrow"
      viewBox="0 0 12 12"
      aria-hidden="true"
    >
      <path
        d="M6 1h1v1h-1zM6 2h2v1h-2zM6 3h3v1h-3zM1 4h9v1h-9zM1 5h10v1h-10zM1 6h10v1h-10zM1 7h9v1h-9zM6 8h3v1h-3zM6 9h2v1h-2zM6 10h1v1h-1z"
      /></svg
  ></a>
</p>
```

**In a sentence.**

```html
<p>
  Stuck on the boss? Check the
  <a class="benos-pixel-link" href="#">strategy guide</a> or
  <a class="benos-pixel-link" href="#">ask the forum</a>.
</p>
```

| Class                     | What it does                                                           |
| ------------------------- | ---------------------------------------------------------------------- |
| `benos-pixel-link`        | The base link. Ink text with an accent underline.                      |
| `benos-pixel-link--muted` | Grey text and underline, for minor links.                              |
| `benos-pixel-link__arrow` | Add to an icon at the end of the link. It steps to the right on hover. |

## Chip

A small tag with a button to remove it. Use it for filters and chosen items.

```sh
npx benos add pixel-chip
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.**

```html
<span class="benos-pixel-chip"
  >Fire
  <button class="benos-pixel-chip__remove" aria-label="Remove Fire">
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
      />
    </svg></button
></span>
<span class="benos-pixel-chip"
  >Ice
  <button class="benos-pixel-chip__remove" aria-label="Remove Ice">
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
      />
    </svg></button
></span>
<span class="benos-pixel-chip benos-pixel-chip--selected"
  >Rare
  <button class="benos-pixel-chip__remove" aria-label="Remove Rare">
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
      />
    </svg></button
></span>
```

**Without a remove button.**

```html
<span class="benos-pixel-chip">Lv 12</span>
<span class="benos-pixel-chip benos-pixel-chip--selected">Co-op</span>
```

| Class                        | What it does                                 |
| ---------------------------- | -------------------------------------------- |
| `benos-pixel-chip`           | The base chip.                               |
| `benos-pixel-chip--selected` | Accent fill, for a chip that is switched on. |
| `benos-pixel-chip__remove`   | The small x button inside the chip.          |

## Close button

A small square x button for closing panels, dialogs and notices.

```sh
npx benos add pixel-close-button
```

Also adds `pixel-card`, `pixel-icon`, which its styles or its examples use.

**In a card.**

```html
<div class="benos-pixel-card">
  <button
    class="benos-pixel-close-button benos-pixel-close-button--end"
    aria-label="Close"
  >
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
      />
    </svg>
  </button>
  <h3 class="benos-pixel-card__title">Quest complete</h3>
  <p class="benos-pixel-card__text">You earned 50 coins.</p>
</div>
```

**On its own.**

```html
<button class="benos-pixel-close-button" aria-label="Close">
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
    />
  </svg>
</button>
```

| Class                           | What it does                                                           |
| ------------------------------- | ---------------------------------------------------------------------- |
| `benos-pixel-close-button`      | The base button, 24px on each side. Turns red on hover.                |
| `benos-pixel-close-button--end` | Floats the button to the top right. Place it before the panel content. |

## Toggle button

A button that stays pressed in while it is on. Use it for settings with two states.

```sh
npx benos add pixel-toggle-button
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.** Each one is a label around a hidden checkbox, so it works with the keyboard and in forms.

```html
<label class="benos-pixel-toggle-button">
  <input
    class="benos-pixel-toggle-button__input"
    type="checkbox"
    name="demo-toggle-button-sound"
    checked
  />
  <span class="benos-pixel-toggle-button__face">Sound</span>
</label>
<label class="benos-pixel-toggle-button">
  <input
    class="benos-pixel-toggle-button__input"
    type="checkbox"
    name="demo-toggle-button-music"
  />
  <span class="benos-pixel-toggle-button__face">Music</span>
</label>
```

**With an icon.**

```html
<label class="benos-pixel-toggle-button">
  <input
    class="benos-pixel-toggle-button__input"
    type="checkbox"
    name="demo-toggle-button-favourite"
  />
  <span class="benos-pixel-toggle-button__face"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      />
    </svg>
    Favourite</span
  >
</label>
```

**Disabled.**

```html
<label class="benos-pixel-toggle-button">
  <input
    class="benos-pixel-toggle-button__input"
    type="checkbox"
    name="demo-toggle-button-hard-mode"
    disabled
  />
  <span class="benos-pixel-toggle-button__face">Hard mode</span>
</label>
```

| Class                              | What it does                                                      |
| ---------------------------------- | ----------------------------------------------------------------- |
| `benos-pixel-toggle-button`        | The label that wraps the checkbox and the face.                   |
| `benos-pixel-toggle-button__input` | The checkbox. It is hidden but still takes focus.                 |
| `benos-pixel-toggle-button__face`  | The visible button. Pressed in and accent coloured while checked. |

## Pill button

A compact, low button for dense toolbars and table rows.

```sh
npx benos add pixel-pill-button
```

Also adds `pixel-icon`, which its styles or its examples use.

**Variants.**

```html
<button class="benos-pixel-pill-button">Sort</button>
<button class="benos-pixel-pill-button">Filter</button>
<button class="benos-pixel-pill-button benos-pixel-pill-button--accent">
  <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path
      d="M5 1h2v1h-2zM5 2h2v1h-2zM5 3h2v1h-2zM5 4h2v1h-2zM1 5h10v1h-10zM1 6h10v1h-10zM5 7h2v1h-2zM5 8h2v1h-2zM5 9h2v1h-2zM5 10h2v1h-2z"
    />
  </svg>
  New
</button>
```

**Disabled.**

```html
<button class="benos-pixel-pill-button" disabled>Undo</button>
```

| Class                             | What it does                                                  |
| --------------------------------- | ------------------------------------------------------------- |
| `benos-pixel-pill-button`         | The base button. Small text and very little vertical padding. |
| `benos-pixel-pill-button--accent` | Accent colour, for the main action in a toolbar.              |

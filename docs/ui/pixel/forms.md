# Pixel set: forms

16 pixel components. Each is a stylesheet plus markup to copy. See the [pixel set guide](../pixel.md) for how to add and restyle them.

- [Input group](#input-group)
- [Search field](#search-field)
- [Number stepper](#number-stepper)
- [Slider](#slider)
- [File drop](#file-drop)
- [Swatch picker](#swatch-picker)
- [Segmented control](#segmented-control)
- [Rating](#rating)
- [Pin input](#pin-input)
- [Fieldset](#fieldset)
- [Checkbox card](#checkbox-card)
- [Radio card](#radio-card)
- [Date field](#date-field)
- [Tag input](#tag-input)
- [Form row](#form-row)
- [Icon input](#icon-input)

## Input group

An input joined to a fixed label or a button, drawn as one field.

```sh
npx benos add pixel-input-group
```

**With a button.**

```html
<div class="benos-pixel-input-group">
  <input
    class="benos-pixel-input-group__input"
    type="text"
    placeholder="Room code"
    aria-label="Room code"
  />
  <button class="benos-pixel-input-group__button" type="button">Join</button>
</div>
```

**With a fixed label.**

```html
<div class="benos-pixel-input-group">
  <span class="benos-pixel-input-group__addon" id="demo-input-group-prefix"
    >game.dev/</span
  >
  <input
    class="benos-pixel-input-group__input"
    type="text"
    placeholder="your-name"
    aria-label="Profile address"
    aria-describedby="demo-input-group-prefix"
  />
</div>
```

**Label after the input.**

```html
<div class="benos-pixel-input-group">
  <input
    class="benos-pixel-input-group__input"
    type="text"
    inputmode="numeric"
    value="250"
    aria-label="Price in coins"
  />
  <span class="benos-pixel-input-group__addon">coins</span>
</div>
```

| Class                             | What it does                                                  |
| --------------------------------- | ------------------------------------------------------------- |
| `benos-pixel-input-group`         | The wrapper. Draws the border and shadow for the whole field. |
| `benos-pixel-input-group__input`  | The text input. Takes the space that is left.                 |
| `benos-pixel-input-group__addon`  | A fixed piece of text before or after the input.              |
| `benos-pixel-input-group__button` | An accent button joined to the input.                         |

## Search field

A search input with a search icon inside its left edge.

```sh
npx benos add pixel-search-field
```

Also adds `pixel-input`, `pixel-icon`, which its styles or its examples use.

**Basic.**

```html
<label class="benos-pixel-search-field">
  <span class="benos-pixel-search-field__icon"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M3 1h4v1h-4zM2 2h1v1h-1zM7 2h1v1h-1zM1 3h1v1h-1zM8 3h1v1h-1zM1 4h1v1h-1zM8 4h1v1h-1zM1 5h1v1h-1zM8 5h1v1h-1zM1 6h1v1h-1zM8 6h1v1h-1zM2 7h1v1h-1zM7 7h2v1h-2zM3 8h4v1h-4zM8 8h2v1h-2zM9 9h2v1h-2zM10 10h1v1h-1z"
      /></svg
  ></span>
  <input
    class="benos-pixel-input benos-pixel-search-field__input"
    type="search"
    placeholder="Search items"
    aria-label="Search items"
  />
</label>
```

**With a label.**

```html
<div class="benos-pixel-field">
  <label class="benos-pixel-label" for="demo-search-field-players"
    >Find a player</label
  >
  <div class="benos-pixel-search-field">
    <span class="benos-pixel-search-field__icon"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M3 1h4v1h-4zM2 2h1v1h-1zM7 2h1v1h-1zM1 3h1v1h-1zM8 3h1v1h-1zM1 4h1v1h-1zM8 4h1v1h-1zM1 5h1v1h-1zM8 5h1v1h-1zM1 6h1v1h-1zM8 6h1v1h-1zM2 7h1v1h-1zM7 7h2v1h-2zM3 8h4v1h-4zM8 8h2v1h-2zM9 9h2v1h-2zM10 10h1v1h-1z"
        /></svg
    ></span>
    <input
      class="benos-pixel-input benos-pixel-search-field__input"
      id="demo-search-field-players"
      type="search"
      placeholder="Name or tag"
    />
  </div>
</div>
```

| Class                             | What it does                                                   |
| --------------------------------- | -------------------------------------------------------------- |
| `benos-pixel-search-field`        | The wrapper that positions the icon.                           |
| `benos-pixel-search-field__icon`  | Holds the search icon. Turns accent while the input has focus. |
| `benos-pixel-search-field__input` | Add to a bk-input to make room for the icon.                   |

## Number stepper

A number input between a minus and a plus button, joined edge to edge.

```sh
npx benos add pixel-number-stepper
```

Also adds `pixel-icon`, `pixel-input`, which its styles or its examples use.

**Basic.** The buttons are plain buttons. Changing the value on click needs your own script.

```html
<div
  class="benos-pixel-number-stepper"
  role="group"
  aria-label="Potions to buy"
>
  <button
    class="benos-pixel-number-stepper__button"
    type="button"
    aria-label="One less"
  >
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M1 5h10v1h-10zM1 6h10v1h-10z" />
    </svg>
  </button>
  <input
    class="benos-pixel-number-stepper__input"
    type="number"
    value="3"
    min="0"
    max="99"
    aria-label="Potions"
  />
  <button
    class="benos-pixel-number-stepper__button"
    type="button"
    aria-label="One more"
  >
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM5 3h2v1h-2zM5 4h2v1h-2zM1 5h10v1h-10zM1 6h10v1h-10zM5 7h2v1h-2zM5 8h2v1h-2zM5 9h2v1h-2zM5 10h2v1h-2z"
      />
    </svg>
  </button>
</div>
```

**With a label.**

```html
<div class="benos-pixel-field">
  <label class="benos-pixel-label" for="demo-number-stepper-party"
    >Party size</label
  >
  <div class="benos-pixel-number-stepper">
    <button
      class="benos-pixel-number-stepper__button"
      type="button"
      aria-label="One less"
    >
      <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path d="M1 5h10v1h-10zM1 6h10v1h-10z" />
      </svg>
    </button>
    <input
      class="benos-pixel-number-stepper__input"
      id="demo-number-stepper-party"
      type="number"
      value="4"
      min="1"
      max="8"
    />
    <button
      class="benos-pixel-number-stepper__button"
      type="button"
      aria-label="One more"
    >
      <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M5 1h2v1h-2zM5 2h2v1h-2zM5 3h2v1h-2zM5 4h2v1h-2zM1 5h10v1h-10zM1 6h10v1h-10zM5 7h2v1h-2zM5 8h2v1h-2zM5 9h2v1h-2zM5 10h2v1h-2z"
        />
      </svg>
    </button>
  </div>
</div>
```

| Class                                | What it does                                                    |
| ------------------------------------ | --------------------------------------------------------------- |
| `benos-pixel-number-stepper`         | The wrapper. Draws the border and shadow.                       |
| `benos-pixel-number-stepper__button` | The minus or plus button.                                       |
| `benos-pixel-number-stepper__input`  | The number input in the middle, with the browser arrows hidden. |

## Slider

A range input with a chunky track and a square thumb.

```sh
npx benos add pixel-slider
```

Also adds `pixel-input`, which its styles or its examples use.

**Basic.**

```html
<label class="benos-pixel-field">
  <span class="benos-pixel-label">Music volume</span>
  <input class="benos-pixel-slider" type="range" min="0" max="10" value="7" />
</label>
```

**With a scale.**

```html
<div class="benos-pixel-field">
  <label class="benos-pixel-label" for="demo-slider-difficulty"
    >Difficulty</label
  >
  <input
    class="benos-pixel-slider"
    id="demo-slider-difficulty"
    type="range"
    min="1"
    max="5"
    step="1"
    value="2"
  />
  <div class="benos-pixel-slider__scale" aria-hidden="true">
    <span>Easy</span>
    <span>Brutal</span>
  </div>
</div>
```

**Disabled.**

```html
<input
  class="benos-pixel-slider"
  type="range"
  min="0"
  max="10"
  value="4"
  aria-label="Voice volume"
  disabled
/>
```

| Class                       | What it does                                                |
| --------------------------- | ----------------------------------------------------------- |
| `benos-pixel-slider`        | Add to an input of type range.                              |
| `benos-pixel-slider__scale` | A row of small labels under the slider, pushed to each end. |

## File drop

A dashed area to drop or choose a file, wrapped around a real file input.

```sh
npx benos add pixel-file-drop
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.**

```html
<label class="benos-pixel-file-drop">
  <input class="benos-pixel-file-drop__input" type="file" accept="image/png" />
  <span class="benos-pixel-file-drop__icon"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM5 3h2v1h-2zM5 4h2v1h-2zM2 5h8v1h-8zM3 6h6v1h-6zM4 7h4v1h-4zM5 8h2v1h-2zM1 10h10v1h-10z"
      /></svg
  ></span>
  <span class="benos-pixel-file-drop__title">Drop a sprite sheet</span>
  <span class="benos-pixel-file-drop__hint">or click to choose a PNG</span>
</label>
```

**Text only.**

```html
<label class="benos-pixel-file-drop">
  <input class="benos-pixel-file-drop__input" type="file" />
  <span class="benos-pixel-file-drop__title">Load a save file</span>
</label>
```

| Class                          | What it does                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------------------------- |
| `benos-pixel-file-drop`        | The dashed area. Use it on a label.                                                            |
| `benos-pixel-file-drop__input` | The file input. Covers the area and is see-through, so it still takes clicks, drops and focus. |
| `benos-pixel-file-drop__icon`  | A large icon above the text.                                                                   |
| `benos-pixel-file-drop__title` | The main prompt.                                                                               |
| `benos-pixel-file-drop__hint`  | Smaller muted text under the prompt.                                                           |

## Swatch picker

A row of colour squares to choose one from, built from radio inputs.

```sh
npx benos add pixel-swatch-picker
```

**Basic.**

```html
<div
  class="benos-pixel-swatch-picker"
  role="radiogroup"
  aria-label="Team colour"
>
  <input
    class="benos-pixel-swatch-picker__swatch benos-pixel-swatch-picker__swatch--accent"
    type="radio"
    name="demo-swatch-picker-team"
    aria-label="Orange"
    checked
  />
  <input
    class="benos-pixel-swatch-picker__swatch benos-pixel-swatch-picker__swatch--success"
    type="radio"
    name="demo-swatch-picker-team"
    aria-label="Green"
  />
  <input
    class="benos-pixel-swatch-picker__swatch benos-pixel-swatch-picker__swatch--danger"
    type="radio"
    name="demo-swatch-picker-team"
    aria-label="Red"
  />
  <input
    class="benos-pixel-swatch-picker__swatch benos-pixel-swatch-picker__swatch--ink"
    type="radio"
    name="demo-swatch-picker-team"
    aria-label="Black"
  />
  <input
    class="benos-pixel-swatch-picker__swatch"
    type="radio"
    name="demo-swatch-picker-team"
    aria-label="White"
  />
</div>
```

**All colours.** Each modifier takes its colour from the matching --bk-* variable.

```html
<fieldset class="benos-pixel-swatch-picker">
  <input
    class="benos-pixel-swatch-picker__swatch benos-pixel-swatch-picker__swatch--ink"
    type="radio"
    name="demo-swatch-picker-all"
    aria-label="Ink"
  />
  <input
    class="benos-pixel-swatch-picker__swatch benos-pixel-swatch-picker__swatch--muted"
    type="radio"
    name="demo-swatch-picker-all"
    aria-label="Muted"
    checked
  />
  <input
    class="benos-pixel-swatch-picker__swatch benos-pixel-swatch-picker__swatch--disabled"
    type="radio"
    name="demo-swatch-picker-all"
    aria-label="Disabled grey"
  />
  <input
    class="benos-pixel-swatch-picker__swatch benos-pixel-swatch-picker__swatch--paper"
    type="radio"
    name="demo-swatch-picker-all"
    aria-label="Paper"
  />
  <input
    class="benos-pixel-swatch-picker__swatch"
    type="radio"
    name="demo-swatch-picker-all"
    aria-label="Surface"
  />
  <input
    class="benos-pixel-swatch-picker__swatch benos-pixel-swatch-picker__swatch--accent"
    type="radio"
    name="demo-swatch-picker-all"
    aria-label="Accent"
  />
  <input
    class="benos-pixel-swatch-picker__swatch benos-pixel-swatch-picker__swatch--danger"
    type="radio"
    name="demo-swatch-picker-all"
    aria-label="Danger"
  />
  <input
    class="benos-pixel-swatch-picker__swatch benos-pixel-swatch-picker__swatch--success"
    type="radio"
    name="demo-swatch-picker-all"
    aria-label="Success"
  />
</fieldset>
```

| Class                                         | What it does                                                                                |
| --------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `benos-pixel-swatch-picker`                   | The row of swatches. Wraps when it runs out of room.                                        |
| `benos-pixel-swatch-picker__swatch`           | Add to each radio input. Surface colour by default; the checked one gets an accent outline. |
| `benos-pixel-swatch-picker__swatch--ink`      | Ink colour.                                                                                 |
| `benos-pixel-swatch-picker__swatch--paper`    | Paper colour.                                                                               |
| `benos-pixel-swatch-picker__swatch--muted`    | Muted colour.                                                                               |
| `benos-pixel-swatch-picker__swatch--accent`   | Accent colour.                                                                              |
| `benos-pixel-swatch-picker__swatch--danger`   | Danger colour.                                                                              |
| `benos-pixel-swatch-picker__swatch--success`  | Success colour.                                                                             |
| `benos-pixel-swatch-picker__swatch--disabled` | Disabled grey.                                                                              |

## Segmented control

A radio group drawn as joined buttons, with the chosen one filled in.

```sh
npx benos add pixel-segmented
```

**Basic.**

```html
<div class="benos-pixel-segmented" role="radiogroup" aria-label="Difficulty">
  <input
    class="benos-pixel-segmented__input"
    type="radio"
    name="demo-segmented-level"
    id="demo-segmented-level-easy"
  />
  <label class="benos-pixel-segmented__option" for="demo-segmented-level-easy"
    >Easy</label
  >
  <input
    class="benos-pixel-segmented__input"
    type="radio"
    name="demo-segmented-level"
    id="demo-segmented-level-normal"
    checked
  />
  <label class="benos-pixel-segmented__option" for="demo-segmented-level-normal"
    >Normal</label
  >
  <input
    class="benos-pixel-segmented__input"
    type="radio"
    name="demo-segmented-level"
    id="demo-segmented-level-hard"
  />
  <label class="benos-pixel-segmented__option" for="demo-segmented-level-hard"
    >Hard</label
  >
</div>
```

**Full width.** Each option takes an equal share of the row.

```html
<div
  class="benos-pixel-segmented benos-pixel-segmented--full"
  role="radiogroup"
  aria-label="View"
>
  <input
    class="benos-pixel-segmented__input"
    type="radio"
    name="demo-segmented-view"
    id="demo-segmented-view-grid"
    checked
  />
  <label class="benos-pixel-segmented__option" for="demo-segmented-view-grid"
    >Grid</label
  >
  <input
    class="benos-pixel-segmented__input"
    type="radio"
    name="demo-segmented-view"
    id="demo-segmented-view-list"
  />
  <label class="benos-pixel-segmented__option" for="demo-segmented-view-list"
    >List</label
  >
</div>
```

| Class                           | What it does                                                 |
| ------------------------------- | ------------------------------------------------------------ |
| `benos-pixel-segmented`         | The wrapper. Draws the border and shadow around all options. |
| `benos-pixel-segmented--full`   | Stretches to the full width with equal options.              |
| `benos-pixel-segmented__input`  | The hidden radio input. Put it right before its label.       |
| `benos-pixel-segmented__option` | The label for a radio input, drawn as a button.              |

## Rating

Five stars built from radio inputs. Stars up to the chosen one fill in.

```sh
npx benos add pixel-rating
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.** Write the stars from 5 down to 1. The CSS shows them the other way round.

```html
<div class="benos-pixel-rating" role="radiogroup" aria-label="Rate this level">
  <input
    class="benos-pixel-rating__input"
    type="radio"
    name="demo-rating-level"
    id="demo-rating-level-5"
    aria-label="5 stars"
  />
  <label class="benos-pixel-rating__star" for="demo-rating-level-5"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      /></svg
  ></label>
  <input
    class="benos-pixel-rating__input"
    type="radio"
    name="demo-rating-level"
    id="demo-rating-level-4"
    aria-label="4 stars"
    checked
  />
  <label class="benos-pixel-rating__star" for="demo-rating-level-4"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      /></svg
  ></label>
  <input
    class="benos-pixel-rating__input"
    type="radio"
    name="demo-rating-level"
    id="demo-rating-level-3"
    aria-label="3 stars"
  />
  <label class="benos-pixel-rating__star" for="demo-rating-level-3"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      /></svg
  ></label>
  <input
    class="benos-pixel-rating__input"
    type="radio"
    name="demo-rating-level"
    id="demo-rating-level-2"
    aria-label="2 stars"
  />
  <label class="benos-pixel-rating__star" for="demo-rating-level-2"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      /></svg
  ></label>
  <input
    class="benos-pixel-rating__input"
    type="radio"
    name="demo-rating-level"
    id="demo-rating-level-1"
    aria-label="1 star"
  />
  <label class="benos-pixel-rating__star" for="demo-rating-level-1"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      /></svg
  ></label>
</div>
```

**Small.**

```html
<div
  class="benos-pixel-rating benos-pixel-rating--small"
  role="radiogroup"
  aria-label="Rate this item"
>
  <input
    class="benos-pixel-rating__input"
    type="radio"
    name="demo-rating-item"
    id="demo-rating-item-5"
    aria-label="5 stars"
  />
  <label class="benos-pixel-rating__star" for="demo-rating-item-5"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      /></svg
  ></label>
  <input
    class="benos-pixel-rating__input"
    type="radio"
    name="demo-rating-item"
    id="demo-rating-item-4"
    aria-label="4 stars"
  />
  <label class="benos-pixel-rating__star" for="demo-rating-item-4"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      /></svg
  ></label>
  <input
    class="benos-pixel-rating__input"
    type="radio"
    name="demo-rating-item"
    id="demo-rating-item-3"
    aria-label="3 stars"
  />
  <label class="benos-pixel-rating__star" for="demo-rating-item-3"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      /></svg
  ></label>
  <input
    class="benos-pixel-rating__input"
    type="radio"
    name="demo-rating-item"
    id="demo-rating-item-2"
    aria-label="2 stars"
    checked
  />
  <label class="benos-pixel-rating__star" for="demo-rating-item-2"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      /></svg
  ></label>
  <input
    class="benos-pixel-rating__input"
    type="radio"
    name="demo-rating-item"
    id="demo-rating-item-1"
    aria-label="1 star"
  />
  <label class="benos-pixel-rating__star" for="demo-rating-item-1"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      /></svg
  ></label>
</div>
```

| Class                       | What it does                                          |
| --------------------------- | ----------------------------------------------------- |
| `benos-pixel-rating`        | The wrapper. Shows its children in reverse order.     |
| `benos-pixel-rating--small` | Smaller stars.                                        |
| `benos-pixel-rating__input` | The hidden radio input. Put it right before its star. |
| `benos-pixel-rating__star`  | The label holding a star icon.                        |

## Pin input

A row of single-character boxes for a short code.

```sh
npx benos add pixel-pin-input
```

**Four digits.** Moving to the next box as you type needs your own script.

```html
<div class="benos-pixel-pin-input" role="group" aria-label="Room code">
  <input
    class="benos-pixel-pin-input__box"
    type="text"
    inputmode="numeric"
    maxlength="1"
    value="4"
    aria-label="Digit 1"
  />
  <input
    class="benos-pixel-pin-input__box"
    type="text"
    inputmode="numeric"
    maxlength="1"
    value="2"
    aria-label="Digit 2"
  />
  <input
    class="benos-pixel-pin-input__box"
    type="text"
    inputmode="numeric"
    maxlength="1"
    placeholder="0"
    aria-label="Digit 3"
  />
  <input
    class="benos-pixel-pin-input__box"
    type="text"
    inputmode="numeric"
    maxlength="1"
    placeholder="0"
    aria-label="Digit 4"
  />
</div>
```

**Six characters.**

```html
<div class="benos-pixel-pin-input" role="group" aria-label="Invite code">
  <input
    class="benos-pixel-pin-input__box"
    type="text"
    maxlength="1"
    value="K"
    aria-label="Character 1"
  />
  <input
    class="benos-pixel-pin-input__box"
    type="text"
    maxlength="1"
    value="7"
    aria-label="Character 2"
  />
  <input
    class="benos-pixel-pin-input__box"
    type="text"
    maxlength="1"
    value="X"
    aria-label="Character 3"
  />
  <input
    class="benos-pixel-pin-input__box"
    type="text"
    maxlength="1"
    aria-label="Character 4"
  />
  <input
    class="benos-pixel-pin-input__box"
    type="text"
    maxlength="1"
    aria-label="Character 5"
  />
  <input
    class="benos-pixel-pin-input__box"
    type="text"
    maxlength="1"
    aria-label="Character 6"
  />
</div>
```

| Class                        | What it does                                             |
| ---------------------------- | -------------------------------------------------------- |
| `benos-pixel-pin-input`      | The row of boxes.                                        |
| `benos-pixel-pin-input__box` | One single-character input. Shrinks if the row is tight. |

## Fieldset

A bordered group of controls with a legend that sits on the border.

```sh
npx benos add pixel-fieldset
```

Also adds `pixel-choice`, which its styles or its examples use.

**Basic.**

```html
<fieldset class="benos-pixel-fieldset">
  <legend class="benos-pixel-fieldset__legend">Sound</legend>
  <div class="benos-pixel-fieldset__body">
    <label class="benos-pixel-choice"
      ><input
        class="benos-pixel-checkbox"
        type="checkbox"
        name="demo-fieldset-music"
        checked
      />
      Music</label
    >
    <label class="benos-pixel-choice"
      ><input
        class="benos-pixel-checkbox"
        type="checkbox"
        name="demo-fieldset-effects"
      />
      Sound effects</label
    >
  </div>
</fieldset>
```

**Flat.** Without the shadow, for groups inside other panels.

```html
<fieldset class="benos-pixel-fieldset benos-pixel-fieldset--flat">
  <legend class="benos-pixel-fieldset__legend">Controls</legend>
  <div class="benos-pixel-fieldset__body">
    <label class="benos-pixel-choice"
      ><input
        class="benos-pixel-radio"
        type="radio"
        name="demo-fieldset-controls"
        checked
      />
      Keyboard</label
    >
    <label class="benos-pixel-choice"
      ><input
        class="benos-pixel-radio"
        type="radio"
        name="demo-fieldset-controls"
      />
      Gamepad</label
    >
  </div>
</fieldset>
```

| Class                          | What it does                               |
| ------------------------------ | ------------------------------------------ |
| `benos-pixel-fieldset`         | Add to a fieldset element.                 |
| `benos-pixel-fieldset--flat`   | Removes the shadow.                        |
| `benos-pixel-fieldset__legend` | Add to the legend element.                 |
| `benos-pixel-fieldset__body`   | Stacks the controls inside with even gaps. |

## Checkbox card

A card you can tick. Checked cards get an accent border and a tick in the corner.

```sh
npx benos add pixel-checkbox-card
```

**Basic.**

```html
<div class="benos-pixel-checkbox-card-group">
  <label class="benos-pixel-checkbox-card">
    <input
      class="benos-pixel-checkbox-card__input"
      type="checkbox"
      name="demo-checkbox-card-shield"
      checked
    />
    <span class="benos-pixel-checkbox-card__box">
      <span class="benos-pixel-checkbox-card__title">Shield</span>
      <span class="benos-pixel-checkbox-card__text">+5 defence</span>
    </span>
  </label>
  <label class="benos-pixel-checkbox-card">
    <input
      class="benos-pixel-checkbox-card__input"
      type="checkbox"
      name="demo-checkbox-card-boots"
    />
    <span class="benos-pixel-checkbox-card__box">
      <span class="benos-pixel-checkbox-card__title">Boots</span>
      <span class="benos-pixel-checkbox-card__text">+2 speed</span>
    </span>
  </label>
</div>
```

**Single card.**

```html
<label class="benos-pixel-checkbox-card">
  <input
    class="benos-pixel-checkbox-card__input"
    type="checkbox"
    name="demo-checkbox-card-autosave"
  />
  <span class="benos-pixel-checkbox-card__box">
    <span class="benos-pixel-checkbox-card__title">Autosave</span>
    <span class="benos-pixel-checkbox-card__text"
      >Save progress at every checkpoint.</span
    >
  </span>
</label>
```

| Class                              | What it does                                                   |
| ---------------------------------- | -------------------------------------------------------------- |
| `benos-pixel-checkbox-card`        | The label that wraps the checkbox and the box.                 |
| `benos-pixel-checkbox-card__input` | The hidden checkbox. Put it right before the box.              |
| `benos-pixel-checkbox-card__box`   | The visible card.                                              |
| `benos-pixel-checkbox-card__title` | The card heading.                                              |
| `benos-pixel-checkbox-card__text`  | Muted text under the heading.                                  |
| `benos-pixel-checkbox-card-group`  | Lays cards out in a grid that drops to one column when narrow. |

## Radio card

A set of cards where one can be chosen, built from radio inputs.

```sh
npx benos add pixel-radio-card
```

**Basic.**

```html
<div class="benos-pixel-radio-card-group" role="radiogroup" aria-label="Class">
  <label class="benos-pixel-radio-card">
    <input
      class="benos-pixel-radio-card__input"
      type="radio"
      name="demo-radio-card-class"
      checked
    />
    <span class="benos-pixel-radio-card__box">
      <span class="benos-pixel-radio-card__title">Knight</span>
      <span class="benos-pixel-radio-card__text">Slow and tough</span>
    </span>
  </label>
  <label class="benos-pixel-radio-card">
    <input
      class="benos-pixel-radio-card__input"
      type="radio"
      name="demo-radio-card-class"
    />
    <span class="benos-pixel-radio-card__box">
      <span class="benos-pixel-radio-card__title">Rogue</span>
      <span class="benos-pixel-radio-card__text">Fast and fragile</span>
    </span>
  </label>
</div>
```

**With a disabled card.**

```html
<div
  class="benos-pixel-radio-card-group"
  role="radiogroup"
  aria-label="Save slot"
>
  <label class="benos-pixel-radio-card">
    <input
      class="benos-pixel-radio-card__input"
      type="radio"
      name="demo-radio-card-slot"
      checked
    />
    <span class="benos-pixel-radio-card__box">
      <span class="benos-pixel-radio-card__title">Slot 1</span>
      <span class="benos-pixel-radio-card__text">Lv 12, 3h 20m</span>
    </span>
  </label>
  <label class="benos-pixel-radio-card">
    <input
      class="benos-pixel-radio-card__input"
      type="radio"
      name="demo-radio-card-slot"
    />
    <span class="benos-pixel-radio-card__box">
      <span class="benos-pixel-radio-card__title">Slot 2</span>
      <span class="benos-pixel-radio-card__text">Empty</span>
    </span>
  </label>
  <label class="benos-pixel-radio-card">
    <input
      class="benos-pixel-radio-card__input"
      type="radio"
      name="demo-radio-card-slot"
      disabled
    />
    <span class="benos-pixel-radio-card__box">
      <span class="benos-pixel-radio-card__title">Slot 3</span>
      <span class="benos-pixel-radio-card__text">Locked</span>
    </span>
  </label>
</div>
```

| Class                           | What it does                                                   |
| ------------------------------- | -------------------------------------------------------------- |
| `benos-pixel-radio-card`        | The label that wraps the radio input and the box.              |
| `benos-pixel-radio-card__input` | The hidden radio input. Put it right before the box.           |
| `benos-pixel-radio-card__box`   | The visible card.                                              |
| `benos-pixel-radio-card__title` | The card heading.                                              |
| `benos-pixel-radio-card__text`  | Muted text under the heading.                                  |
| `benos-pixel-radio-card-group`  | Lays cards out in a grid that drops to one column when narrow. |

## Date field

A date input styled to match the text input.

```sh
npx benos add pixel-date-field
```

Also adds `pixel-input`, which its styles or its examples use.

**Basic.**

```html
<label class="benos-pixel-field">
  <span class="benos-pixel-label">Release date</span>
  <input class="benos-pixel-date-field" type="date" value="2026-03-14" />
</label>
```

**Disabled.**

```html
<label class="benos-pixel-field">
  <span class="benos-pixel-label">Season ends</span>
  <input
    class="benos-pixel-date-field"
    type="date"
    value="2026-06-30"
    disabled
  />
</label>
```

| Class                    | What it does                  |
| ------------------------ | ----------------------------- |
| `benos-pixel-date-field` | Add to an input of type date. |

## Tag input

A box that looks like one input, holding chips followed by a text input.

```sh
npx benos add pixel-tag-input
```

Also adds `pixel-icon`, `pixel-input`, which its styles or its examples use.

**Basic.** Adding and removing chips needs your own script.

```html
<div class="benos-pixel-tag-input">
  <span class="benos-pixel-tag-input__chip"
    >fire
    <button
      class="benos-pixel-tag-input__remove"
      type="button"
      aria-label="Remove fire"
    >
      <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
        />
      </svg></button
  ></span>
  <span class="benos-pixel-tag-input__chip"
    >rare
    <button
      class="benos-pixel-tag-input__remove"
      type="button"
      aria-label="Remove rare"
    >
      <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
        />
      </svg></button
  ></span>
  <input
    class="benos-pixel-tag-input__input"
    type="text"
    placeholder="Add a tag"
    aria-label="Add a tag"
  />
</div>
```

**With a label.**

```html
<div class="benos-pixel-field">
  <label class="benos-pixel-label" for="demo-tag-input-genres">Genres</label>
  <div class="benos-pixel-tag-input">
    <span class="benos-pixel-tag-input__chip"
      >platformer
      <button
        class="benos-pixel-tag-input__remove"
        type="button"
        aria-label="Remove platformer"
      >
        <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
          />
        </svg></button
    ></span>
    <span class="benos-pixel-tag-input__chip"
      >puzzle
      <button
        class="benos-pixel-tag-input__remove"
        type="button"
        aria-label="Remove puzzle"
      >
        <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
          />
        </svg></button
    ></span>
    <span class="benos-pixel-tag-input__chip"
      >co-op
      <button
        class="benos-pixel-tag-input__remove"
        type="button"
        aria-label="Remove co-op"
      >
        <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
          />
        </svg></button
    ></span>
    <input
      class="benos-pixel-tag-input__input"
      id="demo-tag-input-genres"
      type="text"
      placeholder="Add a genre"
    />
  </div>
</div>
```

| Class                           | What it does                                               |
| ------------------------------- | ---------------------------------------------------------- |
| `benos-pixel-tag-input`         | The box. Draws the border and shadow, and wraps its chips. |
| `benos-pixel-tag-input__chip`   | One tag.                                                   |
| `benos-pixel-tag-input__remove` | The small remove button inside a chip.                     |
| `benos-pixel-tag-input__input`  | The borderless text input after the chips.                 |

## Form row

A label on the left and a control on the right. Stacks when the row is narrow.

```sh
npx benos add pixel-form-row
```

Also adds `pixel-input`, `pixel-select`, `pixel-textarea`, which its styles or its examples use.

**Basic.** The control drops under the label when the row is too narrow for both.

```html
<div class="benos-pixel-form-row">
  <label class="benos-pixel-form-row__label" for="demo-form-row-name"
    >Player name</label
  >
  <div class="benos-pixel-form-row__control">
    <input
      class="benos-pixel-input"
      id="demo-form-row-name"
      type="text"
      placeholder="AAA"
    />
  </div>
</div>
<div class="benos-pixel-form-row">
  <label class="benos-pixel-form-row__label" for="demo-form-row-class"
    >Class</label
  >
  <div class="benos-pixel-form-row__control">
    <select class="benos-pixel-select" id="demo-form-row-class">
      <option>Knight</option>
      <option>Rogue</option>
    </select>
  </div>
</div>
```

**Aligned to the top.** For tall controls such as a text area.

```html
<div class="benos-pixel-form-row benos-pixel-form-row--top">
  <label class="benos-pixel-form-row__label" for="demo-form-row-bio">Bio</label>
  <div class="benos-pixel-form-row__control">
    <textarea
      class="benos-pixel-textarea"
      id="demo-form-row-bio"
      placeholder="A few words about your hero"
    ></textarea>
  </div>
</div>
```

| Class                           | What it does                                                |
| ------------------------------- | ----------------------------------------------------------- |
| `benos-pixel-form-row`          | The row. Set --bk-form-row-label to change the label width. |
| `benos-pixel-form-row--top`     | Lines the label up with the top of the control.             |
| `benos-pixel-form-row__label`   | The label column, a fixed width.                            |
| `benos-pixel-form-row__control` | Holds the control and takes the rest of the row.            |

## Icon input

A text input with an icon inside its left or right edge.

```sh
npx benos add pixel-icon-input
```

Also adds `pixel-input`, `pixel-icon`, which its styles or its examples use.

**Icon on the left.**

```html
<label class="benos-pixel-icon-input">
  <span class="benos-pixel-icon-input__icon"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M4 1h4v1h-4zM3 2h6v1h-6zM3 3h6v1h-6zM3 4h6v1h-6zM4 5h4v1h-4zM2 7h8v1h-8zM1 8h10v1h-10zM1 9h10v1h-10zM1 10h10v1h-10z"
      /></svg
  ></span>
  <input
    class="benos-pixel-input benos-pixel-icon-input__input"
    type="text"
    placeholder="Player name"
    aria-label="Player name"
  />
</label>
```

**Icon on the right.**

```html
<div class="benos-pixel-field">
  <label class="benos-pixel-label" for="demo-icon-input-bet">Bet</label>
  <div class="benos-pixel-icon-input benos-pixel-icon-input--right">
    <input
      class="benos-pixel-input benos-pixel-icon-input__input"
      id="demo-icon-input-bet"
      type="text"
      inputmode="numeric"
      value="250"
    />
    <span class="benos-pixel-icon-input__icon"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M3 1h6v1h-6zM2 2h1v1h-1zM9 2h1v1h-1zM1 3h1v1h-1zM5 3h2v1h-2zM10 3h1v1h-1zM1 4h1v1h-1zM5 4h2v1h-2zM10 4h1v1h-1zM1 5h1v1h-1zM5 5h2v1h-2zM10 5h1v1h-1zM1 6h1v1h-1zM5 6h2v1h-2zM10 6h1v1h-1zM1 7h1v1h-1zM5 7h2v1h-2zM10 7h1v1h-1zM1 8h1v1h-1zM5 8h2v1h-2zM10 8h1v1h-1zM2 9h1v1h-1zM9 9h1v1h-1zM3 10h6v1h-6z"
        /></svg
    ></span>
  </div>
</div>
```

| Class                           | What it does                                            |
| ------------------------------- | ------------------------------------------------------- |
| `benos-pixel-icon-input`        | The wrapper that positions the icon.                    |
| `benos-pixel-icon-input--right` | Moves the icon to the right edge.                       |
| `benos-pixel-icon-input__icon`  | Holds the icon. Turns accent while the input has focus. |
| `benos-pixel-icon-input__input` | Add to a bk-input to make room for the icon.            |

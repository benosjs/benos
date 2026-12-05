# Pixel set: data display

16 pixel components. Each is a stylesheet plus markup to copy. See the [pixel set guide](../pixel.md) for how to add and restyle them.

- [Table](#table)
- [List](#list)
- [Description list](#description-list)
- [Stat](#stat)
- [Avatar](#avatar)
- [Avatar group](#avatar-group)
- [Tag](#tag)
- [Kbd](#kbd)
- [Code block](#code-block)
- [Blockquote](#blockquote)
- [Timeline](#timeline)
- [Calendar](#calendar)
- [Bar chart](#bar-chart)
- [Chat bubble](#chat-bubble)
- [File item](#file-item)
- [Digit counter](#digit-counter)

## Table

A bordered data table with a filled header row. Zebra and compact variants are included.

```sh
npx benos add pixel-table
```

**Basic.**

```html
<table class="benos-pixel-table">
  <thead>
    <tr>
      <th scope="col">Player</th>
      <th scope="col">Class</th>
      <th scope="col" class="benos-pixel-table__number">Score</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Mira</td>
      <td>Mage</td>
      <td class="benos-pixel-table__number">9,200</td>
    </tr>
    <tr>
      <td>Otto</td>
      <td>Rogue</td>
      <td class="benos-pixel-table__number">7,450</td>
    </tr>
    <tr>
      <td>Juno</td>
      <td>Tank</td>
      <td class="benos-pixel-table__number">6,100</td>
    </tr>
  </tbody>
</table>
```

**Zebra and compact.** The two variants can be combined.

```html
<table
  class="benos-pixel-table benos-pixel-table--zebra benos-pixel-table--compact"
>
  <thead>
    <tr>
      <th scope="col">Item</th>
      <th scope="col">Type</th>
      <th scope="col" class="benos-pixel-table__number">Qty</th>
      <th scope="col" class="benos-pixel-table__number">Price</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Health potion</td>
      <td>Consumable</td>
      <td class="benos-pixel-table__number">12</td>
      <td class="benos-pixel-table__number">25</td>
    </tr>
    <tr>
      <td>Iron sword</td>
      <td>Weapon</td>
      <td class="benos-pixel-table__number">1</td>
      <td class="benos-pixel-table__number">140</td>
    </tr>
    <tr>
      <td>Rope</td>
      <td>Tool</td>
      <td class="benos-pixel-table__number">3</td>
      <td class="benos-pixel-table__number">8</td>
    </tr>
    <tr>
      <td>Torch</td>
      <td>Tool</td>
      <td class="benos-pixel-table__number">6</td>
      <td class="benos-pixel-table__number">4</td>
    </tr>
  </tbody>
</table>
```

| Class                        | What it does                                   |
| ---------------------------- | ---------------------------------------------- |
| `benos-pixel-table`          | The table. Put it on the table element.        |
| `benos-pixel-table--zebra`   | Tints every second body row.                   |
| `benos-pixel-table--compact` | Tighter cell padding, for dense data.          |
| `benos-pixel-table__number`  | Right-aligns a cell. Use it on number columns. |

## List

A bordered list of rows, each with a title, meta text and an optional badge at the end.

```sh
npx benos add pixel-list
```

Also adds `pixel-avatar`, `pixel-badge`, `pixel-button`, which its styles or its examples use.

**Basic.**

```html
<ul class="benos-pixel-list">
  <li class="benos-pixel-list__item">
    <span class="benos-pixel-list__body">
      <span class="benos-pixel-list__title">Find the lost key</span>
      <span class="benos-pixel-list__meta">Old mill, 2 of 3 clues</span>
    </span>
    <span class="benos-pixel-badge benos-pixel-badge--accent">New</span>
  </li>
  <li class="benos-pixel-list__item">
    <span class="benos-pixel-list__body">
      <span class="benos-pixel-list__title">Feed the cat</span>
      <span class="benos-pixel-list__meta">Daily, 50 coins</span>
    </span>
    <span class="benos-pixel-badge benos-pixel-badge--success">Done</span>
  </li>
  <li class="benos-pixel-list__item">
    <span class="benos-pixel-list__body">
      <span class="benos-pixel-list__title">Fix the bridge</span>
      <span class="benos-pixel-list__meta">Needs 12 planks</span>
    </span>
  </li>
</ul>
```

**Flat, with avatars.** Anything can go before or after the text column.

```html
<ul class="benos-pixel-list benos-pixel-list--flat">
  <li class="benos-pixel-list__item">
    <span
      class="benos-pixel-avatar benos-pixel-avatar--small"
      aria-hidden="true"
      >Mi</span
    >
    <span class="benos-pixel-list__body">
      <span class="benos-pixel-list__title">Mira</span>
      <span class="benos-pixel-list__meta">Mage, Lv 12</span>
    </span>
    <button class="benos-pixel-button benos-pixel-button--small" type="button">
      Invite
    </button>
  </li>
  <li class="benos-pixel-list__item">
    <span
      class="benos-pixel-avatar benos-pixel-avatar--small benos-pixel-avatar--ink"
      aria-hidden="true"
      >Ot</span
    >
    <span class="benos-pixel-list__body">
      <span class="benos-pixel-list__title">Otto</span>
      <span class="benos-pixel-list__meta">Rogue, Lv 9</span>
    </span>
    <button class="benos-pixel-button benos-pixel-button--small" type="button">
      Invite
    </button>
  </li>
</ul>
```

| Class                     | What it does                                             |
| ------------------------- | -------------------------------------------------------- |
| `benos-pixel-list`        | The list. Put it on a ul or ol.                          |
| `benos-pixel-list--flat`  | Removes the shadow.                                      |
| `benos-pixel-list__item`  | One row.                                                 |
| `benos-pixel-list__body`  | The text column. It fills the free space in the row.     |
| `benos-pixel-list__title` | The main line. Long titles are cut off with an ellipsis. |
| `benos-pixel-list__meta`  | Small muted text under the title.                        |

## Description list

Term and value pairs in two columns. Use it for details such as stats or settings.

```sh
npx benos add pixel-description-list
```

**Basic.**

```html
<dl class="benos-pixel-description-list">
  <dt>Name</dt>
  <dd>Iron sword</dd>
  <dt>Damage</dt>
  <dd>14 to 18</dd>
  <dt>Weight</dt>
  <dd>3.5 kg</dd>
  <dt>Rarity</dt>
  <dd>Common</dd>
</dl>
```

**Stacked.** Each value sits under its term, for narrow spaces.

```html
<dl class="benos-pixel-description-list benos-pixel-description-list--stacked">
  <dt>Build</dt>
  <dd>v0.4.2</dd>
  <dt>Save file</dt>
  <dd>saves/slot-1.json</dd>
</dl>
```

| Class                                   | What it does                                                      |
| --------------------------------------- | ----------------------------------------------------------------- |
| `benos-pixel-description-list`          | Put it on a dl. The dt and dd elements inside are styled for you. |
| `benos-pixel-description-list--stacked` | One column, with each value under its term.                       |

## Stat

One big number with a label and a small note saying how it changed.

```sh
npx benos add pixel-stat
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.**

```html
<div class="benos-pixel-stat">
  <span class="benos-pixel-stat__label">Coins</span>
  <span class="benos-pixel-stat__value">12,480</span>
  <span class="benos-pixel-stat__change benos-pixel-stat__change--up"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM4 2h4v1h-4zM3 3h6v1h-6zM2 4h8v1h-8zM1 5h10v1h-10zM4 6h4v1h-4zM4 7h4v1h-4zM4 8h4v1h-4zM4 9h4v1h-4zM4 10h4v1h-4z"
      />
    </svg>
    320 today</span
  >
</div>
```

**Going down.**

```html
<div class="benos-pixel-stat">
  <span class="benos-pixel-stat__label">Health</span>
  <span class="benos-pixel-stat__value">64%</span>
  <span class="benos-pixel-stat__change benos-pixel-stat__change--down"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M4 1h4v1h-4zM4 2h4v1h-4zM4 3h4v1h-4zM4 4h4v1h-4zM4 5h4v1h-4zM1 6h10v1h-10zM2 7h8v1h-8zM3 8h6v1h-6zM4 9h4v1h-4zM5 10h2v1h-2z"
      />
    </svg>
    12% this round</span
  >
</div>
<div class="benos-pixel-stat">
  <span class="benos-pixel-stat__label">Level</span>
  <span class="benos-pixel-stat__value">12</span>
  <span class="benos-pixel-stat__change">No change</span>
</div>
```

| Class                            | What it does                                       |
| -------------------------------- | -------------------------------------------------- |
| `benos-pixel-stat`               | The box around the stat.                           |
| `benos-pixel-stat__label`        | The small label above the number.                  |
| `benos-pixel-stat__value`        | The big number.                                    |
| `benos-pixel-stat__change`       | The small line under the number. Muted by default. |
| `benos-pixel-stat__change--up`   | Green, for a rise.                                 |
| `benos-pixel-stat__change--down` | Red, for a fall.                                   |

## Avatar

A square avatar that shows initials or an image, with an optional status corner.

```sh
npx benos add pixel-avatar
```

**Sizes.**

```html
<span
  class="benos-pixel-avatar benos-pixel-avatar--small"
  role="img"
  aria-label="Mira"
  >Mi</span
>
<span class="benos-pixel-avatar" role="img" aria-label="Otto">Ot</span>
<span
  class="benos-pixel-avatar benos-pixel-avatar--large benos-pixel-avatar--ink"
  role="img"
  aria-label="Juno"
  >Ju</span
>
```

**With an image.** Small pixel art is scaled up without blurring.

```html
<span class="benos-pixel-avatar benos-pixel-avatar--large"
  ><img
    class="benos-pixel-avatar__image"
    src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAKUlEQVR42mO45CyFFTHglPh00A+IZKXV0BiEJDARA7IqZE0Io+CIgFEAUg1iw2jn7TcAAAAASUVORK5CYII="
    alt="Mira"
/></span>
<span class="benos-pixel-avatar"
  ><img
    class="benos-pixel-avatar__image"
    src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAKUlEQVR42mO45CyFFTHglPh00A+IZKXV0BiEJDARA7IqZE0Io+CIgFEAUg1iw2jn7TcAAAAASUVORK5CYII="
    alt="Mira"
/></span>
```

**With a status.**

```html
<span class="benos-pixel-avatar" role="img" aria-label="Mira, online"
  >Mi<span class="benos-pixel-avatar__status"></span
></span>
<span
  class="benos-pixel-avatar benos-pixel-avatar--ink"
  role="img"
  aria-label="Otto, away"
  >Ot<span
    class="benos-pixel-avatar__status benos-pixel-avatar__status--away"
  ></span
></span>
<span class="benos-pixel-avatar" role="img" aria-label="Juno, busy"
  >Ju<span
    class="benos-pixel-avatar__status benos-pixel-avatar__status--busy"
  ></span
></span>
```

| Class                              | What it does                                            |
| ---------------------------------- | ------------------------------------------------------- |
| `benos-pixel-avatar`               | The avatar. Put one or two initials or an image inside. |
| `benos-pixel-avatar--small`        | 28px instead of 40px.                                   |
| `benos-pixel-avatar--large`        | 56px instead of 40px.                                   |
| `benos-pixel-avatar--ink`          | Dark fill instead of the accent colour.                 |
| `benos-pixel-avatar__image`        | An image that fills the avatar.                         |
| `benos-pixel-avatar__status`       | A square in the corner. Green, for online.              |
| `benos-pixel-avatar__status--away` | Grey status square.                                     |
| `benos-pixel-avatar__status--busy` | Red status square.                                      |

## Avatar group

A row of overlapping avatars, with a tile at the end that counts the ones not shown.

```sh
npx benos add pixel-avatar-group
```

Also adds `pixel-avatar`, which its styles or its examples use.

**Basic.**

```html
<ul class="benos-pixel-avatar-group" aria-label="Party members">
  <li class="benos-pixel-avatar">Mi</li>
  <li class="benos-pixel-avatar benos-pixel-avatar--ink">Ot</li>
  <li class="benos-pixel-avatar">Ju</li>
  <li class="benos-pixel-avatar benos-pixel-avatar-group__more">+3</li>
</ul>
```

**Small.** The group works with any avatar size.

```html
<ul class="benos-pixel-avatar-group" aria-label="Online now">
  <li
    class="benos-pixel-avatar benos-pixel-avatar--small benos-pixel-avatar--ink"
  >
    Ot
  </li>
  <li class="benos-pixel-avatar benos-pixel-avatar--small">Ju</li>
  <li
    class="benos-pixel-avatar benos-pixel-avatar--small benos-pixel-avatar-group__more"
  >
    +8
  </li>
</ul>
```

| Class                            | What it does                                  |
| -------------------------------- | --------------------------------------------- |
| `benos-pixel-avatar-group`       | Wraps the avatars and makes them overlap.     |
| `benos-pixel-avatar-group__more` | The count tile. Add it to the last bk-avatar. |
| `benos-pixel-avatar`             | Each avatar in the group.                     |

## Tag

A small flat label for categories. Lighter than a badge, with an optional dot.

```sh
npx benos add pixel-tag
```

**Colours.**

```html
<span class="benos-pixel-tag">Puzzle</span>
<span class="benos-pixel-tag benos-pixel-tag--accent">Action</span>
<span class="benos-pixel-tag benos-pixel-tag--success">Co-op</span>
<span class="benos-pixel-tag benos-pixel-tag--danger">Hard</span>
```

**With a dot.**

```html
<span class="benos-pixel-tag benos-pixel-tag--success"
  ><span class="benos-pixel-tag__dot"></span>Online</span
>
<span class="benos-pixel-tag benos-pixel-tag--danger"
  ><span class="benos-pixel-tag__dot"></span>Build failed</span
>
<span class="benos-pixel-tag"
  ><span class="benos-pixel-tag__dot"></span>Draft</span
>
```

| Class                      | What it does                                       |
| -------------------------- | -------------------------------------------------- |
| `benos-pixel-tag`          | The tag. Grey by default.                          |
| `benos-pixel-tag--accent`  | Accent tint.                                       |
| `benos-pixel-tag--success` | Green tint.                                        |
| `benos-pixel-tag--danger`  | Red tint.                                          |
| `benos-pixel-tag__dot`     | A small square before the text, in the tag colour. |

## Kbd

A keyboard key cap, for showing shortcuts and controls.

```sh
npx benos add pixel-kbd
```

**Keys and a combination.**

```html
<span
  ><kbd class="benos-pixel-kbd">Ctrl</kbd> +
  <kbd class="benos-pixel-kbd">S</kbd></span
>
<span><kbd class="benos-pixel-kbd">Esc</kbd></span>
```

**Movement keys.** The dark and small variants.

```html
<span
  ><kbd class="benos-pixel-kbd benos-pixel-kbd--dark">W</kbd>
  <kbd class="benos-pixel-kbd benos-pixel-kbd--dark">A</kbd>
  <kbd class="benos-pixel-kbd benos-pixel-kbd--dark">S</kbd>
  <kbd class="benos-pixel-kbd benos-pixel-kbd--dark">D</kbd> to move</span
>
<span
  ><kbd class="benos-pixel-kbd benos-pixel-kbd--small">Space</kbd> to jump</span
>
```

| Class                    | What it does                                  |
| ------------------------ | --------------------------------------------- |
| `benos-pixel-kbd`        | One key. Put it on a kbd element.             |
| `benos-pixel-kbd--dark`  | Dark key with light text.                     |
| `benos-pixel-kbd--small` | A smaller key, for use inside a line of text. |

## Code block

A dark block for code, with an optional title bar and line numbers.

```sh
npx benos add pixel-code-block
```

**Basic.**

```html
<div class="benos-pixel-code-block">
  <pre class="benos-pixel-code-block__body" tabindex="0"><code>const player = {
  name: 'Mira',
  level: 12,
};</code></pre>
</div>
```

**With a title and line numbers.** Wrap each line in a span. The numbers come from a CSS counter.

```html
<div class="benos-pixel-code-block benos-pixel-code-block--numbered">
  <div class="benos-pixel-code-block__title">save.ts</div>
  <pre class="benos-pixel-code-block__body" tabindex="0"><code>
    <span class="benos-pixel-code-block__line">function save(slot: number) {</span>
    <span class="benos-pixel-code-block__line">  const data = JSON.stringify(state);</span>
    <span class="benos-pixel-code-block__line">  localStorage.setItem('slot-' + slot, data);</span>
    <span class="benos-pixel-code-block__line">}</span>
  </code></pre>
</div>
```

| Class                              | What it does                                                           |
| ---------------------------------- | ---------------------------------------------------------------------- |
| `benos-pixel-code-block`           | The dark box around the code.                                          |
| `benos-pixel-code-block__title`    | An optional bar at the top, for a file name.                           |
| `benos-pixel-code-block__body`     | The code area. Put it on a pre. Long lines scroll sideways.            |
| `benos-pixel-code-block--numbered` | Turns on line numbers. Needs each line wrapped in bk-code-block__line. |
| `benos-pixel-code-block__line`     | One line of code, used for line numbers.                               |

## Blockquote

A quote with a thick accent bar on the left and a line saying who said it.

```sh
npx benos add pixel-blockquote
```

**Basic.**

```html
<blockquote class="benos-pixel-blockquote">
  <p class="benos-pixel-blockquote__text">
    It is dangerous to go alone. Take a rubber duck.
  </p>
  <footer class="benos-pixel-blockquote__cite">Old man, level 1</footer>
</blockquote>
```

**Boxed.**

```html
<blockquote class="benos-pixel-blockquote benos-pixel-blockquote--boxed">
  <p class="benos-pixel-blockquote__text">
    We shipped the whole menu without a single line of JavaScript.
  </p>
  <footer class="benos-pixel-blockquote__cite">Juno, lead developer</footer>
</blockquote>
```

| Class                           | What it does                          |
| ------------------------------- | ------------------------------------- |
| `benos-pixel-blockquote`        | The quote, with the accent bar.       |
| `benos-pixel-blockquote--boxed` | Adds a border, a fill and a shadow.   |
| `benos-pixel-blockquote__text`  | The quoted text.                      |
| `benos-pixel-blockquote__cite`  | The attribution line under the quote. |

## Timeline

A vertical list of events, with square markers joined by a line.

```sh
npx benos add pixel-timeline
```

**Basic.**

```html
<ol class="benos-pixel-timeline">
  <li class="benos-pixel-timeline__item benos-pixel-timeline__item--done">
    <span class="benos-pixel-timeline__title">Left the village</span>
    <span class="benos-pixel-timeline__time">Day 1</span>
  </li>
  <li class="benos-pixel-timeline__item benos-pixel-timeline__item--current">
    <span class="benos-pixel-timeline__title">Crossing the swamp</span>
    <span class="benos-pixel-timeline__time">Day 3</span>
  </li>
  <li class="benos-pixel-timeline__item">
    <span class="benos-pixel-timeline__title">Castle gate</span>
    <span class="benos-pixel-timeline__time">Not reached</span>
  </li>
</ol>
```

**With text.**

```html
<ol class="benos-pixel-timeline">
  <li class="benos-pixel-timeline__item benos-pixel-timeline__item--done">
    <span class="benos-pixel-timeline__title">v0.4 released</span>
    <span class="benos-pixel-timeline__time">12 Nov</span>
    <p class="benos-pixel-timeline__text">
      Adds the inventory screen and three new enemies.
    </p>
  </li>
  <li class="benos-pixel-timeline__item benos-pixel-timeline__item--done">
    <span class="benos-pixel-timeline__title">v0.3 released</span>
    <span class="benos-pixel-timeline__time">2 Oct</span>
    <p class="benos-pixel-timeline__text">Save slots and controller support.</p>
  </li>
</ol>
```

| Class                                 | What it does                             |
| ------------------------------------- | ---------------------------------------- |
| `benos-pixel-timeline`                | The list. Put it on an ol or ul.         |
| `benos-pixel-timeline__item`          | One event, with an empty marker.         |
| `benos-pixel-timeline__item--done`    | Fills the marker with the ink colour.    |
| `benos-pixel-timeline__item--current` | Fills the marker with the accent colour. |
| `benos-pixel-timeline__title`         | The name of the event.                   |
| `benos-pixel-timeline__time`          | Small muted date or time.                |
| `benos-pixel-timeline__text`          | An optional longer description.          |

## Calendar

A month grid with today and selected states. Each day is a button.

```sh
npx benos add pixel-calendar
```

Also adds `pixel-icon`, which its styles or its examples use.

**A month.** The 5th is today and the 14th is selected. Changing month or selection needs your own script.

```html
<div class="benos-pixel-calendar">
  <div class="benos-pixel-calendar__header">
    <button
      class="benos-pixel-calendar__nav"
      type="button"
      aria-label="Previous month"
    >
      <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M5 1h1v1h-1zM4 2h2v1h-2zM3 3h3v1h-3zM2 4h9v1h-9zM1 5h10v1h-10zM1 6h10v1h-10zM2 7h9v1h-9zM3 8h3v1h-3zM4 9h2v1h-2zM5 10h1v1h-1z"
        />
      </svg>
    </button>
    <h3 class="benos-pixel-calendar__title" id="demo-calendar-title">
      February 2027
    </h3>
    <button
      class="benos-pixel-calendar__nav"
      type="button"
      aria-label="Next month"
    >
      <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M6 1h1v1h-1zM6 2h2v1h-2zM6 3h3v1h-3zM1 4h9v1h-9zM1 5h10v1h-10zM1 6h10v1h-10zM1 7h9v1h-9zM6 8h3v1h-3zM6 9h2v1h-2zM6 10h1v1h-1z"
        />
      </svg>
    </button>
  </div>
  <table
    class="benos-pixel-calendar__grid"
    aria-labelledby="demo-calendar-title"
  >
    <thead>
      <tr>
        <th scope="col" abbr="Monday">Mo</th>
        <th scope="col" abbr="Tuesday">Tu</th>
        <th scope="col" abbr="Wednesday">We</th>
        <th scope="col" abbr="Thursday">Th</th>
        <th scope="col" abbr="Friday">Fr</th>
        <th scope="col" abbr="Saturday">Sa</th>
        <th scope="col" abbr="Sunday">Su</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <button class="benos-pixel-calendar__day" type="button">1</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">2</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">3</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">4</button>
        </td>
        <td>
          <button
            class="benos-pixel-calendar__day benos-pixel-calendar__day--today"
            type="button"
            aria-current="date"
          >
            5
          </button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">6</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">7</button>
        </td>
      </tr>
      <tr>
        <td>
          <button class="benos-pixel-calendar__day" type="button">8</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">9</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">10</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">11</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">12</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">13</button>
        </td>
        <td>
          <button
            class="benos-pixel-calendar__day benos-pixel-calendar__day--selected"
            type="button"
            aria-pressed="true"
          >
            14
          </button>
        </td>
      </tr>
      <tr>
        <td>
          <button class="benos-pixel-calendar__day" type="button">15</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">16</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">17</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">18</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">19</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">20</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">21</button>
        </td>
      </tr>
      <tr>
        <td>
          <button class="benos-pixel-calendar__day" type="button">22</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">23</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">24</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">25</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">26</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">27</button>
        </td>
        <td>
          <button class="benos-pixel-calendar__day" type="button">28</button>
        </td>
      </tr>
    </tbody>
  </table>
</div>
```

| Class                                 | What it does                                             |
| ------------------------------------- | -------------------------------------------------------- |
| `benos-pixel-calendar`                | The box around the month.                                |
| `benos-pixel-calendar__header`        | The dark bar with the month name and the arrows.         |
| `benos-pixel-calendar__title`         | The month name.                                          |
| `benos-pixel-calendar__nav`           | A previous or next button in the header.                 |
| `benos-pixel-calendar__grid`          | The table of days.                                       |
| `benos-pixel-calendar__day`           | One day. Put it on a button inside a table cell.         |
| `benos-pixel-calendar__day--today`    | Outlines today.                                          |
| `benos-pixel-calendar__day--selected` | Fills the chosen day. aria-pressed="true" does the same. |
| `benos-pixel-calendar__day--outside`  | Mutes a day that belongs to the month before or after.   |

## Bar chart

A simple bar chart made with CSS. Each bar gets its height from an inline --value.

```sh
npx benos add pixel-bar-chart
```

**Basic.** Set --value from 0 to 100 on each bar.

```html
<ul
  class="benos-pixel-bar-chart"
  role="img"
  aria-label="Coins earned per day: Monday 40, Tuesday 65, Wednesday 30, Thursday 90, Friday 55"
>
  <li class="benos-pixel-bar-chart__item">
    <span class="benos-pixel-bar-chart__bar" style="--value: 40"></span
    ><span class="benos-pixel-bar-chart__label">Mon</span>
  </li>
  <li class="benos-pixel-bar-chart__item">
    <span class="benos-pixel-bar-chart__bar" style="--value: 65"></span
    ><span class="benos-pixel-bar-chart__label">Tue</span>
  </li>
  <li class="benos-pixel-bar-chart__item">
    <span class="benos-pixel-bar-chart__bar" style="--value: 30"></span
    ><span class="benos-pixel-bar-chart__label">Wed</span>
  </li>
  <li class="benos-pixel-bar-chart__item">
    <span class="benos-pixel-bar-chart__bar" style="--value: 90"></span
    ><span class="benos-pixel-bar-chart__label">Thu</span>
  </li>
  <li class="benos-pixel-bar-chart__item">
    <span class="benos-pixel-bar-chart__bar" style="--value: 55"></span
    ><span class="benos-pixel-bar-chart__label">Fri</span>
  </li>
</ul>
```

**With values and colours.**

```html
<ul
  class="benos-pixel-bar-chart"
  role="img"
  aria-label="Wins by class: Mage 72, Rogue 48, Tank 100, Bard 15"
>
  <li class="benos-pixel-bar-chart__item">
    <span class="benos-pixel-bar-chart__bar" style="--value: 72"
      ><span class="benos-pixel-bar-chart__value">72</span></span
    ><span class="benos-pixel-bar-chart__label">Mage</span>
  </li>
  <li class="benos-pixel-bar-chart__item">
    <span class="benos-pixel-bar-chart__bar" style="--value: 48"
      ><span class="benos-pixel-bar-chart__value">48</span></span
    ><span class="benos-pixel-bar-chart__label">Rogue</span>
  </li>
  <li class="benos-pixel-bar-chart__item">
    <span
      class="benos-pixel-bar-chart__bar benos-pixel-bar-chart__bar--success"
      style="--value: 100"
      ><span class="benos-pixel-bar-chart__value">100</span></span
    ><span class="benos-pixel-bar-chart__label">Tank</span>
  </li>
  <li class="benos-pixel-bar-chart__item">
    <span
      class="benos-pixel-bar-chart__bar benos-pixel-bar-chart__bar--muted"
      style="--value: 15"
      ><span class="benos-pixel-bar-chart__value">15</span></span
    ><span class="benos-pixel-bar-chart__label">Bard</span>
  </li>
</ul>
```

| Class                                 | What it does                                                     |
| ------------------------------------- | ---------------------------------------------------------------- |
| `benos-pixel-bar-chart`               | The chart box. It is 150px tall; set a height to change that.    |
| `benos-pixel-bar-chart__item`         | One column, holding a bar and its label.                         |
| `benos-pixel-bar-chart__bar`          | The bar. Set its height with style="--value: 60", from 0 to 100. |
| `benos-pixel-bar-chart__bar--success` | Green bar.                                                       |
| `benos-pixel-bar-chart__bar--muted`   | Grey bar.                                                        |
| `benos-pixel-bar-chart__value`        | An optional number above the bar. Put it inside the bar.         |
| `benos-pixel-bar-chart__label`        | The label under the bar.                                         |

## Chat bubble

Message bubbles with a stepped pixel tail, for incoming and outgoing messages.

```sh
npx benos add pixel-chat-bubble
```

**A short chat.**

```html
<div class="benos-pixel-chat-bubble__thread">
  <div class="benos-pixel-chat-bubble">
    <span class="benos-pixel-chat-bubble__name">Mira</span>
    <p class="benos-pixel-chat-bubble__text">Ready for the boss?</p>
  </div>
  <div class="benos-pixel-chat-bubble benos-pixel-chat-bubble--out">
    <p class="benos-pixel-chat-bubble__text">One sec, buying potions.</p>
    <span class="benos-pixel-chat-bubble__time">20:14</span>
  </div>
</div>
```

**Single bubbles.** A bubble also works on its own, outside a thread.

```html
<div class="benos-pixel-chat-bubble">
  <p class="benos-pixel-chat-bubble__text">Press start to continue.</p>
</div>
```

| Class                             | What it does                                                         |
| --------------------------------- | -------------------------------------------------------------------- |
| `benos-pixel-chat-bubble`         | An incoming message, with the tail on the left.                      |
| `benos-pixel-chat-bubble--out`    | An outgoing message: accent colour, on the right, tail on the right. |
| `benos-pixel-chat-bubble__name`   | The sender name at the top.                                          |
| `benos-pixel-chat-bubble__text`   | The message text.                                                    |
| `benos-pixel-chat-bubble__time`   | A small time under the text.                                         |
| `benos-pixel-chat-bubble__thread` | Wraps a conversation and spaces the bubbles.                         |

## File item

A row for one file, with a type tile, the name, the size and an action.

```sh
npx benos add pixel-file-item
```

Also adds `pixel-button`, `pixel-icon`, which its styles or its examples use.

**Basic.**

```html
<div class="benos-pixel-file-item">
  <span class="benos-pixel-file-item__type" aria-hidden="true">PNG</span>
  <span class="benos-pixel-file-item__body">
    <span class="benos-pixel-file-item__name">hero-sprite.png</span>
    <span class="benos-pixel-file-item__size">PNG, 4 KB</span>
  </span>
  <button
    class="benos-pixel-button benos-pixel-button--small benos-pixel-button--ghost"
    type="button"
    aria-label="Download hero-sprite.png"
  >
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM5 3h2v1h-2zM5 4h2v1h-2zM2 5h8v1h-8zM3 6h6v1h-6zM4 7h4v1h-4zM5 8h2v1h-2zM1 10h10v1h-10z"
      />
    </svg>
  </button>
</div>
```

**Flat, with a remove action.**

```html
<div class="benos-pixel-file-item benos-pixel-file-item--flat">
  <span
    class="benos-pixel-file-item__type benos-pixel-file-item__type--accent"
    aria-hidden="true"
    >Sav</span
  >
  <span class="benos-pixel-file-item__body">
    <span class="benos-pixel-file-item__name"
      >slot-1-before-final-boss.sav</span
    >
    <span class="benos-pixel-file-item__size">Save file, 128 KB</span>
  </span>
  <button
    class="benos-pixel-button benos-pixel-button--small benos-pixel-button--ghost"
    type="button"
    aria-label="Remove slot-1-before-final-boss.sav"
  >
    <svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M1 1h2v1h-2zM9 1h2v1h-2zM1 2h3v1h-3zM8 2h3v1h-3zM2 3h3v1h-3zM7 3h3v1h-3zM3 4h6v1h-6zM4 5h4v1h-4zM4 6h4v1h-4zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM1 9h3v1h-3zM8 9h3v1h-3zM1 10h2v1h-2zM9 10h2v1h-2z"
      />
    </svg>
  </button>
</div>
```

| Class                                 | What it does                                                     |
| ------------------------------------- | ---------------------------------------------------------------- |
| `benos-pixel-file-item`               | The row.                                                         |
| `benos-pixel-file-item--flat`         | Removes the shadow.                                              |
| `benos-pixel-file-item__type`         | The square tile that shows the file type in up to three letters. |
| `benos-pixel-file-item__type--accent` | Accent coloured tile.                                            |
| `benos-pixel-file-item__body`         | The text column. It fills the free space.                        |
| `benos-pixel-file-item__name`         | The file name. Long names are cut off with an ellipsis.          |
| `benos-pixel-file-item__size`         | Small muted text for the size or type.                           |

## Digit counter

A row of separate boxed digits, like an arcade score or an odometer.

```sh
npx benos add pixel-digit-counter
```

**Score.** Leading zeros are dimmed so the real number stands out.

```html
<span class="benos-pixel-digit-counter" role="img" aria-label="Score 4,250">
  <span
    class="benos-pixel-digit-counter__digit benos-pixel-digit-counter__digit--dim"
    >0</span
  >
  <span
    class="benos-pixel-digit-counter__digit benos-pixel-digit-counter__digit--dim"
    >0</span
  >
  <span class="benos-pixel-digit-counter__digit">4</span>
  <span class="benos-pixel-digit-counter__digit">2</span>
  <span class="benos-pixel-digit-counter__digit">5</span>
  <span class="benos-pixel-digit-counter__digit">0</span>
</span>
```

**Light, with a separator.**

```html
<span
  class="benos-pixel-digit-counter benos-pixel-digit-counter--light"
  role="img"
  aria-label="Time left 02:45"
>
  <span class="benos-pixel-digit-counter__digit">0</span>
  <span class="benos-pixel-digit-counter__digit">2</span>
  <span class="benos-pixel-digit-counter__separator">:</span>
  <span class="benos-pixel-digit-counter__digit">4</span>
  <span class="benos-pixel-digit-counter__digit">5</span>
</span>
```

**Sizes.**

```html
<span
  class="benos-pixel-digit-counter benos-pixel-digit-counter--small"
  role="img"
  aria-label="Lives 03"
>
  <span class="benos-pixel-digit-counter__digit">0</span>
  <span class="benos-pixel-digit-counter__digit">3</span>
</span>
<span
  class="benos-pixel-digit-counter benos-pixel-digit-counter--large"
  role="img"
  aria-label="Combo 12"
>
  <span class="benos-pixel-digit-counter__digit">1</span>
  <span class="benos-pixel-digit-counter__digit">2</span>
</span>
```

| Class                                   | What it does                            |
| --------------------------------------- | --------------------------------------- |
| `benos-pixel-digit-counter`             | The row of digits.                      |
| `benos-pixel-digit-counter__digit`      | One boxed digit.                        |
| `benos-pixel-digit-counter__digit--dim` | Dims a digit. Use it for leading zeros. |
| `benos-pixel-digit-counter__separator`  | A comma, colon or point between digits. |
| `benos-pixel-digit-counter--light`      | Light boxes with dark digits.           |
| `benos-pixel-digit-counter--small`      | Smaller digits.                         |
| `benos-pixel-digit-counter--large`      | Larger digits.                          |

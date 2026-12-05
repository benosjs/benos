# Pixel set: navigation

13 pixel components. Each is a stylesheet plus markup to copy. See the [pixel set guide](../pixel.md) for how to add and restyle them.

- [Navbar](#navbar)
- [Breadcrumb](#breadcrumb)
- [Pagination](#pagination)
- [Menu](#menu)
- [Dropdown](#dropdown)
- [Side nav](#side-nav)
- [Bottom bar](#bottom-bar)
- [Stepper](#stepper)
- [Table of contents](#table-of-contents)
- [Command box](#command-box)
- [Tree](#tree)
- [Footer nav](#footer-nav)
- [Context menu](#context-menu)

## Navbar

A top bar with a brand on the left and page links on the right.

```sh
npx benos add pixel-navbar
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.** Mark the current page with aria-current="page".

```html
<nav class="benos-pixel-navbar" aria-label="Main">
  <a class="benos-pixel-navbar__brand" href="#">Dungeon</a>
  <ul class="benos-pixel-navbar__links">
    <li>
      <a class="benos-pixel-navbar__link" href="#" aria-current="page">Play</a>
    </li>
    <li><a class="benos-pixel-navbar__link" href="#">Shop</a></li>
    <li><a class="benos-pixel-navbar__link" href="#">Help</a></li>
  </ul>
</nav>
```

**With an icon and more links.**

```html
<nav class="benos-pixel-navbar" aria-label="Site">
  <a class="benos-pixel-navbar__brand" href="#"
    ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
      />
    </svg>
    Star Forge</a
  >
  <ul class="benos-pixel-navbar__links">
    <li><a class="benos-pixel-navbar__link" href="#">Home</a></li>
    <li>
      <a class="benos-pixel-navbar__link" href="#" aria-current="page"
        >Levels</a
      >
    </li>
    <li><a class="benos-pixel-navbar__link" href="#">Scores</a></li>
    <li><a class="benos-pixel-navbar__link" href="#">Settings</a></li>
  </ul>
</nav>
```

| Class                       | What it does                                       |
| --------------------------- | -------------------------------------------------- |
| `benos-pixel-navbar`        | The bar. Put it on a nav element.                  |
| `benos-pixel-navbar__brand` | The site or game name on the left.                 |
| `benos-pixel-navbar__links` | The list of links on the right.                    |
| `benos-pixel-navbar__link`  | One link. aria-current="page" adds the accent bar. |

## Breadcrumb

A trail of links showing where the current page sits. The last item is the page itself.

```sh
npx benos add pixel-breadcrumb
```

**Basic.**

```html
<nav aria-label="Breadcrumb">
  <ol class="benos-pixel-breadcrumb">
    <li class="benos-pixel-breadcrumb__item">
      <a class="benos-pixel-breadcrumb__link" href="#">World 1</a>
    </li>
    <li class="benos-pixel-breadcrumb__item">
      <a class="benos-pixel-breadcrumb__link" href="#">Castle</a>
    </li>
    <li class="benos-pixel-breadcrumb__item">
      <span class="benos-pixel-breadcrumb__current" aria-current="page"
        >Boss room</span
      >
    </li>
  </ol>
</nav>
```

**Slash separator.**

```html
<nav aria-label="File path">
  <ol class="benos-pixel-breadcrumb benos-pixel-breadcrumb--slash">
    <li class="benos-pixel-breadcrumb__item">
      <a class="benos-pixel-breadcrumb__link" href="#">assets</a>
    </li>
    <li class="benos-pixel-breadcrumb__item">
      <a class="benos-pixel-breadcrumb__link" href="#">sprites</a>
    </li>
    <li class="benos-pixel-breadcrumb__item">
      <span class="benos-pixel-breadcrumb__current" aria-current="page"
        >hero.png</span
      >
    </li>
  </ol>
</nav>
```

| Class                             | What it does                                             |
| --------------------------------- | -------------------------------------------------------- |
| `benos-pixel-breadcrumb`          | The list. Put it on an ol inside a nav.                  |
| `benos-pixel-breadcrumb--slash`   | Uses a slash between items instead of the pixel chevron. |
| `benos-pixel-breadcrumb__item`    | One step in the trail. The separator is drawn before it. |
| `benos-pixel-breadcrumb__link`    | A link to an earlier page.                               |
| `benos-pixel-breadcrumb__current` | The current page, shown as plain text.                   |

## Pagination

Previous and next buttons with numbered pages. The current page is filled.

```sh
npx benos add pixel-pagination
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.**

```html
<nav aria-label="Score pages">
  <ul class="benos-pixel-pagination">
    <li>
      <a
        class="benos-pixel-pagination__page"
        href="#"
        aria-label="Previous page"
        ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M5 1h1v1h-1zM4 2h2v1h-2zM3 3h3v1h-3zM2 4h9v1h-9zM1 5h10v1h-10zM1 6h10v1h-10zM2 7h9v1h-9zM3 8h3v1h-3zM4 9h2v1h-2zM5 10h1v1h-1z"
          /></svg
      ></a>
    </li>
    <li><a class="benos-pixel-pagination__page" href="#">1</a></li>
    <li>
      <a class="benos-pixel-pagination__page" href="#" aria-current="page">2</a>
    </li>
    <li><a class="benos-pixel-pagination__page" href="#">3</a></li>
    <li>
      <a class="benos-pixel-pagination__page" href="#" aria-label="Next page"
        ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M6 1h1v1h-1zM6 2h2v1h-2zM6 3h3v1h-3zM1 4h9v1h-9zM1 5h10v1h-10zM1 6h10v1h-10zM1 7h9v1h-9zM6 8h3v1h-3zM6 9h2v1h-2zM6 10h1v1h-1z"
          /></svg
      ></a>
    </li>
  </ul>
</nav>
```

**With a gap and a disabled button.** On the first page, mark the previous button with aria-disabled="true".

```html
<nav aria-label="Level pages">
  <ul class="benos-pixel-pagination">
    <li>
      <a
        class="benos-pixel-pagination__page"
        aria-disabled="true"
        aria-label="Previous page"
        ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M5 1h1v1h-1zM4 2h2v1h-2zM3 3h3v1h-3zM2 4h9v1h-9zM1 5h10v1h-10zM1 6h10v1h-10zM2 7h9v1h-9zM3 8h3v1h-3zM4 9h2v1h-2zM5 10h1v1h-1z"
          /></svg
      ></a>
    </li>
    <li>
      <a class="benos-pixel-pagination__page" href="#" aria-current="page">1</a>
    </li>
    <li><a class="benos-pixel-pagination__page" href="#">2</a></li>
    <li><a class="benos-pixel-pagination__page" href="#">3</a></li>
    <li><span class="benos-pixel-pagination__gap">...</span></li>
    <li><a class="benos-pixel-pagination__page" href="#">12</a></li>
    <li>
      <a class="benos-pixel-pagination__page" href="#" aria-label="Next page"
        ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M6 1h1v1h-1zM6 2h2v1h-2zM6 3h3v1h-3zM1 4h9v1h-9zM1 5h10v1h-10zM1 6h10v1h-10zM1 7h9v1h-9zM6 8h3v1h-3zM6 9h2v1h-2zM6 10h1v1h-1z"
          /></svg
      ></a>
    </li>
  </ul>
</nav>
```

| Class                          | What it does                                                                 |
| ------------------------------ | ---------------------------------------------------------------------------- |
| `benos-pixel-pagination`       | The row of page buttons. Put it on a ul inside a nav.                        |
| `benos-pixel-pagination__page` | One button. aria-current="page" fills it, aria-disabled="true" greys it out. |
| `benos-pixel-pagination__gap`  | The dots that stand in for skipped pages.                                    |

## Menu

A vertical list of actions or links, with a current item, a divider and a disabled item.

```sh
npx benos add pixel-menu
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.**

```html
<ul class="benos-pixel-menu">
  <li>
    <a class="benos-pixel-menu__item" href="#" aria-current="page">Continue</a>
  </li>
  <li><a class="benos-pixel-menu__item" href="#">New game</a></li>
  <li>
    <button class="benos-pixel-menu__item" type="button" disabled>
      Load game
    </button>
  </li>
  <li class="benos-pixel-menu__divider" role="separator"></li>
  <li><a class="benos-pixel-menu__item" href="#">Quit</a></li>
</ul>
```

**With icons.**

```html
<ul class="benos-pixel-menu">
  <li>
    <a class="benos-pixel-menu__item" href="#"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M4 1h4v1h-4zM3 2h6v1h-6zM3 3h6v1h-6zM3 4h6v1h-6zM4 5h4v1h-4zM2 7h8v1h-8zM1 8h10v1h-10zM1 9h10v1h-10zM1 10h10v1h-10z"
        />
      </svg>
      Profile</a
    >
  </li>
  <li>
    <a class="benos-pixel-menu__item" href="#"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M3 1h6v1h-6zM2 2h1v1h-1zM9 2h1v1h-1zM1 3h1v1h-1zM5 3h2v1h-2zM10 3h1v1h-1zM1 4h1v1h-1zM5 4h2v1h-2zM10 4h1v1h-1zM1 5h1v1h-1zM5 5h2v1h-2zM10 5h1v1h-1zM1 6h1v1h-1zM5 6h2v1h-2zM10 6h1v1h-1zM1 7h1v1h-1zM5 7h2v1h-2zM10 7h1v1h-1zM1 8h1v1h-1zM5 8h2v1h-2zM10 8h1v1h-1zM2 9h1v1h-1zM9 9h1v1h-1zM3 10h6v1h-6z"
        />
      </svg>
      Wallet</a
    >
  </li>
  <li>
    <a class="benos-pixel-menu__item" href="#"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M5 1h2v1h-2zM5 2h2v1h-2zM5 3h2v1h-2zM5 4h2v1h-2zM2 5h8v1h-8zM3 6h6v1h-6zM4 7h4v1h-4zM5 8h2v1h-2zM1 10h10v1h-10z"
        />
      </svg>
      Export save</a
    >
  </li>
</ul>
```

| Class                       | What it does                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------------- |
| `benos-pixel-menu`          | The raised panel that holds the items. Put it on a ul.                                   |
| `benos-pixel-menu__item`    | One row, on a link or button. aria-current marks the current one, disabled greys it out. |
| `benos-pixel-menu__divider` | A line between groups of items.                                                          |

## Dropdown

A button that opens a small menu panel below it. Built on details and summary.

```sh
npx benos add pixel-dropdown
```

**Basic.** Add the open attribute to show the panel from the start.

```html
<details class="benos-pixel-dropdown" open>
  <summary class="benos-pixel-dropdown__toggle">Difficulty</summary>
  <ul class="benos-pixel-dropdown__panel">
    <li><a class="benos-pixel-dropdown__item" href="#">Easy</a></li>
    <li><a class="benos-pixel-dropdown__item" href="#">Normal</a></li>
    <li><a class="benos-pixel-dropdown__item" href="#">Hard</a></li>
  </ul>
</details>
```

**Closed, with buttons.**

```html
<details class="benos-pixel-dropdown">
  <summary class="benos-pixel-dropdown__toggle">Save slot 1</summary>
  <ul class="benos-pixel-dropdown__panel">
    <li>
      <button class="benos-pixel-dropdown__item" type="button">Rename</button>
    </li>
    <li>
      <button class="benos-pixel-dropdown__item" type="button">
        Copy to slot 2
      </button>
    </li>
    <li>
      <button class="benos-pixel-dropdown__item" type="button">Delete</button>
    </li>
  </ul>
</details>
```

| Class                          | What it does                                             |
| ------------------------------ | -------------------------------------------------------- |
| `benos-pixel-dropdown`         | The wrapper. Put it on a details element.                |
| `benos-pixel-dropdown--end`    | Lines the panel up with the right edge of the button.    |
| `benos-pixel-dropdown__toggle` | The button, on the summary element. Shows a pixel arrow. |
| `benos-pixel-dropdown__panel`  | The raised panel that appears below the button.          |
| `benos-pixel-dropdown__item`   | One row in the panel, on a link or button.               |

## Side nav

A vertical navigation with section headings. A thick bar marks the current page.

```sh
npx benos add pixel-side-nav
```

**Basic.**

```html
<nav class="benos-pixel-side-nav" aria-label="Docs">
  <h4 class="benos-pixel-side-nav__heading">Guide</h4>
  <ul class="benos-pixel-side-nav__list">
    <li><a class="benos-pixel-side-nav__link" href="#">Install</a></li>
    <li>
      <a class="benos-pixel-side-nav__link" href="#" aria-current="page"
        >Theming</a
      >
    </li>
  </ul>
  <h4 class="benos-pixel-side-nav__heading">Parts</h4>
  <ul class="benos-pixel-side-nav__list">
    <li><a class="benos-pixel-side-nav__link" href="#">Buttons</a></li>
    <li><a class="benos-pixel-side-nav__link" href="#">Cards</a></li>
  </ul>
</nav>
```

| Class                           | What it does                                                   |
| ------------------------------- | -------------------------------------------------------------- |
| `benos-pixel-side-nav`          | The wrapper. Put it on a nav element.                          |
| `benos-pixel-side-nav__heading` | A small heading above a group of links.                        |
| `benos-pixel-side-nav__list`    | A group of links.                                              |
| `benos-pixel-side-nav__link`    | One link. aria-current="page" adds the accent bar on the left. |

## Bottom bar

A mobile style tab bar with an icon and a label for each destination.

```sh
npx benos add pixel-bottom-bar
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.** The bar sits in normal flow. Add your own positioning to pin it to the screen edge.

```html
<nav class="benos-pixel-bottom-bar" aria-label="Sections">
  <ul class="benos-pixel-bottom-bar__list">
    <li>
      <a class="benos-pixel-bottom-bar__item" href="#" aria-current="page"
        ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M5 1h2v1h-2zM4 2h4v1h-4zM3 3h6v1h-6zM2 4h8v1h-8zM1 5h10v1h-10zM2 6h8v1h-8zM2 7h3v1h-3zM7 7h3v1h-3zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h3v1h-3zM7 9h3v1h-3zM2 10h3v1h-3zM7 10h3v1h-3z"
          /></svg
        ><span>Home</span></a
      >
    </li>
    <li>
      <a class="benos-pixel-bottom-bar__item" href="#"
        ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M3 1h4v1h-4zM2 2h1v1h-1zM7 2h1v1h-1zM1 3h1v1h-1zM8 3h1v1h-1zM1 4h1v1h-1zM8 4h1v1h-1zM1 5h1v1h-1zM8 5h1v1h-1zM1 6h1v1h-1zM8 6h1v1h-1zM2 7h1v1h-1zM7 7h2v1h-2zM3 8h4v1h-4zM8 8h2v1h-2zM9 9h2v1h-2zM10 10h1v1h-1z"
          /></svg
        ><span>Find</span></a
      >
    </li>
    <li>
      <a class="benos-pixel-bottom-bar__item" href="#"
        ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
          /></svg
        ><span>Saved</span></a
      >
    </li>
    <li>
      <a class="benos-pixel-bottom-bar__item" href="#"
        ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M4 1h4v1h-4zM3 2h6v1h-6zM3 3h6v1h-6zM3 4h6v1h-6zM4 5h4v1h-4zM2 7h8v1h-8zM1 8h10v1h-10zM1 9h10v1h-10zM1 10h10v1h-10z"
          /></svg
        ><span>You</span></a
      >
    </li>
  </ul>
</nav>
```

| Class                          | What it does                                                            |
| ------------------------------ | ----------------------------------------------------------------------- |
| `benos-pixel-bottom-bar`       | The bar. Put it on a nav element.                                       |
| `benos-pixel-bottom-bar__list` | The row of items, on a ul. Items share the width evenly.                |
| `benos-pixel-bottom-bar__item` | One link with an icon above a label. aria-current="page" highlights it. |

## Stepper

Numbered steps in a row joined by lines, showing which are done, current and still to come.

```sh
npx benos add pixel-stepper
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.**

```html
<ol class="benos-pixel-stepper" aria-label="Setup progress">
  <li class="benos-pixel-stepper__step benos-pixel-stepper__step--done">
    <span class="benos-pixel-stepper__marker">1</span>
    <span class="benos-pixel-stepper__label">Hero</span>
  </li>
  <li
    class="benos-pixel-stepper__step benos-pixel-stepper__step--current"
    aria-current="step"
  >
    <span class="benos-pixel-stepper__marker">2</span>
    <span class="benos-pixel-stepper__label">Class</span>
  </li>
  <li class="benos-pixel-stepper__step">
    <span class="benos-pixel-stepper__marker">3</span>
    <span class="benos-pixel-stepper__label">Start</span>
  </li>
</ol>
```

**With ticks for finished steps.**

```html
<ol class="benos-pixel-stepper" aria-label="Release progress">
  <li class="benos-pixel-stepper__step benos-pixel-stepper__step--done">
    <span class="benos-pixel-stepper__marker"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M10 2h2v1h-2zM9 3h2v1h-2zM8 4h2v1h-2zM7 5h2v1h-2zM0 6h2v1h-2zM6 6h2v1h-2zM1 7h2v1h-2zM5 7h2v1h-2zM2 8h4v1h-4zM3 9h2v1h-2z"
        /></svg
    ></span>
    <span class="benos-pixel-stepper__label">Build</span>
  </li>
  <li class="benos-pixel-stepper__step benos-pixel-stepper__step--done">
    <span class="benos-pixel-stepper__marker"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M10 2h2v1h-2zM9 3h2v1h-2zM8 4h2v1h-2zM7 5h2v1h-2zM0 6h2v1h-2zM6 6h2v1h-2zM1 7h2v1h-2zM5 7h2v1h-2zM2 8h4v1h-4zM3 9h2v1h-2z"
        /></svg
    ></span>
    <span class="benos-pixel-stepper__label">Test</span>
  </li>
  <li
    class="benos-pixel-stepper__step benos-pixel-stepper__step--current"
    aria-current="step"
  >
    <span class="benos-pixel-stepper__marker">3</span>
    <span class="benos-pixel-stepper__label">Review</span>
  </li>
  <li class="benos-pixel-stepper__step">
    <span class="benos-pixel-stepper__marker">4</span>
    <span class="benos-pixel-stepper__label">Ship</span>
  </li>
</ol>
```

| Class                                | What it does                                                         |
| ------------------------------------ | -------------------------------------------------------------------- |
| `benos-pixel-stepper`                | The row of steps. Put it on an ol.                                   |
| `benos-pixel-stepper__step`          | One step. On its own it is an upcoming step.                         |
| `benos-pixel-stepper__step--done`    | A finished step. Its marker is filled and the line after it is dark. |
| `benos-pixel-stepper__step--current` | The step in progress, in the accent colour.                          |
| `benos-pixel-stepper__marker`        | The numbered square.                                                 |
| `benos-pixel-stepper__label`         | The text under the marker.                                           |

## Table of contents

An "on this page" list of section links with nested levels and a current item.

```sh
npx benos add pixel-toc
```

**Basic.**

```html
<nav class="benos-pixel-toc" aria-labelledby="demo-toc-title">
  <h4 class="benos-pixel-toc__title" id="demo-toc-title">On this page</h4>
  <ul class="benos-pixel-toc__list">
    <li><a class="benos-pixel-toc__link" href="#">Controls</a></li>
    <li>
      <a class="benos-pixel-toc__link" href="#">Combat</a>
      <ul class="benos-pixel-toc__list">
        <li>
          <a class="benos-pixel-toc__link" href="#" aria-current="location"
            >Blocking</a
          >
        </li>
        <li><a class="benos-pixel-toc__link" href="#">Combos</a></li>
      </ul>
    </li>
    <li><a class="benos-pixel-toc__link" href="#">Saving</a></li>
  </ul>
</nav>
```

| Class                    | What it does                                                     |
| ------------------------ | ---------------------------------------------------------------- |
| `benos-pixel-toc`        | The wrapper. Put it on a nav element.                            |
| `benos-pixel-toc__title` | The small heading above the list.                                |
| `benos-pixel-toc__list`  | A list of links. Nest one inside a list item for a second level. |
| `benos-pixel-toc__link`  | One link. aria-current marks the section being read.             |

## Command box

The look of a command palette: a search input above a list of results with key hints.

```sh
npx benos add pixel-command-box
```

**Basic.** This is the styling only. Filtering and keyboard control need your own script.

```html
<div class="benos-pixel-command-box">
  <input
    class="benos-pixel-command-box__input"
    type="search"
    placeholder="Type a command"
    aria-label="Search commands"
  />
  <ul class="benos-pixel-command-box__list">
    <li>
      <button
        class="benos-pixel-command-box__item benos-pixel-command-box__item--active"
        type="button"
      >
        Save game <kbd class="benos-pixel-command-box__hint">Ctrl S</kbd>
      </button>
    </li>
    <li>
      <button class="benos-pixel-command-box__item" type="button">
        Open map <kbd class="benos-pixel-command-box__hint">M</kbd>
      </button>
    </li>
    <li>
      <button class="benos-pixel-command-box__item" type="button">
        Inventory <kbd class="benos-pixel-command-box__hint">I</kbd>
      </button>
    </li>
  </ul>
</div>
```

| Class                                   | What it does                                         |
| --------------------------------------- | ---------------------------------------------------- |
| `benos-pixel-command-box`               | The raised box that holds the input and the results. |
| `benos-pixel-command-box__input`        | The search input along the top.                      |
| `benos-pixel-command-box__list`         | The list of results.                                 |
| `benos-pixel-command-box__item`         | One result, on a button or link.                     |
| `benos-pixel-command-box__item--active` | The highlighted result, the one Enter would run.     |
| `benos-pixel-command-box__hint`         | The keyboard shortcut on the right of a result.      |

## Tree

A nested list with pixel connector lines. Folders open and close without a script.

```sh
npx benos add pixel-tree
```

**Basic.**

```html
<ul class="benos-pixel-tree" aria-label="Project files">
  <li class="benos-pixel-tree__item">
    <details open>
      <summary class="benos-pixel-tree__label">sprites</summary>
      <ul class="benos-pixel-tree__group">
        <li class="benos-pixel-tree__item">
          <a class="benos-pixel-tree__label" href="#" aria-current="page"
            >hero.png</a
          >
        </li>
        <li class="benos-pixel-tree__item">
          <a class="benos-pixel-tree__label" href="#">slime.png</a>
        </li>
      </ul>
    </details>
  </li>
  <li class="benos-pixel-tree__item">
    <details>
      <summary class="benos-pixel-tree__label">sounds</summary>
      <ul class="benos-pixel-tree__group">
        <li class="benos-pixel-tree__item">
          <a class="benos-pixel-tree__label" href="#">jump.wav</a>
        </li>
      </ul>
    </details>
  </li>
  <li class="benos-pixel-tree__item">
    <a class="benos-pixel-tree__label" href="#">game.ts</a>
  </li>
</ul>
```

**Folders inside folders.**

```html
<ul class="benos-pixel-tree" aria-label="Skill tree">
  <li class="benos-pixel-tree__item">
    <details open>
      <summary class="benos-pixel-tree__label">Warrior</summary>
      <ul class="benos-pixel-tree__group">
        <li class="benos-pixel-tree__item">
          <details open>
            <summary class="benos-pixel-tree__label">Sword</summary>
            <ul class="benos-pixel-tree__group">
              <li class="benos-pixel-tree__item">
                <a class="benos-pixel-tree__label" href="#">Slash</a>
              </li>
              <li class="benos-pixel-tree__item">
                <a class="benos-pixel-tree__label" href="#">Parry</a>
              </li>
            </ul>
          </details>
        </li>
        <li class="benos-pixel-tree__item">
          <details>
            <summary class="benos-pixel-tree__label">Shield</summary>
            <ul class="benos-pixel-tree__group">
              <li class="benos-pixel-tree__item">
                <a class="benos-pixel-tree__label" href="#">Block</a>
              </li>
            </ul>
          </details>
        </li>
        <li class="benos-pixel-tree__item">
          <a class="benos-pixel-tree__label" href="#">War cry</a>
        </li>
      </ul>
    </details>
  </li>
</ul>
```

| Class                     | What it does                                                                  |
| ------------------------- | ----------------------------------------------------------------------------- |
| `benos-pixel-tree`        | The top level list. Put it on a ul.                                           |
| `benos-pixel-tree__item`  | One row, on an li. Holds a link, or a details element for a folder.           |
| `benos-pixel-tree__label` | The text of a row. On a summary it becomes a folder with a plus or minus box. |
| `benos-pixel-tree__group` | The nested list inside a folder. Draws the connector lines.                   |

## Footer nav

Columns of link lists with small headings, for the bottom of a page.

```sh
npx benos add pixel-footer-nav
```

**Basic.**

```html
<nav class="benos-pixel-footer-nav" aria-label="Footer">
  <div>
    <h4 class="benos-pixel-footer-nav__heading">Game</h4>
    <ul class="benos-pixel-footer-nav__list">
      <li><a class="benos-pixel-footer-nav__link" href="#">Play</a></li>
      <li><a class="benos-pixel-footer-nav__link" href="#">Patch notes</a></li>
      <li><a class="benos-pixel-footer-nav__link" href="#">Scores</a></li>
    </ul>
  </div>
  <div>
    <h4 class="benos-pixel-footer-nav__heading">Studio</h4>
    <ul class="benos-pixel-footer-nav__list">
      <li><a class="benos-pixel-footer-nav__link" href="#">About</a></li>
      <li><a class="benos-pixel-footer-nav__link" href="#">Devlog</a></li>
      <li><a class="benos-pixel-footer-nav__link" href="#">Contact</a></li>
    </ul>
  </div>
</nav>
```

| Class                             | What it does                                          |
| --------------------------------- | ----------------------------------------------------- |
| `benos-pixel-footer-nav`          | The grid of columns. Each direct child is one column. |
| `benos-pixel-footer-nav__heading` | The small heading above a column.                     |
| `benos-pixel-footer-nav__list`    | The list of links in a column.                        |
| `benos-pixel-footer-nav__link`    | One link. Muted until hovered.                        |

## Context menu

A compact raised menu with shortcut hints and a separator, as shown after a right click.

```sh
npx benos add pixel-context-menu
```

**Basic.** This is the styling only. Showing it at the pointer needs your own script.

```html
<ul class="benos-pixel-context-menu" role="menu" aria-label="Item actions">
  <li role="none">
    <button
      class="benos-pixel-context-menu__item"
      type="button"
      role="menuitem"
    >
      Equip <span class="benos-pixel-context-menu__shortcut">E</span>
    </button>
  </li>
  <li role="none">
    <button
      class="benos-pixel-context-menu__item"
      type="button"
      role="menuitem"
    >
      Inspect <span class="benos-pixel-context-menu__shortcut">Space</span>
    </button>
  </li>
  <li role="none">
    <button
      class="benos-pixel-context-menu__item"
      type="button"
      role="menuitem"
      disabled
    >
      Sell <span class="benos-pixel-context-menu__shortcut">S</span>
    </button>
  </li>
  <li class="benos-pixel-context-menu__separator" role="separator"></li>
  <li role="none">
    <button
      class="benos-pixel-context-menu__item benos-pixel-context-menu__item--danger"
      type="button"
      role="menuitem"
    >
      Drop <span class="benos-pixel-context-menu__shortcut">Del</span>
    </button>
  </li>
</ul>
```

| Class                                    | What it does                                       |
| ---------------------------------------- | -------------------------------------------------- |
| `benos-pixel-context-menu`               | The raised panel. Put it on a ul with role="menu". |
| `benos-pixel-context-menu__item`         | One row, on a button. Add disabled to grey it out. |
| `benos-pixel-context-menu__item--danger` | A destructive action, in the danger colour.        |
| `benos-pixel-context-menu__shortcut`     | The key hint on the right of a row.                |
| `benos-pixel-context-menu__separator`    | A line between groups of rows.                     |

# Pixel set: page sections

14 pixel components. Each is a stylesheet plus markup to copy. See the [pixel set guide](../pixel.md) for how to add and restyle them.

- [Hero](#hero)
- [Feature grid](#feature-grid)
- [Pricing](#pricing)
- [CTA band](#cta-band)
- [Testimonial](#testimonial)
- [FAQ](#faq)
- [Footer](#footer)
- [Logo row](#logo-row)
- [Stats band](#stats-band)
- [Steps](#steps)
- [Newsletter](#newsletter)
- [Team](#team)
- [Stepped divider](#stepped-divider)
- [Marquee](#marquee)

## Hero

The opening block of a page: a big heading, a line of text and one or two buttons.

```sh
npx benos add pixel-hero
```

Also adds `pixel-button`, `pixel-wall`, which its styles or its examples use.

**Left aligned.**

```html
<section class="benos-pixel-hero">
  <h2 class="benos-pixel-hero__title">Ship your game</h2>
  <p class="benos-pixel-hero__text">Sprites and UI in one kit.</p>
  <div class="benos-pixel-hero__actions">
    <a class="benos-pixel-button benos-pixel-button--primary" href="#">Start</a>
  </div>
</section>
```

**Centred with two buttons.** The heading grows with the width of the hero, not the window.

```html
<section class="benos-pixel-hero benos-pixel-hero--center">
  <p class="benos-pixel-hero__eyebrow">New in v2</p>
  <h2 class="benos-pixel-hero__title">Build a pixel world in an afternoon</h2>
  <p class="benos-pixel-hero__text">
    Sixty components, sixteen icons and a sprite library. Plain CSS, no build
    step.
  </p>
  <div class="benos-pixel-hero__actions">
    <a
      class="benos-pixel-button benos-pixel-button--primary benos-pixel-button--large"
      href="#"
      >New game</a
    >
    <a class="benos-pixel-button benos-pixel-button--large" href="#"
      >Read the docs</a
    >
  </div>
</section>
```

**On a pixel wall.** Add the wall classes to the same element for a grid background.

```html
<section
  class="benos-pixel-hero benos-pixel-hero--center benos-pixel-wall benos-pixel-wall--dark"
>
  <h2 class="benos-pixel-hero__title">Press start</h2>
  <p class="benos-pixel-hero__text">
    Level 1 is free. Bring a friend for co-op.
  </p>
  <div class="benos-pixel-hero__actions">
    <a class="benos-pixel-button benos-pixel-button--primary" href="#"
      >Play now</a
    >
  </div>
</section>
```

| Class                       | What it does                                               |
| --------------------------- | ---------------------------------------------------------- |
| `benos-pixel-hero`          | The section. Stacks its content and aligns it to the left. |
| `benos-pixel-hero--center`  | Centres the content and the buttons.                       |
| `benos-pixel-hero__eyebrow` | Small accent label above the heading.                      |
| `benos-pixel-hero__title`   | The big heading. Scales with the width of the hero.        |
| `benos-pixel-hero__text`    | One or two lines of supporting text.                       |
| `benos-pixel-hero__actions` | Row of buttons that wraps when narrow.                     |

## Feature grid

A grid of features, each with an icon tile, a title and a line of text.

```sh
npx benos add pixel-feature-grid
```

Also adds `pixel-icon`, which its styles or its examples use.

**Basic.**

```html
<ul class="benos-pixel-feature-grid">
  <li class="benos-pixel-feature-grid__item">
    <span class="benos-pixel-feature-grid__icon" aria-hidden="true"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
        /></svg
    ></span>
    <h3 class="benos-pixel-feature-grid__title">Crisp sprites</h3>
    <p class="benos-pixel-feature-grid__text">Sharp at any zoom.</p>
  </li>
  <li class="benos-pixel-feature-grid__item">
    <span class="benos-pixel-feature-grid__icon" aria-hidden="true"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M5 1h2v1h-2zM5 2h2v1h-2zM5 3h2v1h-2zM5 4h2v1h-2zM2 5h8v1h-8zM3 6h6v1h-6zM4 7h4v1h-4zM5 8h2v1h-2zM1 10h10v1h-10z"
        /></svg
    ></span>
    <h3 class="benos-pixel-feature-grid__title">One file</h3>
    <p class="benos-pixel-feature-grid__text">Add it and go.</p>
  </li>
</ul>
```

**Six features.** The grid fits as many columns as the width allows.

```html
<ul class="benos-pixel-feature-grid">
  <li class="benos-pixel-feature-grid__item">
    <span class="benos-pixel-feature-grid__icon" aria-hidden="true"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M5 1h2v1h-2zM5 2h2v1h-2zM4 3h4v1h-4zM1 4h10v1h-10zM2 5h8v1h-8zM3 6h6v1h-6zM3 7h6v1h-6zM2 8h3v1h-3zM7 8h3v1h-3zM2 9h2v1h-2zM8 9h2v1h-2z"
        /></svg
    ></span>
    <h3 class="benos-pixel-feature-grid__title">Crisp sprites</h3>
    <p class="benos-pixel-feature-grid__text">
      Every sprite stays sharp at any zoom level.
    </p>
  </li>
  <li class="benos-pixel-feature-grid__item">
    <span class="benos-pixel-feature-grid__icon" aria-hidden="true"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M5 1h2v1h-2zM5 2h2v1h-2zM5 3h2v1h-2zM5 4h2v1h-2zM2 5h8v1h-8zM3 6h6v1h-6zM4 7h4v1h-4zM5 8h2v1h-2zM1 10h10v1h-10z"
        /></svg
    ></span>
    <h3 class="benos-pixel-feature-grid__title">One file</h3>
    <p class="benos-pixel-feature-grid__text">
      Add one stylesheet. There is nothing to build.
    </p>
  </li>
  <li class="benos-pixel-feature-grid__item">
    <span class="benos-pixel-feature-grid__icon" aria-hidden="true"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M2 1h3v1h-3zM7 1h3v1h-3zM1 2h10v1h-10zM1 3h10v1h-10zM1 4h10v1h-10zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM4 8h4v1h-4zM5 9h2v1h-2z"
        /></svg
    ></span>
    <h3 class="benos-pixel-feature-grid__title">Health bars</h3>
    <p class="benos-pixel-feature-grid__text">Progress bars cut into blocks.</p>
  </li>
  <li class="benos-pixel-feature-grid__item">
    <span class="benos-pixel-feature-grid__icon" aria-hidden="true"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M3 1h6v1h-6zM2 2h1v1h-1zM9 2h1v1h-1zM1 3h1v1h-1zM5 3h2v1h-2zM10 3h1v1h-1zM1 4h1v1h-1zM5 4h2v1h-2zM10 4h1v1h-1zM1 5h1v1h-1zM5 5h2v1h-2zM10 5h1v1h-1zM1 6h1v1h-1zM5 6h2v1h-2zM10 6h1v1h-1zM1 7h1v1h-1zM5 7h2v1h-2zM10 7h1v1h-1zM1 8h1v1h-1zM5 8h2v1h-2zM10 8h1v1h-1zM2 9h1v1h-1zM9 9h1v1h-1zM3 10h6v1h-6z"
        /></svg
    ></span>
    <h3 class="benos-pixel-feature-grid__title">Free to use</h3>
    <p class="benos-pixel-feature-grid__text">
      No coins needed, for any project.
    </p>
  </li>
  <li class="benos-pixel-feature-grid__item">
    <span class="benos-pixel-feature-grid__icon" aria-hidden="true"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M4 1h4v1h-4zM3 2h6v1h-6zM3 3h6v1h-6zM3 4h6v1h-6zM4 5h4v1h-4zM2 7h8v1h-8zM1 8h10v1h-10zM1 9h10v1h-10zM1 10h10v1h-10z"
        /></svg
    ></span>
    <h3 class="benos-pixel-feature-grid__title">Keyboard ready</h3>
    <p class="benos-pixel-feature-grid__text">
      Clear focus outlines on every control.
    </p>
  </li>
  <li class="benos-pixel-feature-grid__item">
    <span class="benos-pixel-feature-grid__icon" aria-hidden="true"
      ><svg class="benos-pixel-icon" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M3 1h4v1h-4zM2 2h1v1h-1zM7 2h1v1h-1zM1 3h1v1h-1zM8 3h1v1h-1zM1 4h1v1h-1zM8 4h1v1h-1zM1 5h1v1h-1zM8 5h1v1h-1zM1 6h1v1h-1zM8 6h1v1h-1zM2 7h1v1h-1zM7 7h2v1h-2zM3 8h4v1h-4zM8 8h2v1h-2zM9 9h2v1h-2zM10 10h1v1h-1z"
        /></svg
    ></span>
    <h3 class="benos-pixel-feature-grid__title">Easy to theme</h3>
    <p class="benos-pixel-feature-grid__text">
      Change nine variables to recolour it all.
    </p>
  </li>
</ul>
```

| Class                             | What it does                                                        |
| --------------------------------- | ------------------------------------------------------------------- |
| `benos-pixel-feature-grid`        | The grid. Use on a list. Fits as many columns as there is room for. |
| `benos-pixel-feature-grid__item`  | One feature, with the icon on the left.                             |
| `benos-pixel-feature-grid__icon`  | Accent tile that holds an icon or a character.                      |
| `benos-pixel-feature-grid__title` | The feature name.                                                   |
| `benos-pixel-feature-grid__text`  | A line of quieter text under the name.                              |

## Pricing

Plan cards side by side with a name, price, feature list and button. One can be highlighted.

```sh
npx benos add pixel-pricing
```

Also adds `pixel-badge`, `pixel-button`, which its styles or its examples use.

**Compact.** The compact version lets plans stay side by side in a narrow space.

```html
<div class="benos-pixel-pricing benos-pixel-pricing--compact">
  <div class="benos-pixel-pricing__plan">
    <h3 class="benos-pixel-pricing__name">Free</h3>
    <p class="benos-pixel-pricing__price">$0</p>
    <div class="benos-pixel-pricing__action">
      <a class="benos-pixel-button benos-pixel-button--small" href="#">Pick</a>
    </div>
  </div>
  <div class="benos-pixel-pricing__plan benos-pixel-pricing__plan--featured">
    <h3 class="benos-pixel-pricing__name">Pro</h3>
    <p class="benos-pixel-pricing__price">$9</p>
    <div class="benos-pixel-pricing__action">
      <a
        class="benos-pixel-button benos-pixel-button--primary benos-pixel-button--small"
        href="#"
        >Pick</a
      >
    </div>
  </div>
</div>
```

**Three plans.**

```html
<div class="benos-pixel-pricing">
  <div class="benos-pixel-pricing__plan">
    <h3 class="benos-pixel-pricing__name">Rookie</h3>
    <p class="benos-pixel-pricing__price">
      $0 <span class="benos-pixel-pricing__period">/ month</span>
    </p>
    <ul class="benos-pixel-pricing__features">
      <li>1 save slot</li>
      <li>25 sprites</li>
    </ul>
    <div class="benos-pixel-pricing__action">
      <a class="benos-pixel-button" href="#">Start free</a>
    </div>
  </div>
  <div class="benos-pixel-pricing__plan benos-pixel-pricing__plan--featured">
    <h3 class="benos-pixel-pricing__name">
      Hero
      <span class="benos-pixel-badge benos-pixel-badge--accent">Popular</span>
    </h3>
    <p class="benos-pixel-pricing__price">
      $9 <span class="benos-pixel-pricing__period">/ month</span>
    </p>
    <ul class="benos-pixel-pricing__features">
      <li>10 save slots</li>
      <li>500 sprites</li>
      <li>Cloud saves</li>
    </ul>
    <div class="benos-pixel-pricing__action">
      <a class="benos-pixel-button benos-pixel-button--primary" href="#"
        >Choose Hero</a
      >
    </div>
  </div>
  <div class="benos-pixel-pricing__plan">
    <h3 class="benos-pixel-pricing__name">Guild</h3>
    <p class="benos-pixel-pricing__price">
      $29 <span class="benos-pixel-pricing__period">/ month</span>
    </p>
    <ul class="benos-pixel-pricing__features">
      <li>Unlimited slots</li>
      <li>All sprites</li>
      <li>Team library</li>
    </ul>
    <div class="benos-pixel-pricing__action">
      <a class="benos-pixel-button" href="#">Choose Guild</a>
    </div>
  </div>
</div>
```

| Class                                 | What it does                                                          |
| ------------------------------------- | --------------------------------------------------------------------- |
| `benos-pixel-pricing`                 | The row of plans. Wraps onto new rows when there is no room.          |
| `benos-pixel-pricing--compact`        | Smaller padding and price, and plans may get much narrower.           |
| `benos-pixel-pricing__plan`           | One plan card.                                                        |
| `benos-pixel-pricing__plan--featured` | Highlights a plan with an accent top and shadow.                      |
| `benos-pixel-pricing__name`           | The plan name. Can hold a badge.                                      |
| `benos-pixel-pricing__price`          | The price, in large monospace text.                                   |
| `benos-pixel-pricing__period`         | Small muted text after the price, such as "/ month".                  |
| `benos-pixel-pricing__features`       | List of what the plan includes, with square bullets.                  |
| `benos-pixel-pricing__action`         | Holds the button, stretched to the card width and kept at the bottom. |

## CTA band

A filled band with a heading and a button, for the one action you want people to take.

```sh
npx benos add pixel-cta-band
```

Also adds `pixel-button`, which its styles or its examples use.

**Basic.**

```html
<section class="benos-pixel-cta-band">
  <div class="benos-pixel-cta-band__body">
    <h2 class="benos-pixel-cta-band__title">Ready to play?</h2>
  </div>
  <a class="benos-pixel-button" href="#">Start</a>
</section>
```

**With text.**

```html
<section class="benos-pixel-cta-band">
  <div class="benos-pixel-cta-band__body">
    <h2 class="benos-pixel-cta-band__title">Your save file is waiting</h2>
    <p class="benos-pixel-cta-band__text">
      Pick up where you left off, on any device.
    </p>
  </div>
  <a class="benos-pixel-button" href="#">Continue</a>
</section>
```

**Ink and centred.**

```html
<section
  class="benos-pixel-cta-band benos-pixel-cta-band--ink benos-pixel-cta-band--center"
>
  <div class="benos-pixel-cta-band__body">
    <h2 class="benos-pixel-cta-band__title">Join the next game jam</h2>
    <p class="benos-pixel-cta-band__text">
      48 hours. One theme. Starts Friday.
    </p>
  </div>
  <a class="benos-pixel-button benos-pixel-button--primary" href="#">Sign up</a>
</section>
```

| Class                          | What it does                                                     |
| ------------------------------ | ---------------------------------------------------------------- |
| `benos-pixel-cta-band`         | The accent band. The button drops below the heading when narrow. |
| `benos-pixel-cta-band--ink`    | Dark fill with light text.                                       |
| `benos-pixel-cta-band--center` | Stacks and centres the heading and button.                       |
| `benos-pixel-cta-band__body`   | Wraps the heading and text so they stay together.                |
| `benos-pixel-cta-band__title`  | The heading.                                                     |
| `benos-pixel-cta-band__text`   | Optional line under the heading.                                 |

## Testimonial

A quote card with an initials tile, a name and a role.

```sh
npx benos add pixel-testimonial
```

**Basic.**

```html
<figure class="benos-pixel-testimonial">
  <blockquote class="benos-pixel-testimonial__quote">
    We shipped our jam game in a weekend.
  </blockquote>
  <figcaption class="benos-pixel-testimonial__person">
    <span class="benos-pixel-testimonial__avatar" aria-hidden="true">MK</span>
    <span>
      <span class="benos-pixel-testimonial__name">Mira K.</span>
      <span class="benos-pixel-testimonial__role">Indie dev</span>
    </span>
  </figcaption>
</figure>
```

**Two side by side.**

```html
<figure class="benos-pixel-testimonial">
  <blockquote class="benos-pixel-testimonial__quote">
    The health bar alone saved me a day of work.
  </blockquote>
  <figcaption class="benos-pixel-testimonial__person">
    <span class="benos-pixel-testimonial__avatar" aria-hidden="true">TR</span>
    <span>
      <span class="benos-pixel-testimonial__name">Tomas R.</span>
      <span class="benos-pixel-testimonial__role">Gameplay programmer</span>
    </span>
  </figcaption>
</figure>
<figure class="benos-pixel-testimonial">
  <blockquote class="benos-pixel-testimonial__quote">
    My menus finally match my sprites.
  </blockquote>
  <figcaption class="benos-pixel-testimonial__person">
    <span class="benos-pixel-testimonial__avatar" aria-hidden="true">JO</span>
    <span>
      <span class="benos-pixel-testimonial__name">June O.</span>
      <span class="benos-pixel-testimonial__role">Pixel artist</span>
    </span>
  </figcaption>
</figure>
```

| Class                             | What it does                                 |
| --------------------------------- | -------------------------------------------- |
| `benos-pixel-testimonial`         | The quote card. Use on a figure.             |
| `benos-pixel-testimonial__quote`  | The quote, with a large quote mark above it. |
| `benos-pixel-testimonial__person` | Row with the tile, name and role.            |
| `benos-pixel-testimonial__avatar` | Square accent tile for initials.             |
| `benos-pixel-testimonial__name`   | The person’s name.                           |
| `benos-pixel-testimonial__role`   | Small muted role under the name.             |

## FAQ

A list of questions that open to show their answers, with no script.

```sh
npx benos add pixel-faq
```

**Basic.**

```html
<div class="benos-pixel-faq">
  <details class="benos-pixel-faq__item" open>
    <summary class="benos-pixel-faq__question">Is it free?</summary>
    <p class="benos-pixel-faq__answer">Yes, for any project.</p>
  </details>
  <details class="benos-pixel-faq__item">
    <summary class="benos-pixel-faq__question">Do I need a build step?</summary>
    <p class="benos-pixel-faq__answer">No. Add one CSS file.</p>
  </details>
</div>
```

**One open at a time.** Give the details elements the same name and the browser closes the others.

```html
<div class="benos-pixel-faq">
  <details class="benos-pixel-faq__item" name="demo-faq-group" open>
    <summary class="benos-pixel-faq__question">
      Where are my saves kept?
    </summary>
    <p class="benos-pixel-faq__answer">
      In your browser. Nothing leaves your device unless you turn on cloud
      saves.
    </p>
  </details>
  <details class="benos-pixel-faq__item" name="demo-faq-group">
    <summary class="benos-pixel-faq__question">
      Can I play with a controller?
    </summary>
    <p class="benos-pixel-faq__answer">
      Yes. Plug one in and press any button on the title screen.
    </p>
  </details>
  <details class="benos-pixel-faq__item" name="demo-faq-group">
    <summary class="benos-pixel-faq__question">
      How do I reset my progress?
    </summary>
    <p class="benos-pixel-faq__answer">
      Open Settings, choose Save data, then Delete save.
    </p>
  </details>
</div>
```

| Class                       | What it does                                |
| --------------------------- | ------------------------------------------- |
| `benos-pixel-faq`           | The list of questions.                      |
| `benos-pixel-faq__item`     | One question. Use on a details element.     |
| `benos-pixel-faq__question` | The clickable question. Use on the summary. |
| `benos-pixel-faq__answer`   | The answer shown when the question is open. |

## Footer

A page footer with a brand, a row of links and a line of small print.

```sh
npx benos add pixel-footer
```

**Basic.**

```html
<footer class="benos-pixel-footer">
  <a class="benos-pixel-footer__brand" href="#">Pixel Quest</a>
  <ul class="benos-pixel-footer__links">
    <li><a class="benos-pixel-footer__link" href="#">Docs</a></li>
    <li><a class="benos-pixel-footer__link" href="#">Sprites</a></li>
    <li><a class="benos-pixel-footer__link" href="#">Help</a></li>
  </ul>
  <p class="benos-pixel-footer__small">Made with square pixels.</p>
</footer>
```

**Ink.**

```html
<footer class="benos-pixel-footer benos-pixel-footer--ink">
  <a class="benos-pixel-footer__brand" href="#">Tiny Dungeon</a>
  <nav aria-label="Footer">
    <ul class="benos-pixel-footer__links">
      <li><a class="benos-pixel-footer__link" href="#">Play</a></li>
      <li><a class="benos-pixel-footer__link" href="#">High scores</a></li>
      <li><a class="benos-pixel-footer__link" href="#">Patch notes</a></li>
      <li><a class="benos-pixel-footer__link" href="#">Credits</a></li>
    </ul>
  </nav>
  <p class="benos-pixel-footer__small">
    Version 1.4.2. No goblins were harmed.
  </p>
</footer>
```

| Class                       | What it does                                                  |
| --------------------------- | ------------------------------------------------------------- |
| `benos-pixel-footer`        | The footer. Brand and links share a row and wrap when narrow. |
| `benos-pixel-footer--ink`   | Dark fill with light text.                                    |
| `benos-pixel-footer__brand` | The site or game name.                                        |
| `benos-pixel-footer__links` | Row of links. Use on a list.                                  |
| `benos-pixel-footer__link`  | One link. Underlined on hover.                                |
| `benos-pixel-footer__small` | Small print on its own row at the bottom.                     |

## Logo row

A row of evenly spaced name tiles under a small label, such as "Trusted by".

```sh
npx benos add pixel-logo-row
```

**Basic.**

```html
<div class="benos-pixel-logo-row">
  <p class="benos-pixel-logo-row__label">Trusted by</p>
  <ul class="benos-pixel-logo-row__list">
    <li class="benos-pixel-logo-row__logo">Voxel Co</li>
    <li class="benos-pixel-logo-row__logo">8bit Labs</li>
    <li class="benos-pixel-logo-row__logo">Mossy</li>
    <li class="benos-pixel-logo-row__logo">Tilewerk</li>
  </ul>
</div>
```

**Six studios.**

```html
<div class="benos-pixel-logo-row">
  <p class="benos-pixel-logo-row__label">Used by studios like</p>
  <ul class="benos-pixel-logo-row__list">
    <li class="benos-pixel-logo-row__logo">Voxel Co</li>
    <li class="benos-pixel-logo-row__logo">8bit Labs</li>
    <li class="benos-pixel-logo-row__logo">Mossy</li>
    <li class="benos-pixel-logo-row__logo">Tilewerk</li>
    <li class="benos-pixel-logo-row__logo">Night Owl</li>
    <li class="benos-pixel-logo-row__logo">Lantern</li>
  </ul>
</div>
```

| Class                         | What it does                                                  |
| ----------------------------- | ------------------------------------------------------------- |
| `benos-pixel-logo-row`        | Wraps the label and the tiles.                                |
| `benos-pixel-logo-row__label` | Small uppercase label above the tiles.                        |
| `benos-pixel-logo-row__list`  | The tiles. Use on a list. They share the row evenly and wrap. |
| `benos-pixel-logo-row__logo`  | One tile. Holds a name, or put an image inside it.            |

## Stats band

A band of three or four big numbers, each with a short label.

```sh
npx benos add pixel-stats-band
```

**Basic.**

```html
<dl class="benos-pixel-stats-band">
  <div class="benos-pixel-stats-band__item">
    <dt class="benos-pixel-stats-band__label">Players</dt>
    <dd class="benos-pixel-stats-band__value">12k</dd>
  </div>
  <div class="benos-pixel-stats-band__item">
    <dt class="benos-pixel-stats-band__label">Levels</dt>
    <dd class="benos-pixel-stats-band__value">64</dd>
  </div>
  <div class="benos-pixel-stats-band__item">
    <dt class="benos-pixel-stats-band__label">Coins found</dt>
    <dd class="benos-pixel-stats-band__value">3.2M</dd>
  </div>
</dl>
```

**Accent with four numbers.**

```html
<dl class="benos-pixel-stats-band benos-pixel-stats-band--accent">
  <div class="benos-pixel-stats-band__item">
    <dt class="benos-pixel-stats-band__label">Sprites</dt>
    <dd class="benos-pixel-stats-band__value">500</dd>
  </div>
  <div class="benos-pixel-stats-band__item">
    <dt class="benos-pixel-stats-band__label">Components</dt>
    <dd class="benos-pixel-stats-band__value">120</dd>
  </div>
  <div class="benos-pixel-stats-band__item">
    <dt class="benos-pixel-stats-band__label">Icons</dt>
    <dd class="benos-pixel-stats-band__value">16</dd>
  </div>
  <div class="benos-pixel-stats-band__item">
    <dt class="benos-pixel-stats-band__label">Scripts needed</dt>
    <dd class="benos-pixel-stats-band__value">0</dd>
  </div>
</dl>
```

| Class                            | What it does                                                 |
| -------------------------------- | ------------------------------------------------------------ |
| `benos-pixel-stats-band`         | The band. Use on a description list. Cells wrap when narrow. |
| `benos-pixel-stats-band--accent` | Accent cells with light text.                                |
| `benos-pixel-stats-band__item`   | One cell. Shows the number above the label.                  |
| `benos-pixel-stats-band__label`  | The short label. Use on the dt.                              |
| `benos-pixel-stats-band__value`  | The big number. Use on the dd.                               |

## Steps

A numbered "how it works" sequence with a number tile, title and text for each step.

```sh
npx benos add pixel-steps
```

**Basic.**

```html
<ol class="benos-pixel-steps">
  <li class="benos-pixel-steps__step">
    <h3 class="benos-pixel-steps__title">Pick a hero</h3>
    <p class="benos-pixel-steps__text">Knight or mage.</p>
  </li>
  <li class="benos-pixel-steps__step">
    <h3 class="benos-pixel-steps__title">Clear a room</h3>
    <p class="benos-pixel-steps__text">Mind the slimes.</p>
  </li>
  <li class="benos-pixel-steps__step">
    <h3 class="benos-pixel-steps__title">Grab the loot</h3>
    <p class="benos-pixel-steps__text">Coins and keys.</p>
  </li>
</ol>
```

**Vertical.** Keeps the steps in one column at any width.

```html
<ol class="benos-pixel-steps benos-pixel-steps--vertical">
  <li class="benos-pixel-steps__step">
    <h3 class="benos-pixel-steps__title">Add the stylesheet</h3>
    <p class="benos-pixel-steps__text">
      Link kit.css in the head of your page.
    </p>
  </li>
  <li class="benos-pixel-steps__step">
    <h3 class="benos-pixel-steps__title">Use the classes</h3>
    <p class="benos-pixel-steps__text">Copy any example and change the text.</p>
  </li>
  <li class="benos-pixel-steps__step">
    <h3 class="benos-pixel-steps__title">Set your colours</h3>
    <p class="benos-pixel-steps__text">
      Override the variables to match your game.
    </p>
  </li>
</ol>
```

| Class                         | What it does                                                     |
| ----------------------------- | ---------------------------------------------------------------- |
| `benos-pixel-steps`           | The sequence. Use on an ordered list. Numbers are added for you. |
| `benos-pixel-steps--vertical` | One column at any width.                                         |
| `benos-pixel-steps__step`     | One step, with its number tile on the left.                      |
| `benos-pixel-steps__title`    | The step name.                                                   |
| `benos-pixel-steps__text`     | A line of quieter text under the name.                           |

## Newsletter

A sign-up block: a heading, an email input joined to a button, and a small note.

```sh
npx benos add pixel-newsletter
```

Also adds `pixel-input`, which its styles or its examples use.

**Basic.**

```html
<form class="benos-pixel-newsletter" action="#">
  <h2 class="benos-pixel-newsletter__title">Get patch notes</h2>
  <div class="benos-pixel-newsletter__row">
    <input
      class="benos-pixel-newsletter__input"
      type="email"
      name="demo-newsletter-email"
      placeholder="you@mail.com"
      aria-label="Email address"
      autocomplete="email"
    />
    <button class="benos-pixel-newsletter__button" type="submit">Join</button>
  </div>
  <p class="benos-pixel-newsletter__note">One email a month.</p>
</form>
```

**With a visible label.**

```html
<form class="benos-pixel-newsletter" action="#">
  <h2 class="benos-pixel-newsletter__title">Hear about new sprite packs</h2>
  <label class="benos-pixel-label" for="demo-newsletter-packs"
    >Email address</label
  >
  <div class="benos-pixel-newsletter__row">
    <input
      class="benos-pixel-newsletter__input"
      id="demo-newsletter-packs"
      type="email"
      name="demo-newsletter-packs-email"
      placeholder="player@example.com"
      autocomplete="email"
      aria-describedby="demo-newsletter-packs-note"
    />
    <button class="benos-pixel-newsletter__button" type="submit">
      Subscribe
    </button>
  </div>
  <p class="benos-pixel-newsletter__note" id="demo-newsletter-packs-note">
    No spam. Unsubscribe with one click.
  </p>
</form>
```

| Class                            | What it does                                                           |
| -------------------------------- | ---------------------------------------------------------------------- |
| `benos-pixel-newsletter`         | The block. Use on a form.                                              |
| `benos-pixel-newsletter__title`  | The heading.                                                           |
| `benos-pixel-newsletter__row`    | Joins the input and button in one bordered box. Turns accent on focus. |
| `benos-pixel-newsletter__input`  | The email input. Takes the space the button leaves.                    |
| `benos-pixel-newsletter__button` | The accent button at the end of the row.                               |
| `benos-pixel-newsletter__note`   | Small muted note under the row.                                        |

## Team

A grid of people cards, each with an initials tile, a name and a role.

```sh
npx benos add pixel-team
```

**Basic.**

```html
<ul class="benos-pixel-team">
  <li class="benos-pixel-team__member">
    <span class="benos-pixel-team__avatar" aria-hidden="true">AD</span>
    <h3 class="benos-pixel-team__name">Ada</h3>
    <p class="benos-pixel-team__role">Code</p>
  </li>
  <li class="benos-pixel-team__member">
    <span class="benos-pixel-team__avatar" aria-hidden="true">KO</span>
    <h3 class="benos-pixel-team__name">Koji</h3>
    <p class="benos-pixel-team__role">Art</p>
  </li>
</ul>
```

**Four people.**

```html
<ul class="benos-pixel-team">
  <li class="benos-pixel-team__member">
    <span class="benos-pixel-team__avatar" aria-hidden="true">AD</span>
    <h3 class="benos-pixel-team__name">Ada Reyes</h3>
    <p class="benos-pixel-team__role">Engine</p>
  </li>
  <li class="benos-pixel-team__member">
    <span class="benos-pixel-team__avatar" aria-hidden="true">KO</span>
    <h3 class="benos-pixel-team__name">Koji Tan</h3>
    <p class="benos-pixel-team__role">Pixel art</p>
  </li>
  <li class="benos-pixel-team__member">
    <span class="benos-pixel-team__avatar" aria-hidden="true">LN</span>
    <h3 class="benos-pixel-team__name">Lena Novak</h3>
    <p class="benos-pixel-team__role">Level design</p>
  </li>
  <li class="benos-pixel-team__member">
    <span class="benos-pixel-team__avatar" aria-hidden="true">SB</span>
    <h3 class="benos-pixel-team__name">Sam Boyd</h3>
    <p class="benos-pixel-team__role">Chiptune</p>
  </li>
</ul>
```

| Class                      | What it does                                                                   |
| -------------------------- | ------------------------------------------------------------------------------ |
| `benos-pixel-team`         | The grid. Use on a list. Set --bk-team-min to change the narrowest card width. |
| `benos-pixel-team__member` | One person card.                                                               |
| `benos-pixel-team__avatar` | Square accent tile for initials.                                               |
| `benos-pixel-team__name`   | The person’s name.                                                             |
| `benos-pixel-team__role`   | Small muted role under the name.                                               |

## Stepped divider

A decorative stepped edge to put between two sections, in a few colours and shapes.

```sh
npx benos add pixel-stepped-divider
```

Also adds `pixel-hero`, `pixel-wall`, which its styles or its examples use.

**Colours.**

```html
<div class="benos-pixel-stepped-divider" aria-hidden="true"></div>
<div
  class="benos-pixel-stepped-divider benos-pixel-stepped-divider--accent"
  aria-hidden="true"
></div>
<div
  class="benos-pixel-stepped-divider benos-pixel-stepped-divider--dissolve"
  aria-hidden="true"
></div>
<div
  class="benos-pixel-stepped-divider benos-pixel-stepped-divider--dissolve benos-pixel-stepped-divider--accent"
  aria-hidden="true"
></div>
```

**Between two sections.** Put it directly above the darker section so the blocks join it. The wrapper keeps the two together.

```html
<div style="width: 100%">
  <div
    class="benos-pixel-stepped-divider benos-pixel-stepped-divider--large"
    aria-hidden="true"
  ></div>
  <section
    class="benos-pixel-hero benos-pixel-hero--center benos-pixel-wall benos-pixel-wall--dark"
  >
    <h2 class="benos-pixel-hero__title">World 2</h2>
    <p class="benos-pixel-hero__text">The caves are darker than the meadow.</p>
  </section>
  <div
    class="benos-pixel-stepped-divider benos-pixel-stepped-divider--large benos-pixel-stepped-divider--dissolve benos-pixel-stepped-divider--flip"
    aria-hidden="true"
  ></div>
</div>
```

**On a dark section.** The on-ink class fills the gaps with ink, for a light section that follows a dark one.

```html
<div
  class="benos-pixel-stepped-divider benos-pixel-stepped-divider--paper benos-pixel-stepped-divider--on-ink"
  aria-hidden="true"
></div>
<div
  class="benos-pixel-stepped-divider benos-pixel-stepped-divider--surface benos-pixel-stepped-divider--on-ink benos-pixel-stepped-divider--dissolve"
  aria-hidden="true"
></div>
```

| Class                                   | What it does                                          |
| --------------------------------------- | ----------------------------------------------------- |
| `benos-pixel-stepped-divider`           | The edge. Ink teeth that point up, three blocks tall. |
| `benos-pixel-stepped-divider--dissolve` | Scattered blocks that thin out, in place of teeth.    |
| `benos-pixel-stepped-divider--flip`     | Points the edge down, for under a coloured section.   |
| `benos-pixel-stepped-divider--large`    | Doubles the block size to 16px.                       |
| `benos-pixel-stepped-divider--accent`   | Accent blocks.                                        |
| `benos-pixel-stepped-divider--surface`  | Blocks in the surface colour.                         |
| `benos-pixel-stepped-divider--paper`    | Blocks in the paper colour.                           |
| `benos-pixel-stepped-divider--on-ink`   | Fills the gaps between blocks with ink.               |

## Marquee

A strip of items that scrolls sideways in a loop. Pauses on hover and stops for reduced motion.

```sh
npx benos add pixel-marquee
```

**Basic.** The second list is a copy that makes the loop seamless. Hide it from screen readers.

```html
<div class="benos-pixel-marquee">
  <ul class="benos-pixel-marquee__track">
    <li class="benos-pixel-marquee__item">New high score</li>
    <li class="benos-pixel-marquee__item">Double XP</li>
    <li class="benos-pixel-marquee__item">Boss rush</li>
  </ul>
  <ul class="benos-pixel-marquee__track" aria-hidden="true">
    <li class="benos-pixel-marquee__item">New high score</li>
    <li class="benos-pixel-marquee__item">Double XP</li>
    <li class="benos-pixel-marquee__item">Boss rush</li>
  </ul>
</div>
```

**Accent, reversed.**

```html
<div
  class="benos-pixel-marquee benos-pixel-marquee--accent benos-pixel-marquee--reverse"
>
  <ul class="benos-pixel-marquee__track">
    <li class="benos-pixel-marquee__item">Insert coin</li>
    <li class="benos-pixel-marquee__item">Player 2 press start</li>
    <li class="benos-pixel-marquee__item">Free play this weekend</li>
    <li class="benos-pixel-marquee__item">Lv 12 unlocked</li>
  </ul>
  <ul class="benos-pixel-marquee__track" aria-hidden="true">
    <li class="benos-pixel-marquee__item">Insert coin</li>
    <li class="benos-pixel-marquee__item">Player 2 press start</li>
    <li class="benos-pixel-marquee__item">Free play this weekend</li>
    <li class="benos-pixel-marquee__item">Lv 12 unlocked</li>
  </ul>
</div>
```

**Ink.** Set --bk-marquee-duration to change the speed and --bk-marquee-gap to change the spacing.

```html
<div class="benos-pixel-marquee benos-pixel-marquee--ink">
  <ul class="benos-pixel-marquee__track">
    <li class="benos-pixel-marquee__item">Patch 1.4 is live</li>
    <li class="benos-pixel-marquee__item">Three new biomes</li>
    <li class="benos-pixel-marquee__item">Co-op for four</li>
  </ul>
  <ul class="benos-pixel-marquee__track" aria-hidden="true">
    <li class="benos-pixel-marquee__item">Patch 1.4 is live</li>
    <li class="benos-pixel-marquee__item">Three new biomes</li>
    <li class="benos-pixel-marquee__item">Co-op for four</li>
  </ul>
</div>
```

| Class                          | What it does                                                      |
| ------------------------------ | ----------------------------------------------------------------- |
| `benos-pixel-marquee`          | The strip. Clips its content and pauses while hovered or focused. |
| `benos-pixel-marquee--accent`  | Accent fill with light text.                                      |
| `benos-pixel-marquee--ink`     | Dark fill with light text.                                        |
| `benos-pixel-marquee--reverse` | Scrolls to the right.                                             |
| `benos-pixel-marquee__track`   | One copy of the items. Use on a list, and include it twice.       |
| `benos-pixel-marquee__item`    | One item, with a small square before it.                          |

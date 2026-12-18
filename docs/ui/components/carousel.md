# Carousel

`Carousel` shows one slide at a time in a scroll-snapping track, with previous
and next buttons and an optional picker.

**API:** `label` (the carousel name) and `slides` (`{ content, label? }`) are
required. `index`/`defaultIndex` (default 0) hold the zero-based slide and
`onIndexChange` receives it. `loop` (default `false`) wraps past either end.
`showDots` (default `true`) shows one picker button per slide. Labels can be
replaced for other languages: `previousLabel` (default "Previous slide"),
`nextLabel` (default "Next slide"), `dotsLabel` (default "Choose slide"),
`slideLabel` (default "2 of 5" style) and `dotLabel` (default "Slide 2"
style); the last two receive the position and total. Section attributes,
`class`, `id`, and a callback `ref` are supported.

```tsx
import { Carousel } from '@/components/ui/carousel'

export function Featured() {
  return (
    <Carousel
      label="Featured"
      slides={[
        { content: 'Spring collection' },
        { content: 'New arrivals' },
        { content: 'Gift cards', label: 'Gift cards' },
      ]}
      onIndexChange={(index) => console.log(index)}
    />
  )
}
```

**Accessibility:** follows the WAI-ARIA APG carousel pattern. The root is a
`section` with `aria-roledescription="carousel"`, so it is a named region;
each slide is a `group` with `aria-roledescription="slide"` and a position
label. Off-screen slides are `inert`, so their content cannot be focused or
read, and the track is a polite live region that announces the new slide.
The carousel never advances on its own. Previous and next use
`aria-disabled` at the ends (they stay focusable and do nothing), and the
picker button for the current slide has `aria-current="true"`. ArrowLeft and
ArrowRight anywhere in the carousel move by one slide, except inside form
fields; in RTL the keys and arrow icons are mirrored. Swiping or scrolling the
track selects the slide that settles in view. Smooth scrolling is turned off
under reduced motion.

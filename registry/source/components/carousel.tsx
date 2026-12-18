import { createUniqueId, effect, onCleanup, onMount, signal, untrack } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'

export interface CarouselSlide {
  content: Child
  /** Accessible name of the slide. Defaults to `slideLabel(n, total)`, for example "2 of 5". */
  label?: string
}

export type CarouselProps = Omit<
  JSX.IntrinsicElements['section'],
  'class' | 'ref' | 'children' | 'aria-label' | 'aria-roledescription' | 'label' | 'index' | 'loop'
> & {
  id?: string
  class?: string
  /** Accessible name of the carousel. */
  label: string
  slides: readonly CarouselSlide[]
  /** Controlled zero-based slide index. */
  index?: number
  defaultIndex?: number
  onIndexChange?: (index: number) => void
  /** Wrap from the last slide to the first and back (default `false`). */
  loop?: boolean
  /** Show one picker button per slide (default `true`). */
  showDots?: boolean
  previousLabel?: string
  nextLabel?: string
  slideLabel?: (position: number, total: number) => string
  /** Name of the slide picker group. */
  dotsLabel?: string
  /** Name of each picker button. */
  dotLabel?: (position: number, total: number) => string
  ref?: (element: HTMLElement) => void
}

export function Carousel(props: CarouselProps): JSX.Element {
  const merged = mergeProps(
    {
      defaultIndex: 0,
      loop: false,
      showDots: true,
      previousLabel: 'Previous slide',
      nextLabel: 'Next slide',
      dotsLabel: 'Choose slide',
      slideLabel: (position: number, total: number) => position + ' of ' + total,
      dotLabel: (position: number) => 'Slide ' + position,
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'label',
    'slides',
    'index',
    'defaultIndex',
    'onIndexChange',
    'loop',
    'showDots',
    'previousLabel',
    'nextLabel',
    'slideLabel',
    'dotsLabel',
    'dotLabel',
    'class',
    'ref',
  ] as const)
  const id = local.id ?? createUniqueId()
  const internal = signal(local.defaultIndex)
  const count = () => local.slides.length
  const clampIndex = (value: number) => Math.min(Math.max(value, 0), Math.max(count() - 1, 0))
  const current = () => clampIndex(local.index ?? internal())
  const slideElements: HTMLElement[] = []
  let track: HTMLDivElement | undefined
  let rootElement: HTMLElement | undefined
  let settleTimer: ReturnType<typeof setTimeout> | undefined
  let programmatic = false

  function goTo(next: number): void {
    const total = count()
    if (total === 0) return
    const target = local.loop ? ((next % total) + total) % total : clampIndex(next)
    if (target === current()) return
    internal.set(target)
    local.onIndexChange?.(target)
  }

  const canPrevious = () => local.loop || current() > 0
  const canNext = () => local.loop || current() < count() - 1

  function scrollToSlide(index: number, smooth: boolean): void {
    const slide = slideElements[index]
    if (!track || !slide) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const delta = slide.getBoundingClientRect().left - track.getBoundingClientRect().left
    if (Math.abs(delta) < 1) return
    programmatic = true
    // An absolute target, so a second press during a smooth scroll is not lost.
    track.scrollTo({
      left: track.scrollLeft + delta,
      behavior: smooth && !reduce ? 'smooth' : 'auto',
    })
  }

  // Scroll the snap track to the current slide whenever it changes.
  effect(() => {
    const index = current()
    untrack(() => scrollToSlide(index, true))
  })
  onMount(() => scrollToSlide(current(), false))

  // After the user swipes or scrolls the track, select the slide that settled in view.
  function onScroll(): void {
    clearTimeout(settleTimer)
    settleTimer = setTimeout(() => {
      if (programmatic) {
        programmatic = false
        return
      }
      if (!track) return
      const trackBox = track.getBoundingClientRect()
      const center = trackBox.left + trackBox.width / 2
      let nearest = current()
      let distance = Infinity
      slideElements.forEach((slide, index) => {
        const box = slide.getBoundingClientRect()
        const gap = Math.abs(box.left + box.width / 2 - center)
        if (gap < distance) {
          distance = gap
          nearest = index
        }
      })
      goTo(nearest)
    }, 120)
  }
  onCleanup(() => clearTimeout(settleTimer))

  function onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement
    if (target.closest('input, textarea, select, [contenteditable="true"]')) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const rtl = rootElement ? getComputedStyle(rootElement).direction === 'rtl' : false
    const forward = (event.key === 'ArrowRight') !== rtl
    goTo(current() + (forward ? 1 : -1))
    event.preventDefault()
  }

  const ref = (element: HTMLElement) => {
    rootElement = element
    local.ref?.(element)
  }

  return (
    <section
      {...native}
      id={id}
      aria-roledescription="carousel"
      aria-label={local.label}
      class={['benos-carousel', local.class].filter(Boolean).join(' ')}
      onKeydown={onKeydown}
      ref={ref}
    >
      <div class="benos-carousel__viewport">
        <div
          class="benos-carousel__track"
          id={id + '-track'}
          aria-live="polite"
          onScroll={onScroll}
          ref={(element) => {
            track = element
          }}
        >
          {local.slides.map((slide, index) => (
            <div
              class="benos-carousel__slide"
              role="group"
              aria-roledescription="slide"
              aria-label={slide.label ?? local.slideLabel(index + 1, count())}
              inert={current() === index ? undefined : true}
              data-active={current() === index ? '' : undefined}
              ref={(element) => {
                slideElements[index] = element
              }}
            >
              {slide.content}
            </div>
          ))}
        </div>
      </div>
      <div class="benos-carousel__controls">
        <button
          class="benos-carousel__button benos-carousel__button--previous"
          type="button"
          tabIndex={0}
          aria-label={local.previousLabel}
          aria-controls={id + '-track'}
          aria-disabled={canPrevious() ? undefined : 'true'}
          onClick={() => goTo(current() - 1)}
        >
          <span class="benos-carousel__arrow" aria-hidden="true">
            ‹
          </span>
        </button>
        {local.showDots && (
          <div class="benos-carousel__dots" role="group" aria-label={local.dotsLabel}>
            {local.slides.map((_, index) => (
              <button
                class="benos-carousel__dot"
                type="button"
                tabIndex={0}
                aria-label={local.dotLabel(index + 1, count())}
                aria-controls={id + '-track'}
                aria-current={current() === index ? 'true' : undefined}
                onClick={() => goTo(index)}
              />
            ))}
          </div>
        )}
        <button
          class="benos-carousel__button benos-carousel__button--next"
          type="button"
          tabIndex={0}
          aria-label={local.nextLabel}
          aria-controls={id + '-track'}
          aria-disabled={canNext() ? undefined : 'true'}
          onClick={() => goTo(current() + 1)}
        >
          <span class="benos-carousel__arrow" aria-hidden="true">
            ›
          </span>
        </button>
      </div>
    </section>
  )
}

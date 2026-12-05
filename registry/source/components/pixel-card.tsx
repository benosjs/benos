import { splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type PixelCardProps = Omit<JSX.IntrinsicElements['div'], 'class' | 'ref'> & {
  id?: string
  class?: string
  /** Adds a thick accent bar along the top. */
  accent?: boolean
  /** Removes the shadow, for cards inside other panels. */
  flat?: boolean
  ref?: (element: HTMLDivElement) => void
}

/** A bordered panel for grouping content. */
export function PixelCard(props: PixelCardProps): JSX.Element {
  const [local, native] = splitProps(props, ['accent', 'flat', 'class', 'ref', 'children'] as const)
  const ref = (element: HTMLDivElement) => local.ref?.(element)

  return (
    <div
      {...native}
      class={[
        'benos-pixel-card',
        local.accent && 'benos-pixel-card--accent',
        local.flat && 'benos-pixel-card--flat',
        local.class,
      ]
        .filter(Boolean)
        .join(' ')}
      ref={ref}
    >
      {local.children}
    </div>
  )
}

type PartProps<Tag extends keyof JSX.IntrinsicElements> = Omit<
  JSX.IntrinsicElements[Tag],
  'class'
> & { class?: string }

const join = (base: string, extra: string | undefined) => [base, extra].filter(Boolean).join(' ')

/** The heading inside a card. */
export function PixelCardTitle(props: PartProps<'h3'>): JSX.Element {
  const [local, native] = splitProps(props, ['class', 'children'] as const)
  return (
    <h3 {...native} class={join('benos-pixel-card__title', local.class)}>
      {local.children}
    </h3>
  )
}

/** Muted body text inside a card. */
export function PixelCardText(props: PartProps<'p'>): JSX.Element {
  const [local, native] = splitProps(props, ['class', 'children'] as const)
  return (
    <p {...native} class={join('benos-pixel-card__text', local.class)}>
      {local.children}
    </p>
  )
}

/** A row for buttons at the bottom of a card. */
export function PixelCardFooter(props: PartProps<'div'>): JSX.Element {
  const [local, native] = splitProps(props, ['class', 'children'] as const)
  return (
    <div {...native} class={join('benos-pixel-card__footer', local.class)}>
      {local.children}
    </div>
  )
}

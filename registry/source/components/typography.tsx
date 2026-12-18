import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type ProseProps = Omit<JSX.IntrinsicElements['div'], 'class' | 'ref'> & {
  id?: string
  class?: string
  ref?: (element: HTMLDivElement) => void
}

/** Styles headings, paragraphs, lists, quotes, code, kbd, tables, and rules inside it. */
export function Prose(props: ProseProps): JSX.Element {
  const [local, native] = splitProps(props, ['class', 'ref', 'children'] as const)
  return (
    <div
      {...native}
      class={['benos-prose', local.class].filter(Boolean).join(' ')}
      ref={(element) => local.ref?.(element)}
    >
      {local.children}
    </div>
  )
}

export type HeadingLevel = 1 | 2 | 3 | 4
export type HeadingSize = 'xl' | 'lg' | 'md' | 'sm'

export type HeadingProps = Omit<JSX.IntrinsicElements['h2'], 'class' | 'ref' | 'size'> & {
  id?: string
  class?: string
  /** Document outline level. */
  level: HeadingLevel
  /** Visual size, independent of the level. Defaults to the level's size. */
  size?: HeadingSize
  ref?: (element: HTMLHeadingElement) => void
}

const levelSizes: Record<HeadingLevel, HeadingSize> = { 1: 'xl', 2: 'lg', 3: 'md', 4: 'sm' }

export function Heading(props: HeadingProps): JSX.Element {
  const [local, native] = splitProps(props, ['level', 'size', 'class', 'ref', 'children'] as const)
  const className = () =>
    ['benos-heading', 'benos-heading--' + (local.size ?? levelSizes[local.level]), local.class]
      .filter(Boolean)
      .join(' ')
  const ref = (element: HTMLHeadingElement) => local.ref?.(element)
  const level = local.level
  if (level === 1)
    return (
      <h1 {...native} class={className()} ref={ref}>
        {local.children}
      </h1>
    )
  if (level === 2)
    return (
      <h2 {...native} class={className()} ref={ref}>
        {local.children}
      </h2>
    )
  if (level === 3)
    return (
      <h3 {...native} class={className()} ref={ref}>
        {local.children}
      </h3>
    )
  return (
    <h4 {...native} class={className()} ref={ref}>
      {local.children}
    </h4>
  )
}

export type TextVariant = 'default' | 'lead' | 'muted' | 'small'

export type TextProps = Omit<JSX.IntrinsicElements['p'], 'class' | 'ref'> & {
  id?: string
  class?: string
  variant?: TextVariant
  /** Render a `<span>` for inline text instead of a paragraph. */
  inline?: boolean
  ref?: (element: HTMLElement) => void
}

export function Text(props: TextProps): JSX.Element {
  const merged = mergeProps({ variant: 'default' as TextVariant, inline: false }, props)
  const [local, native] = splitProps(merged, [
    'variant',
    'inline',
    'class',
    'ref',
    'children',
  ] as const)
  const className = () =>
    ['benos-text', 'benos-text--' + local.variant, local.class].filter(Boolean).join(' ')
  const ref = (element: HTMLElement) => local.ref?.(element)
  return local.inline ? (
    <span {...(native as JSX.IntrinsicElements['span'])} class={className()} ref={ref}>
      {local.children}
    </span>
  ) : (
    <p {...native} class={className()} ref={ref}>
      {local.children}
    </p>
  )
}

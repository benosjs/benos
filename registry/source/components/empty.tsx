import { Dynamic, mergeProps, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'

export type EmptyHeadingLevel = 2 | 3 | 4 | 5 | 6

export type EmptyProps = Omit<
  JSX.IntrinsicElements['div'],
  'class' | 'ref' | 'title' | 'role' | 'children' | 'description'
> & {
  id?: string
  class?: string
  title: Child
  /** Heading level of the title. Default 3. */
  headingLevel?: EmptyHeadingLevel
  description?: Child
  /** Decorative icon or illustration, hidden from assistive technology. */
  icon?: Child
  /** Buttons or links that help the user fill the empty state. */
  actions?: Child
  children?: Child
  ref?: (element: HTMLDivElement) => void
}

/** A centred empty state with a title, description and optional actions. */
export function Empty(props: EmptyProps): JSX.Element {
  const merged = mergeProps({ headingLevel: 3 as EmptyHeadingLevel }, props)
  const [local, native] = splitProps(merged, [
    'class',
    'title',
    'headingLevel',
    'description',
    'icon',
    'actions',
    'children',
    'ref',
  ] as const)
  const ref = (element: HTMLDivElement) => local.ref?.(element)

  return (
    <div
      {...native}
      role="none"
      class={['benos-empty', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      {local.icon !== undefined && (
        <div class="benos-empty__icon" aria-hidden="true">
          {local.icon}
        </div>
      )}
      <Dynamic component={'h' + local.headingLevel} class="benos-empty__title" dir="auto">
        {local.title}
      </Dynamic>
      {local.description !== undefined && (
        <p class="benos-empty__description" dir="auto">
          {local.description}
        </p>
      )}
      {local.children}
      {local.actions !== undefined && <div class="benos-empty__actions">{local.actions}</div>}
    </div>
  )
}

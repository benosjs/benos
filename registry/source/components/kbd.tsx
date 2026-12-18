import { mergeProps, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'

export type KbdProps = Omit<JSX.IntrinsicElements['kbd'], 'class' | 'ref'> & {
  id?: string
  class?: string
  ref?: (element: HTMLElement) => void
}

export function Kbd(props: KbdProps): JSX.Element {
  const [local, native] = splitProps(props, ['class', 'ref', 'children'] as const)
  const ref = (element: HTMLElement) => local.ref?.(element)

  return (
    <kbd {...native} class={['benos-kbd', local.class].filter(Boolean).join(' ')} ref={ref}>
      {local.children}
    </kbd>
  )
}

export type KbdGroupProps = Omit<JSX.IntrinsicElements['kbd'], 'class' | 'ref' | 'children'> & {
  id?: string
  class?: string
  /** Keys pressed together, for example `['Ctrl', 'K']`. */
  keys: readonly string[]
  /** Visual joiner between keys, hidden from assistive technology. */
  separator?: Child
  ref?: (element: HTMLElement) => void
}

/** A key combination: an outer `<kbd>` holding one `<kbd>` per key. */
export function KbdGroup(props: KbdGroupProps): JSX.Element {
  const merged = mergeProps({ separator: '+' as Child }, props)
  const [local, native] = splitProps(merged, ['keys', 'separator', 'class', 'ref'] as const)
  const ref = (element: HTMLElement) => local.ref?.(element)

  return (
    <kbd
      {...native}
      class={['benos-kbd-group', local.class].filter(Boolean).join(' ')}
      dir="ltr"
      ref={ref}
    >
      {local.keys.map((key, index) => (
        <>
          {index > 0 && (
            <span class="benos-kbd-group__separator" aria-hidden="true">
              {local.separator}
            </span>
          )}
          <kbd class="benos-kbd">{key}</kbd>
        </>
      ))}
    </kbd>
  )
}

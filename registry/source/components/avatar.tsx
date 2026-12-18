import { signal } from '@benosjs/core'
import { mergeProps, Show, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type AvatarSize = 'sm' | 'md' | 'lg'
export type AvatarShape = 'circle' | 'square'

export type AvatarProps = Omit<
  JSX.IntrinsicElements['span'],
  'class' | 'ref' | 'role' | 'children'
> & {
  id?: string
  class?: string
  /** The person's or entity's name. It is the image's text alternative. */
  name: string
  src?: string
  /** Short text shown without an image. Defaults to initials from `name`. */
  fallback?: string
  size?: AvatarSize
  shape?: AvatarShape
  /** Hide the avatar from assistive technology when a visible name is next to it. */
  decorative?: boolean
  ref?: (element: HTMLSpanElement) => void
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean)
  const firstLetter = (word: string | undefined) => (word ? (Array.from(word)[0] ?? '') : '')
  const first = firstLetter(words[0])
  const last = words.length > 1 ? firstLetter(words[words.length - 1]) : ''
  return (first + last).toLocaleUpperCase()
}

export function Avatar(props: AvatarProps): JSX.Element {
  const merged = mergeProps(
    { size: 'md' as const, shape: 'circle' as const, decorative: false },
    props,
  )
  const [local, native] = splitProps(merged, [
    'name',
    'src',
    'fallback',
    'size',
    'shape',
    'decorative',
    'class',
    'ref',
  ] as const)
  const failedSource = signal<string | undefined>(undefined)
  const showImage = () => local.src !== undefined && local.src !== failedSource()
  const ref = (element: HTMLSpanElement) => local.ref?.(element)

  return (
    <span
      {...native}
      class={[
        'benos-avatar',
        'benos-avatar--' + local.size,
        'benos-avatar--' + local.shape,
        local.class,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-hidden={local.decorative ? 'true' : undefined}
      ref={ref}
    >
      <Show
        when={showImage()}
        fallback={
          <span
            class="benos-avatar__fallback"
            role={local.decorative ? undefined : 'img'}
            aria-label={local.decorative ? undefined : local.name}
          >
            <span aria-hidden="true">{local.fallback ?? initials(local.name)}</span>
          </span>
        }
      >
        <img
          class="benos-avatar__image"
          src={local.src}
          alt={local.decorative ? '' : local.name}
          onError={() => failedSource.set(local.src)}
        />
      </Show>
    </span>
  )
}

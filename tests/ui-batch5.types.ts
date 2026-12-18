import { expectTypeOf } from 'expect-type'
import type {
  AlertProps,
  AlertTone,
} from '../registry/source/components/alert.js'
import type {
  AvatarProps,
  AvatarSize,
} from '../registry/source/components/avatar.js'
import type {
  BreadcrumbItem,
  BreadcrumbProps,
} from '../registry/source/components/breadcrumb.js'
import type { KbdGroupProps } from '../registry/source/components/kbd.js'
import type { ProgressProps } from '../registry/source/components/progress.js'
import type { SkeletonProps } from '../registry/source/components/skeleton.js'
import type { SpinnerProps } from '../registry/source/components/spinner.js'
import type { AspectRatioProps } from '../registry/source/components/aspect-ratio.js'

expectTypeOf<AlertProps['tone']>().toEqualTypeOf<AlertTone | undefined>()
expectTypeOf<AlertProps['ref']>().toEqualTypeOf<
  ((element: HTMLDivElement) => void) | undefined
>()
expectTypeOf<AvatarProps['name']>().toEqualTypeOf<string>()
expectTypeOf<AvatarProps['size']>().toEqualTypeOf<AvatarSize | undefined>()
expectTypeOf<BreadcrumbProps['items']>().toEqualTypeOf<
  readonly BreadcrumbItem[]
>()
expectTypeOf<KbdGroupProps['keys']>().toEqualTypeOf<readonly string[]>()
expectTypeOf<ProgressProps['value']>().toEqualTypeOf<
  number | null | undefined
>()
expectTypeOf<ProgressProps['label']>().toEqualTypeOf<string>()
expectTypeOf<SkeletonProps['shape']>().toEqualTypeOf<
  'text' | 'rect' | 'circle' | undefined
>()
expectTypeOf<SpinnerProps['label']>().toEqualTypeOf<string | null | undefined>()
expectTypeOf<AspectRatioProps['ratio']>().toEqualTypeOf<number | undefined>()

// @ts-expect-error Avatar needs a name for its text alternative.
const missingName: AvatarProps = {}
void missingName
// @ts-expect-error Progress needs a visible label.
const missingLabel: ProgressProps = { value: 1 }
void missingLabel

import { expectTypeOf } from 'expect-type'
import type { ButtonGroupProps } from '../registry/source/components/button-group.js'
import type {
  ComboboxItem,
  ComboboxProps,
} from '../registry/source/components/combobox.js'
import type {
  InputGroupAction,
  InputGroupProps,
  InputGroupSize,
} from '../registry/source/components/input-group.js'
import type { InputOTPProps } from '../registry/source/components/input-otp.js'
import type {
  NativeSelectOption,
  NativeSelectOptionGroup,
  NativeSelectProps,
  NativeSelectSize,
} from '../registry/source/components/native-select.js'
import type { SliderProps } from '../registry/source/components/slider.js'
import type {
  ToggleProps,
  ToggleSize,
  ToggleVariant,
} from '../registry/source/components/toggle.js'
import type {
  ToggleGroupItem,
  ToggleGroupProps,
  ToggleGroupType,
} from '../registry/source/components/toggle-group.js'

expectTypeOf<SliderProps['value']>().toEqualTypeOf<number | undefined>()
expectTypeOf<SliderProps['onValueChange']>().toEqualTypeOf<
  ((value: number) => void) | undefined
>()
expectTypeOf<SliderProps['formatValue']>().toEqualTypeOf<
  ((value: number) => string) | undefined
>()
expectTypeOf<SliderProps['ref']>().toEqualTypeOf<
  ((element: HTMLInputElement) => void) | undefined
>()
expectTypeOf<ToggleProps['pressed']>().toEqualTypeOf<boolean | undefined>()
expectTypeOf<ToggleProps['variant']>().toEqualTypeOf<
  ToggleVariant | undefined
>()
expectTypeOf<ToggleProps['size']>().toEqualTypeOf<ToggleSize | undefined>()
expectTypeOf<ToggleVariant>().toEqualTypeOf<'default' | 'outline'>()
expectTypeOf<ToggleGroupProps['items']>().toEqualTypeOf<
  readonly ToggleGroupItem[]
>()
expectTypeOf<ToggleGroupProps['type']>().toEqualTypeOf<
  ToggleGroupType | undefined
>()
expectTypeOf<ToggleGroupProps['onValueChange']>().toEqualTypeOf<
  ((value: string[]) => void) | undefined
>()
expectTypeOf<InputOTPProps['length']>().toEqualTypeOf<number | undefined>()
expectTypeOf<InputOTPProps['pattern']>().toEqualTypeOf<RegExp | undefined>()
expectTypeOf<InputOTPProps['onComplete']>().toEqualTypeOf<
  ((code: string) => void) | undefined
>()
expectTypeOf<NativeSelectProps['size']>().toEqualTypeOf<
  NativeSelectSize | undefined
>()
expectTypeOf<NativeSelectProps['options']>().toEqualTypeOf<
  readonly (NativeSelectOption | NativeSelectOptionGroup)[] | undefined
>()
expectTypeOf<InputGroupProps['size']>().toEqualTypeOf<
  InputGroupSize | undefined
>()
expectTypeOf<InputGroupProps['action']>().toEqualTypeOf<
  InputGroupAction | undefined
>()
expectTypeOf<ButtonGroupProps['label']>().toEqualTypeOf<string>()
expectTypeOf<ButtonGroupProps['orientation']>().toEqualTypeOf<
  'horizontal' | 'vertical' | undefined
>()
expectTypeOf<ComboboxProps['items']>().toEqualTypeOf<readonly ComboboxItem[]>()
expectTypeOf<ComboboxProps['value']>().toEqualTypeOf<
  string | null | undefined
>()
expectTypeOf<ComboboxProps['onValueChange']>().toEqualTypeOf<
  ((value: string | null) => void) | undefined
>()

// @ts-expect-error A slider needs a visible label.
const missingSliderLabel: SliderProps = { defaultValue: 1 }
void missingSliderLabel
// @ts-expect-error A toggle group needs a group label.
const missingGroupLabel: ToggleGroupProps = { items: [] }
void missingGroupLabel
// @ts-expect-error A combobox needs items.
const missingItems: ComboboxProps = { label: 'City' }
void missingItems
// @ts-expect-error The pattern is a RegExp, not a string.
const stringPattern: InputOTPProps = { label: 'Code', pattern: '[0-9]' }
void stringPattern

import { expectTypeOf } from 'expect-type'
import type { Child } from '@benosjs/dom'
import type {
  CalendarHeadingLevel,
  CalendarProps,
  CalendarWeekday,
} from '../registry/source/components/calendar.js'
import {
  fromISODate,
  toISODate,
} from '../registry/source/components/calendar.js'
import type {
  CommandDialogProps,
  CommandFilter,
  CommandGroup,
  CommandItem,
  CommandProps,
} from '../registry/source/components/command.js'
import type { DatePickerProps } from '../registry/source/components/date-picker.js'
import type {
  EmptyHeadingLevel,
  EmptyProps,
} from '../registry/source/components/empty.js'
import type {
  PaginationItem,
  PaginationProps,
} from '../registry/source/components/pagination.js'
import { paginationItems } from '../registry/source/components/pagination.js'
import type {
  ScrollAreaOrientation,
  ScrollAreaProps,
} from '../registry/source/components/scroll-area.js'
import type {
  TableCaptionProps,
  TableCellProps,
  TableProps,
  TableRowProps,
} from '../registry/source/components/table.js'

expectTypeOf<TableProps['striped']>().toEqualTypeOf<boolean | undefined>()
expectTypeOf<TableProps['ref']>().toEqualTypeOf<
  ((element: HTMLTableElement) => void) | undefined
>()
expectTypeOf<TableCaptionProps['side']>().toEqualTypeOf<
  'top' | 'bottom' | undefined
>()
expectTypeOf<TableRowProps['selected']>().toEqualTypeOf<boolean | undefined>()
expectTypeOf<TableCellProps['numeric']>().toEqualTypeOf<boolean | undefined>()

expectTypeOf<PaginationProps['page']>().toEqualTypeOf<number>()
expectTypeOf<PaginationProps['pageCount']>().toEqualTypeOf<number>()
expectTypeOf<PaginationProps['onPageChange']>().toEqualTypeOf<
  ((page: number) => void) | undefined
>()
expectTypeOf(paginationItems).returns.toEqualTypeOf<PaginationItem[]>()

expectTypeOf<ScrollAreaOrientation>().toEqualTypeOf<
  'vertical' | 'horizontal' | 'both'
>()
expectTypeOf<ScrollAreaProps['label']>().toEqualTypeOf<string>()
expectTypeOf<ScrollAreaProps['maxHeight']>().toEqualTypeOf<
  string | number | undefined
>()

expectTypeOf<EmptyHeadingLevel>().toEqualTypeOf<2 | 3 | 4 | 5 | 6>()
expectTypeOf<EmptyProps['headingLevel']>().toEqualTypeOf<
  EmptyHeadingLevel | undefined
>()

expectTypeOf<CalendarWeekday>().toEqualTypeOf<0 | 1 | 2 | 3 | 4 | 5 | 6>()
expectTypeOf<CalendarProps['value']>().toEqualTypeOf<Date | null | undefined>()
expectTypeOf<CalendarProps['onValueChange']>().toEqualTypeOf<
  ((date: Date) => void) | undefined
>()
expectTypeOf<CalendarProps['headingLevel']>().toEqualTypeOf<
  CalendarHeadingLevel | undefined
>()
expectTypeOf(toISODate).returns.toEqualTypeOf<string>()
expectTypeOf(fromISODate).returns.toEqualTypeOf<Date | undefined>()

expectTypeOf<DatePickerProps['label']>().toEqualTypeOf<string>()
expectTypeOf<DatePickerProps['value']>().toEqualTypeOf<
  Date | null | undefined
>()
expectTypeOf<DatePickerProps['format']>().toEqualTypeOf<
  Intl.DateTimeFormatOptions | undefined
>()
expectTypeOf<DatePickerProps['ref']>().toEqualTypeOf<
  ((element: HTMLDivElement) => void) | undefined
>()

expectTypeOf<CommandProps['groups']>().toEqualTypeOf<readonly CommandGroup[]>()
expectTypeOf<CommandGroup['items']>().toEqualTypeOf<readonly CommandItem[]>()
expectTypeOf<CommandProps['onSelect']>().toEqualTypeOf<
  ((item: CommandItem) => void) | undefined
>()
expectTypeOf<CommandDialogProps['shortcut']>().toEqualTypeOf<
  boolean | undefined
>()
expectTypeOf<CommandDialogProps['ref']>().toEqualTypeOf<
  ((element: HTMLDivElement) => void) | undefined
>()

// @ts-expect-error A scroll area needs an accessible name.
const unnamedScrollArea: ScrollAreaProps = { children: 'Notes' }
void unnamedScrollArea
const physicalOrientation: ScrollAreaProps = {
  label: 'Notes',
  // @ts-expect-error Orientation is vertical, horizontal or both.
  orientation: 'x',
}
void physicalOrientation
const pageOneHeading: EmptyProps = {
  title: 'Nothing here',
  // @ts-expect-error The page title owns h1; empty states start at h2.
  headingLevel: 1,
}
void pageOneHeading
// @ts-expect-error Pagination needs the total number of pages.
const missingCount: PaginationProps = { page: 1 }
void missingCount
const sundayAsSeven: CalendarProps = {
  // @ts-expect-error Weekdays are numbered 0 (Sunday) to 6.
  weekStartsOn: 7,
}
void sundayAsSeven
const stringDate: DatePickerProps = {
  label: 'Due date',
  // @ts-expect-error Dates are Date objects, not ISO strings.
  value: '2026-03-13',
}
void stringDate
// @ts-expect-error A command menu needs an accessible label.
const unlabelledCommand: CommandProps = { groups: [] }
void unlabelledCommand

// Props that share a name with a global attribute keep their own types.
expectTypeOf<PaginationProps['href']>().toEqualTypeOf<
  ((page: number) => string) | undefined
>()
expectTypeOf<CommandProps['filter']>().toEqualTypeOf<
  CommandFilter | undefined
>()
expectTypeOf<CalendarProps['min']>().toEqualTypeOf<Date | undefined>()
expectTypeOf<DatePickerProps['max']>().toEqualTypeOf<Date | undefined>()
expectTypeOf<EmptyProps['description']>().toEqualTypeOf<Child | undefined>()

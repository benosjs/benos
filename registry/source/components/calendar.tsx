import { computed, createUniqueId, signal, untrack } from '@benosjs/core'
import { Dynamic, For, mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type CalendarWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6
export type CalendarHeadingLevel = 2 | 3 | 4 | 5 | 6

export type CalendarProps = Omit<
  JSX.IntrinsicElements['div'],
  'class' | 'ref' | 'children' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max'
> & {
  id?: string
  class?: string
  /** Selected date (controlled). Only the local year, month and day are used. */
  value?: Date | null
  defaultValue?: Date | null
  onValueChange?: (date: Date) => void
  /** Visible month (controlled). Any date inside the month. */
  month?: Date
  defaultMonth?: Date
  onMonthChange?: (month: Date) => void
  /** Earliest selectable date. */
  min?: Date
  /** Latest selectable date. */
  max?: Date
  isDateDisabled?: (date: Date) => boolean
  /** BCP 47 locale for month, weekday and day names. Defaults to the browser locale. */
  locale?: string
  /** First day of the week, 0 = Sunday. Defaults to the locale's when the engine reports it. */
  weekStartsOn?: CalendarWeekday
  /** Override "today" (useful for tests and server-rendered snapshots). */
  today?: Date
  /** Heading level of the month caption. Default 2. */
  headingLevel?: CalendarHeadingLevel
  previousLabel?: string
  nextLabel?: string
  ref?: (element: HTMLDivElement) => void
}

/** Local year/month/day key; comparisons never depend on time or time zone. */
export function calendarDateKey(date: Date): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
}

/** Formats a date as an ISO calendar date (YYYY-MM-DD) from its local parts. */
export function toISODate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Parses YYYY-MM-DD into a local date, or returns `undefined`. */
export function fromISODate(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return undefined
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return toISODate(date) === value ? date : undefined
}

const dateOnly = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1)
const addMonths = (date: Date, months: number) => {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  return new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay))
}
const sameMonth = (left: Date, right: Date) =>
  left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth()

/** The first day of the week for a locale, when the engine exposes week info. */
export function localeWeekStart(locale?: string): CalendarWeekday {
  try {
    const resolved = locale ?? new Intl.DateTimeFormat().resolvedOptions().locale
    const info = new Intl.Locale(resolved) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number }
      weekInfo?: { firstDay: number }
    }
    const week = info.getWeekInfo?.() ?? info.weekInfo
    if (week) return (week.firstDay % 7) as CalendarWeekday
  } catch {
    // Unknown locale or no week info: fall back to Sunday.
  }
  return 0
}

function Chevron(props: { side: 'previous' | 'next' }): JSX.Element {
  return (
    <svg
      class={'benos-calendar__icon benos-calendar__icon--' + props.side}
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      <polyline points={props.side === 'previous' ? '10 3 5 8 10 13' : '6 3 11 8 6 13'} />
    </svg>
  )
}

/**
 * A month grid following the WAI-ARIA date picker dialog pattern: one tab
 * stop, arrow keys by day and week, Home/End by week, Page Up/Down by month
 * and Shift+Page Up/Down by year.
 */
export function Calendar(props: CalendarProps): JSX.Element {
  const merged = mergeProps(
    {
      headingLevel: 2 as CalendarHeadingLevel,
      previousLabel: 'Previous month',
      nextLabel: 'Next month',
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'ref',
    'value',
    'defaultValue',
    'onValueChange',
    'month',
    'defaultMonth',
    'onMonthChange',
    'min',
    'max',
    'isDateDisabled',
    'locale',
    'weekStartsOn',
    'today',
    'headingLevel',
    'previousLabel',
    'nextLabel',
  ] as const)
  const id = local.id ?? createUniqueId()
  const headingId = id + '-heading'
  const today = computed(() => dateOnly(local.today ?? new Date()))
  const internalValue = signal<Date | null>(
    untrack(() => (local.defaultValue ? dateOnly(local.defaultValue) : null)),
  )
  const selected = () => {
    const value = local.value !== undefined ? local.value : internalValue()
    return value ? dateOnly(value) : null
  }
  const internalMonth = signal(
    untrack(() => startOfMonth(local.month ?? local.defaultMonth ?? selected() ?? today())),
  )
  const visibleMonth = computed(() => startOfMonth(local.month ?? internalMonth()))
  const focusedDate = signal<Date | null>(null)
  const weekStart = computed(() => local.weekStartsOn ?? localeWeekStart(local.locale))

  const formatters = computed(() => ({
    heading: new Intl.DateTimeFormat(local.locale, { month: 'long', year: 'numeric' }),
    day: new Intl.DateTimeFormat(local.locale, { day: 'numeric' }),
    full: new Intl.DateTimeFormat(local.locale, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    weekdayShort: new Intl.DateTimeFormat(local.locale, { weekday: 'short' }),
    weekdayLong: new Intl.DateTimeFormat(local.locale, { weekday: 'long' }),
  }))
  // 1 January 2023 was a Sunday.
  const weekdays = computed(() =>
    Array.from({ length: 7 }, (_, index) => {
      const date = new Date(2023, 0, 1 + ((weekStart() + index) % 7))
      return {
        key: date.getDay(),
        short: formatters().weekdayShort.format(date),
        long: formatters().weekdayLong.format(date),
      }
    }),
  )
  const weeks = computed(() => {
    const first = visibleMonth()
    const offset = (first.getDay() - weekStart() + 7) % 7
    const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
    const count = Math.ceil((offset + daysInMonth) / 7)
    const start = addDays(first, -offset)
    return Array.from({ length: count }, (_, week) =>
      Array.from({ length: 7 }, (_, day) => addDays(start, week * 7 + day)),
    )
  })

  const isDisabled = (date: Date) =>
    (local.min !== undefined && calendarDateKey(date) < calendarDateKey(local.min)) ||
    (local.max !== undefined && calendarDateKey(date) > calendarDateKey(local.max)) ||
    (local.isDateDisabled?.(date) ?? false)
  const inVisibleMonth = (date: Date | null): date is Date =>
    date !== null && sameMonth(date, visibleMonth())
  const tabbableKey = computed(() => {
    const focused = focusedDate()
    if (inVisibleMonth(focused)) return calendarDateKey(focused)
    const value = selected()
    if (inVisibleMonth(value)) return calendarDateKey(value)
    if (inVisibleMonth(today())) return calendarDateKey(today())
    return calendarDateKey(visibleMonth())
  })
  const previousDisabled = () =>
    local.min !== undefined && calendarDateKey(visibleMonth()) <= calendarDateKey(local.min)
  const nextDisabled = () =>
    local.max !== undefined &&
    calendarDateKey(addMonths(visibleMonth(), 1)) > calendarDateKey(local.max)

  let grid: HTMLTableElement | undefined

  function setMonth(month: Date): void {
    const next = startOfMonth(month)
    if (calendarDateKey(next) === calendarDateKey(visibleMonth())) return
    internalMonth.set(next)
    local.onMonthChange?.(next)
  }

  function focusDate(date: Date): void {
    queueMicrotask(() => {
      grid?.querySelector<HTMLElement>(`[data-date="${toISODate(date)}"]`)?.focus()
    })
  }

  function moveFocus(target: Date): void {
    let next = target
    if (local.min !== undefined && calendarDateKey(next) < calendarDateKey(local.min))
      next = dateOnly(local.min)
    if (local.max !== undefined && calendarDateKey(next) > calendarDateKey(local.max))
      next = dateOnly(local.max)
    focusedDate.set(next)
    if (!inVisibleMonth(next)) setMonth(next)
    focusDate(next)
  }

  function select(date: Date): void {
    if (isDisabled(date)) return
    internalValue.set(date)
    focusedDate.set(date)
    const moved = !inVisibleMonth(date)
    if (moved) setMonth(date)
    local.onValueChange?.(date)
    if (moved) focusDate(date)
  }

  const dayOf = (target: EventTarget | null) => {
    const element = target instanceof Element ? target.closest<HTMLElement>('[data-date]') : null
    return element?.dataset.date ? fromISODate(element.dataset.date) : undefined
  }

  const onKeydown = (event: KeyboardEvent) => {
    const current = dayOf(event.target)
    if (!current || event.altKey || event.ctrlKey || event.metaKey) return
    const rtl = grid !== undefined && getComputedStyle(grid).direction === 'rtl'
    const column = (current.getDay() - weekStart() + 7) % 7
    let next: Date
    switch (event.key) {
      case 'ArrowLeft':
        next = addDays(current, rtl ? 1 : -1)
        break
      case 'ArrowRight':
        next = addDays(current, rtl ? -1 : 1)
        break
      case 'ArrowUp':
        next = addDays(current, -7)
        break
      case 'ArrowDown':
        next = addDays(current, 7)
        break
      case 'Home':
        next = addDays(current, -column)
        break
      case 'End':
        next = addDays(current, 6 - column)
        break
      case 'PageUp':
        next = addMonths(current, event.shiftKey ? -12 : -1)
        break
      case 'PageDown':
        next = addMonths(current, event.shiftKey ? 12 : 1)
        break
      default:
        return
    }
    event.preventDefault()
    moveFocus(next)
  }

  const ref = (element: HTMLDivElement) => local.ref?.(element)

  return (
    <div
      {...native}
      id={id}
      class={['benos-calendar', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      <div class="benos-calendar__header">
        <button
          type="button"
          tabIndex={0}
          class="benos-calendar__nav benos-calendar__nav--previous"
          aria-label={local.previousLabel}
          aria-disabled={previousDisabled() ? 'true' : undefined}
          onClick={() => {
            if (!previousDisabled()) setMonth(addMonths(visibleMonth(), -1))
          }}
        >
          <Chevron side="previous" />
        </button>
        <Dynamic
          component={'h' + local.headingLevel}
          id={headingId}
          class="benos-calendar__heading"
          aria-live="polite"
          aria-atomic="true"
          dir="auto"
        >
          {formatters().heading.format(visibleMonth())}
        </Dynamic>
        <button
          type="button"
          tabIndex={0}
          class="benos-calendar__nav benos-calendar__nav--next"
          aria-label={local.nextLabel}
          aria-disabled={nextDisabled() ? 'true' : undefined}
          onClick={() => {
            if (!nextDisabled()) setMonth(addMonths(visibleMonth(), 1))
          }}
        >
          <Chevron side="next" />
        </button>
      </div>
      <table
        class="benos-calendar__grid"
        role="grid"
        aria-labelledby={headingId}
        ref={(element: HTMLTableElement) => {
          grid = element
        }}
        onKeydown={onKeydown}
        onFocusin={(event) => {
          const date = dayOf(event.target)
          if (date) focusedDate.set(date)
        }}
      >
        <thead>
          <tr class="benos-calendar__weekdays">
            <For each={weekdays()} by={(weekday) => weekday.key}>
              {(weekday) => (
                <th scope="col" class="benos-calendar__weekday" abbr={weekday().long}>
                  {weekday().short}
                </th>
              )}
            </For>
          </tr>
        </thead>
        <tbody>
          <For each={weeks()} by={(week) => toISODate(week[0] as Date)}>
            {(week) => (
              <tr class="benos-calendar__week">
                <For each={week()} by={(date) => toISODate(date)}>
                  {(day) => {
                    const date = day()
                    const key = calendarDateKey(date)
                    const outside = () => !sameMonth(date, visibleMonth())
                    const isSelected = () => {
                      const value = selected()
                      return value !== null && calendarDateKey(value) === key
                    }
                    return (
                      <td
                        role="gridcell"
                        class="benos-calendar__cell"
                        aria-selected={isSelected() ? 'true' : undefined}
                      >
                        <button
                          type="button"
                          class={[
                            'benos-calendar__day',
                            outside() ? 'benos-calendar__day--outside' : undefined,
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          data-date={toISODate(date)}
                          data-outside={outside() ? '' : undefined}
                          data-selected={isSelected() ? '' : undefined}
                          tabIndex={tabbableKey() === key ? 0 : -1}
                          aria-label={formatters().full.format(date)}
                          aria-current={calendarDateKey(today()) === key ? 'date' : undefined}
                          aria-disabled={isDisabled(date) ? 'true' : undefined}
                          onClick={() => select(date)}
                        >
                          {formatters().day.format(date)}
                        </button>
                      </td>
                    )
                  }}
                </For>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  )
}

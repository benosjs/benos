import { createUniqueId, signal, untrack } from '@benosjs/core'
import { createPopover } from '@benosjs/primitives/popover'
import { mergeProps, Portal, Show, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'
import type { PopoverOptions } from '@benosjs/primitives/popover'
import { Calendar, toISODate } from './calendar.js'
import type { CalendarProps } from './calendar.js'
import { createOverlayHost } from './overlay-host.js'

export type DatePickerProps = Pick<
  CalendarProps,
  | 'min'
  | 'max'
  | 'isDateDisabled'
  | 'locale'
  | 'weekStartsOn'
  | 'today'
  | 'previousLabel'
  | 'nextLabel'
> &
  Pick<PopoverOptions, 'open' | 'defaultOpen' | 'positioning' | 'dir' | 'onOpenChange'> & {
    id?: string
    class?: string
    /** Visible label, associated with the trigger. */
    label: string
    /** Selected date (controlled). */
    value?: Date | null
    defaultValue?: Date | null
    onValueChange?: (date: Date) => void
    /** Text shown when no date is selected. */
    placeholder?: string
    /** Display format for the trigger. Default `{ dateStyle: 'long' }`. */
    format?: Intl.DateTimeFormatOptions
    /** Renders a hidden input with the ISO date (YYYY-MM-DD) for form posts. */
    name?: string
    /** Accessible name of the calendar dialog. Defaults to the label. */
    dialogLabel?: string
    disabled?: boolean
    ref?: (element: HTMLDivElement) => void
  }

/** A button that shows the chosen date and opens a calendar in a popover. */
export function DatePicker(props: DatePickerProps): JSX.Element {
  const merged = mergeProps(
    {
      placeholder: 'Pick a date',
      format: { dateStyle: 'long' } as Intl.DateTimeFormatOptions,
      disabled: false,
      positioning: {
        placement: 'bottom-start',
        strategy: 'fixed',
        flip: true,
        overflowPadding: 8,
        fitViewport: true,
      } as PopoverOptions['positioning'],
    },
    props,
  )
  const [local] = splitProps(merged, [
    'id',
    'class',
    'ref',
    'label',
    'value',
    'defaultValue',
    'onValueChange',
    'placeholder',
    'format',
    'name',
    'dialogLabel',
    'disabled',
    'min',
    'max',
    'isDateDisabled',
    'locale',
    'weekStartsOn',
    'today',
    'previousLabel',
    'nextLabel',
    'open',
    'defaultOpen',
    'positioning',
    'dir',
    'onOpenChange',
  ] as const)
  const id = local.id ?? createUniqueId()
  const labelId = id + '-label'
  const valueId = id + '-value'
  const internalValue = signal<Date | null>(untrack(() => local.defaultValue ?? null))
  const value = () => (local.value !== undefined ? local.value : internalValue())
  const formatter = () => new Intl.DateTimeFormat(local.locale, local.format)

  let rootElement: HTMLDivElement | undefined
  let contentElement: HTMLElement | undefined
  const target = createOverlayHost(
    () => rootElement,
    () => local.dir,
  )
  const machine = createPopover(
    () => ({
      id,
      ...(local.open === undefined ? {} : { open: local.open }),
      ...(local.defaultOpen === undefined ? {} : { defaultOpen: local.defaultOpen }),
      modal: false,
      autoFocus: true,
      portalled: true,
      closeOnInteractOutside: true,
      closeOnEscape: true,
      restoreFocus: true,
      initialFocusEl: () =>
        contentElement?.querySelector<HTMLElement>('.benos-calendar__day[tabindex="0"]') ?? null,
      positioning: { ...merged.positioning, ...local.positioning },
      ...(local.dir === undefined ? {} : { dir: local.dir }),
      ...(local.onOpenChange === undefined ? {} : { onOpenChange: local.onOpenChange }),
    }),
    () => rootElement,
  )
  const api = machine.api
  const machineTriggerProps = api().getTriggerProps()
  const triggerId = String(machineTriggerProps.id)
  const machineTriggerRef = machineTriggerProps.ref as
    ((element: HTMLButtonElement) => void) | undefined

  function choose(date: Date): void {
    internalValue.set(date)
    local.onValueChange?.(date)
    api().setOpen(false)
  }

  const ref = (element: HTMLDivElement) => {
    rootElement = element
    local.ref?.(element)
  }

  return (
    <div id={id} class={['benos-date-picker', local.class].filter(Boolean).join(' ')} ref={ref}>
      <label id={labelId} class="benos-date-picker__label" for={triggerId} dir="auto">
        {local.label}
      </label>
      <div {...api().getAnchorProps()}>
        <button
          {...api().getTriggerProps()}
          ref={(element: HTMLButtonElement) => machineTriggerRef?.(element)}
          type="button"
          tabIndex={0}
          class="benos-date-picker__trigger"
          aria-labelledby={labelId + ' ' + valueId}
          disabled={local.disabled}
          data-placeholder={value() ? undefined : ''}
        >
          <span id={valueId} class="benos-date-picker__value" dir="auto">
            {value() ? formatter().format(value() as Date) : local.placeholder}
          </span>
          <svg class="benos-date-picker__icon" viewBox="0 0 16 16" aria-hidden="true">
            <rect x="2" y="3" width="12" height="11" rx="2" />
            <line x1="2" y1="6.5" x2="14" y2="6.5" />
            <line x1="5.5" y1="1.5" x2="5.5" y2="4" />
            <line x1="10.5" y1="1.5" x2="10.5" y2="4" />
          </svg>
        </button>
      </div>
      {local.name !== undefined && (
        <input type="hidden" name={local.name} value={value() ? toISODate(value() as Date) : ''} />
      )}
      <Show when={api().open}>
        <Portal mount={target()}>
          <div class="benos-date-picker__positioner" {...api().getPositionerProps()}>
            <section
              class="benos-date-picker__content"
              role="dialog"
              aria-label={local.dialogLabel ?? local.label}
              {...api().getContentProps()}
              ref={(element: HTMLElement) => {
                contentElement = element
              }}
            >
              <Calendar
                value={value()}
                onValueChange={choose}
                headingLevel={2}
                {...(local.min === undefined ? {} : { min: local.min })}
                {...(local.max === undefined ? {} : { max: local.max })}
                {...(local.isDateDisabled === undefined
                  ? {}
                  : { isDateDisabled: local.isDateDisabled })}
                {...(local.locale === undefined ? {} : { locale: local.locale })}
                {...(local.weekStartsOn === undefined ? {} : { weekStartsOn: local.weekStartsOn })}
                {...(local.today === undefined ? {} : { today: local.today })}
                {...(local.previousLabel === undefined
                  ? {}
                  : { previousLabel: local.previousLabel })}
                {...(local.nextLabel === undefined ? {} : { nextLabel: local.nextLabel })}
              />
            </section>
          </div>
        </Portal>
      </Show>
    </div>
  )
}

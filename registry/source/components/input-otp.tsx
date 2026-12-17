import { createUniqueId, onCleanup, onMount, signal } from '@benosjs/core'
import { For, mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type InputOTPProps = Omit<
  JSX.IntrinsicElements['input'],
  | 'class'
  | 'ref'
  | 'type'
  | 'value'
  | 'defaultValue'
  | 'maxLength'
  | 'pattern'
  | 'children'
  | 'disabled'
  | 'onInput'
  | 'onPaste'
> & {
  /** The id of the input. Generated when omitted. */
  id?: string
  /** Class for the root. */
  class?: string
  /** Visible label and accessible name. */
  label: string
  /** Number of characters. */
  length?: number
  /** Characters allowed in each slot. Defaults to digits. */
  pattern?: RegExp
  /** Controlled code. */
  value?: string
  /** Initial code when uncontrolled. */
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Called once all slots are filled. */
  onComplete?: (code: string) => void
  invalid?: boolean
  disabled?: boolean
  /** Receives the underlying input. */
  ref?: (element: HTMLInputElement) => void
}

const DIGIT = /^\d$/u

export function InputOTP(props: InputOTPProps): JSX.Element {
  const merged = mergeProps(
    {
      length: 6,
      inputMode: 'numeric',
      autocomplete: 'one-time-code',
      invalid: false,
      disabled: false,
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'ref',
    'label',
    'length',
    'pattern',
    'value',
    'defaultValue',
    'onValueChange',
    'onComplete',
    'invalid',
    'disabled',
    'aria-invalid',
  ] as const)
  const id = local.id ?? createUniqueId()
  const sanitize = (text: string) => {
    const source = local.pattern ?? DIGIT
    // A global or sticky pattern keeps state between test() calls; drop those flags.
    const pattern = new RegExp(source.source, source.flags.replace(/[gy]/gu, ''))
    return Array.from(text)
      .filter((character) => pattern.test(character))
      .slice(0, local.length)
      .join('')
  }
  const initial = sanitize(local.defaultValue ?? '')
  const uncontrolled = signal(initial)
  const code = () => (local.value === undefined ? uncontrolled() : sanitize(local.value))
  const characters = () => Array.from(code())
  const focused = signal(false)
  const slots = () => Array.from({ length: local.length }, (_, index) => index)
  const activeSlot = () => (focused() ? Math.min(characters().length, local.length - 1) : -1)
  const ariaInvalid = () =>
    local.invalid || local['aria-invalid'] === true || local['aria-invalid'] === 'true'
      ? 'true'
      : undefined
  let input: HTMLInputElement | undefined

  function moveCaretToEnd(): void {
    if (!input || document.activeElement !== input) return
    const end = input.value.length
    if (input.selectionStart !== end || input.selectionEnd !== end)
      input.setSelectionRange(end, end)
  }

  function commit(next: string): void {
    const previous = code()
    if (input && input.value !== next) input.value = next
    if (next === previous) return
    uncontrolled.set(next)
    local.onValueChange?.(next)
    if (Array.from(next).length === local.length) local.onComplete?.(next)
    // A controlled input that was not updated snaps back to its value.
    if (input && local.value !== undefined && code() !== next) input.value = code()
  }

  function onPaste(event: ClipboardEvent): void {
    const pasted = sanitize(event.clipboardData?.getData('text') ?? '')
    event.preventDefault()
    if (!input || pasted === '') return
    if (Array.from(pasted).length >= local.length) {
      commit(pasted)
    } else {
      const start = input.selectionStart ?? input.value.length
      const end = input.selectionEnd ?? start
      commit(sanitize(input.value.slice(0, start) + pasted + input.value.slice(end)))
    }
    moveCaretToEnd()
  }

  // The reset event fires before the form restores its controls.
  const onReset = () =>
    setTimeout(() => {
      if (input) commit(sanitize(input.value))
    })
  let form: HTMLFormElement | null | undefined
  onMount(() => {
    form = input?.form
    form?.addEventListener('reset', onReset)
  })
  onCleanup(() => form?.removeEventListener('reset', onReset))

  const ref = (element: HTMLInputElement) => {
    input = element
    element.defaultValue = initial
    local.ref?.(element)
  }

  return (
    <div
      class={['benos-input-otp', local.class].filter(Boolean).join(' ')}
      data-invalid={ariaInvalid() ? 'true' : undefined}
      data-disabled={local.disabled ? 'true' : undefined}
    >
      <label class="benos-input-otp__label" for={id} dir="auto">
        {local.label}
      </label>
      {/* Codes read left to right in every language. */}
      <div class="benos-input-otp__control" dir="ltr">
        <div class="benos-input-otp__slots" aria-hidden="true">
          <For each={slots()} by={(index) => index}>
            {(index) => (
              <span
                class="benos-input-otp__slot"
                data-active={activeSlot() === index() ? 'true' : undefined}
                data-filled={characters()[index()] === undefined ? undefined : 'true'}
              >
                {characters()[index()] ?? ''}
                {activeSlot() === index() && characters()[index()] === undefined && (
                  <span class="benos-input-otp__caret" />
                )}
              </span>
            )}
          </For>
        </div>
        <input
          {...native}
          id={id}
          type="text"
          class="benos-input-otp__input"
          value={code()}
          maxLength={local.length}
          disabled={local.disabled}
          aria-invalid={ariaInvalid()}
          spellcheck={false}
          onInput={(event) => {
            commit(sanitize(event.currentTarget.value))
            moveCaretToEnd()
          }}
          onPaste={onPaste}
          onFocus={() => {
            focused.set(true)
            queueMicrotask(moveCaretToEnd)
          }}
          onBlur={() => focused.set(false)}
          onSelect={moveCaretToEnd}
          onClick={moveCaretToEnd}
          ref={ref}
        />
      </div>
    </div>
  )
}

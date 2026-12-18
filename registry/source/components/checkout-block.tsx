import { computed, createUniqueId, signal } from '@benosjs/core'
import { For, mergeProps, Show, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'
import { formModel } from '@benosjs/forms'
import type { FormIssue, StandardIssue, StandardSchemaV1 } from '@benosjs/forms'
import { mutation } from '@benosjs/query'
import { Alert } from './alert.js'
import { Button } from './button.js'
import { Card } from './card.js'
import { Input } from './input.js'
import { NativeSelect } from './native-select.js'
import type { NativeSelectOption } from './native-select.js'
import { Separator } from './separator.js'

export interface CheckoutItem {
  id: string
  name: string
  detail?: string
  quantity: number
  /** Unit price in the currency's major unit, such as 12.5. */
  price: number
}

export interface CheckoutValues {
  email: string
  name: string
  address: string
  city: string
  postalCode: string
  country: string
  cardName: string
  cardNumber: string
  expiry: string
  cvc: string
}

export interface CheckoutSubmission {
  values: CheckoutValues
  items: readonly CheckoutItem[]
  subtotal: number
  shipping: number
  tax: number
  total: number
}

export interface CheckoutBlockCopy {
  title: string
  contact: string
  email: string
  shipping: string
  name: string
  address: string
  city: string
  postalCode: string
  country: string
  countryPlaceholder: string
  payment: string
  paymentNote: string
  cardName: string
  cardNumber: string
  expiry: string
  expiryHint: string
  cvc: string
  pay: string
  paying: string
  summaryTitle: string
  quantity: string
  subtotal: string
  shippingCost: string
  tax: string
  total: string
  free: string
  errorsTitle: string
  required: string
  emailInvalid: string
  postalCodeInvalid: string
  cardNumberInvalid: string
  expiryInvalid: string
  expiryPast: string
  cvcInvalid: string
}

export const checkoutBlockCopy: CheckoutBlockCopy = {
  title: 'Checkout',
  contact: 'Contact',
  email: 'Email',
  shipping: 'Shipping address',
  name: 'Full name',
  address: 'Street address',
  city: 'City',
  postalCode: 'Postal code',
  country: 'Country or region',
  countryPlaceholder: 'Choose…',
  payment: 'Payment',
  paymentNote:
    'Layout only: no payment is taken. Connect your payment provider’s own fields before going live.',
  cardName: 'Name on card',
  cardNumber: 'Card number',
  expiry: 'Expiry date',
  expiryHint: 'MM/YY',
  cvc: 'Security code',
  pay: 'Pay {total}',
  paying: 'Processing…',
  summaryTitle: 'Order summary',
  quantity: 'Quantity: {count}',
  subtotal: 'Subtotal',
  shippingCost: 'Shipping',
  tax: 'Tax',
  total: 'Total',
  free: 'Free',
  errorsTitle: 'Check the highlighted fields',
  required: 'Enter your {field}.',
  emailInvalid: 'Enter an email address like name@example.com.',
  postalCodeInvalid: 'Enter a valid postal code.',
  cardNumberInvalid: 'Enter a valid card number.',
  expiryInvalid: 'Enter the expiry date as MM/YY.',
  expiryPast: 'This card has expired.',
  cvcInvalid: 'Enter the 3 or 4 digit security code.',
}

export const checkoutCountries: readonly NativeSelectOption[] = [
  { value: 'CA', label: 'Canada' },
  { value: 'DE', label: 'Germany' },
  { value: 'FR', label: 'France' },
  { value: 'LB', label: 'Lebanon' },
  { value: 'GB', label: 'United Kingdom' },
  { value: 'US', label: 'United States' },
]

export interface CheckoutBlockOwnProps {
  id?: string
  class?: string
  items: readonly CheckoutItem[]
  /** Shipping cost; 0 shows "Free". */
  shippingCost?: number
  /** Tax rate applied to the subtotal, such as 0.08. */
  taxRate?: number
  /** ISO 4217 currency code (default "USD"). */
  currency?: string
  /** Locale for money formatting; the page's locale when omitted. */
  locale?: string
  countries?: readonly NativeSelectOption[]
  /** Starting values, for example a saved address. */
  initialValues?: Partial<CheckoutValues>
  /**
   * Receives valid values and the totals. Return a promise to keep the form
   * busy; reject to show the error's message. Send card data only to your
   * payment provider.
   */
  onSubmit?: (submission: CheckoutSubmission) => unknown
  copy?: Partial<CheckoutBlockCopy>
  dir?: 'ltr' | 'rtl'
  ref?: (element: HTMLElement) => void
}

export type CheckoutBlockProps = Omit<
  JSX.IntrinsicElements['section'],
  keyof CheckoutBlockOwnProps | 'children'
> &
  CheckoutBlockOwnProps

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u
const POSTAL_CODE = /^[\p{L}\p{N}][\p{L}\p{N} -]{1,9}$/u
const EXPIRY = /^(0[1-9]|1[0-2])\s*\/\s*(\d{2})$/u
const FOCUSABLE = 'input,select,textarea,button,[tabindex]'

/** A Standard Schema from a plain check function, so no validation library is required. */
function rules<T>(check: (values: T) => StandardIssue[]): StandardSchemaV1<T, T> {
  return {
    '~standard': {
      version: 1,
      vendor: 'benos-blocks',
      validate: (value) => {
        const issues = check(value as T)
        return issues.length > 0 ? { issues } : { value: value as T }
      },
    },
  }
}

/** Luhn checksum, which every card number satisfies. */
function luhn(digits: string): boolean {
  let sum = 0
  for (let index = 0; index < digits.length; index++) {
    let digit = Number(digits[digits.length - 1 - index])
    if (index % 2 === 1) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
  }
  return sum % 10 === 0
}

function focusField(id: string): void {
  const element = document.getElementById(id)
  const target = element?.matches(FOCUSABLE)
    ? element
    : element?.querySelector<HTMLElement>(FOCUSABLE)
  target?.focus()
}

function ErrorSummary(props: {
  id: string
  title: string
  issues: readonly FormIssue[]
  fieldIds: Readonly<Record<string, string>>
  ref: (element: HTMLDivElement) => void
}): JSX.Element {
  return (
    <Alert
      id={props.id}
      tone="danger"
      class="benos-block-error-summary"
      title={props.title}
      tabIndex={-1}
      ref={props.ref}
    >
      <ul class="benos-block-error-summary__list">
        <For each={props.issues} by={(issue) => issue.path + '\u0000' + issue.message}>
          {(issue) => {
            const target = props.fieldIds[issue().path]
            return (
              <li dir="auto">
                {target === undefined ? (
                  issue().message
                ) : (
                  <a
                    href={'#' + target}
                    onClick={(event) => {
                      event.preventDefault()
                      focusField(target)
                    }}
                  >
                    {issue().message}
                  </a>
                )}
              </li>
            )
          }}
        </For>
      </ul>
    </Alert>
  )
}

const FIELDS = [
  'email',
  'name',
  'address',
  'city',
  'postalCode',
  'country',
  'cardName',
  'cardNumber',
  'expiry',
  'cvc',
] as const

/**
 * An order summary beside contact, shipping and payment fields, validated
 * with `@benosjs/forms`. It is a layout: there is no payment integration, and
 * valid values go to `onSubmit`.
 */
export function CheckoutBlock(props: CheckoutBlockProps): JSX.Element {
  const merged = mergeProps(
    { shippingCost: 0, taxRate: 0, currency: 'USD', countries: checkoutCountries },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'items',
    'shippingCost',
    'taxRate',
    'currency',
    'locale',
    'countries',
    'initialValues',
    'onSubmit',
    'copy',
    'dir',
    'ref',
  ] as const)
  const id = local.id ?? createUniqueId()
  const text = (key: keyof CheckoutBlockCopy, values: Record<string, string> = {}): string =>
    (local.copy?.[key] ?? checkoutBlockCopy[key]).replace(/\{(\w+)\}/gu, (match, name: string) =>
      name in values ? (values[name] ?? match) : match,
    )
  const money = (value: number) =>
    new Intl.NumberFormat(local.locale, { style: 'currency', currency: local.currency }).format(
      value,
    )
  const subtotal = computed(() =>
    local.items.reduce((sum, item) => sum + item.price * item.quantity, 0),
  )
  const tax = computed(() => Math.round(subtotal() * local.taxRate * 100) / 100)
  const total = computed(() => subtotal() + local.shippingCost + tax())
  const attempted = signal(false)
  let summaryElement: HTMLDivElement | undefined

  const required = (value: string, field: keyof CheckoutValues): StandardIssue[] =>
    value.trim() === ''
      ? [{ message: text('required', { field: text(field).toLocaleLowerCase() }), path: [field] }]
      : []
  const form = formModel({
    initial: (): CheckoutValues => ({
      email: '',
      name: '',
      address: '',
      city: '',
      postalCode: '',
      country: '',
      cardName: '',
      cardNumber: '',
      expiry: '',
      cvc: '',
      ...local.initialValues,
    }),
    schema: rules<CheckoutValues>((values) => {
      const issues: StandardIssue[] = []
      if (values.email.trim() === '') issues.push(...required(values.email, 'email'))
      else if (!EMAIL.test(values.email.trim()))
        issues.push({ message: text('emailInvalid'), path: ['email'] })
      issues.push(...required(values.name, 'name'))
      issues.push(...required(values.address, 'address'))
      issues.push(...required(values.city, 'city'))
      if (values.postalCode.trim() === '') issues.push(...required(values.postalCode, 'postalCode'))
      else if (!POSTAL_CODE.test(values.postalCode.trim()))
        issues.push({ message: text('postalCodeInvalid'), path: ['postalCode'] })
      issues.push(...required(values.country, 'country'))
      issues.push(...required(values.cardName, 'cardName'))
      const digits = values.cardNumber.replace(/[\s-]/gu, '')
      if (digits === '') issues.push(...required(values.cardNumber, 'cardNumber'))
      else if (!/^\d{12,19}$/u.test(digits) || !luhn(digits))
        issues.push({ message: text('cardNumberInvalid'), path: ['cardNumber'] })
      const expiry = EXPIRY.exec(values.expiry.trim())
      if (values.expiry.trim() === '') issues.push(...required(values.expiry, 'expiry'))
      else if (!expiry) issues.push({ message: text('expiryInvalid'), path: ['expiry'] })
      else {
        const now = new Date()
        const year = 2000 + Number(expiry[2])
        const month = Number(expiry[1])
        if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1))
          issues.push({ message: text('expiryPast'), path: ['expiry'] })
      }
      if (!/^\d{3,4}$/u.test(values.cvc.trim()))
        issues.push({ message: text('cvcInvalid'), path: ['cvc'] })
      return issues
    }),
    save: mutation({
      run: (values: CheckoutValues) =>
        Promise.resolve(
          local.onSubmit?.({
            values,
            items: local.items,
            subtotal: subtotal(),
            shipping: local.shippingCost,
            tax: tax(),
            total: total(),
          }),
        ),
    }),
  })()
  const fieldIds: Record<string, string> = {}
  for (const name of FIELDS) fieldIds[name] = form.field(name).id

  const submit = (event: Event) => {
    void form.submit(event).then((result) => {
      attempted.set(true)
      if (!result.ok && result.reason === 'invalid') summaryElement?.focus()
    })
  }
  const issues = () => (attempted() ? form.issues() : [])
  const ref = (element: HTMLElement) => local.ref?.(element)

  return (
    <section
      {...native}
      id={id}
      dir={local.dir}
      class={['benos-checkout-block', local.class].filter(Boolean).join(' ')}
      aria-labelledby={id + '-title'}
      ref={ref}
    >
      <h2 class="benos-checkout-block__title" id={id + '-title'} dir="auto">
        {text('title')}
      </h2>
      <div class="benos-checkout-block__layout">
        <form class="benos-checkout-block__form" noValidate onSubmit={submit}>
          <Show when={issues().length > 0}>
            <ErrorSummary
              id={id + '-errors'}
              title={text('errorsTitle')}
              issues={issues()}
              fieldIds={fieldIds}
              ref={(element) => {
                summaryElement = element
              }}
            />
          </Show>
          <fieldset class="benos-checkout-block__fieldset">
            <legend class="benos-checkout-block__legend" dir="auto">
              {text('contact')}
            </legend>
            <form.Field
              name="email"
              component={Input}
              label={text('email')}
              type="email"
              autocomplete="email"
            />
          </fieldset>
          <fieldset class="benos-checkout-block__fieldset">
            <legend class="benos-checkout-block__legend" dir="auto">
              {text('shipping')}
            </legend>
            <form.Field
              name="name"
              component={Input}
              label={text('name')}
              autocomplete="shipping name"
            />
            <form.Field
              name="address"
              component={Input}
              label={text('address')}
              autocomplete="shipping street-address"
            />
            <div class="benos-checkout-block__row">
              <form.Field
                name="city"
                component={Input}
                label={text('city')}
                autocomplete="shipping address-level2"
              />
              <form.Field
                name="postalCode"
                component={Input}
                label={text('postalCode')}
                autocomplete="shipping postal-code"
              />
            </div>
            <form.Field
              name="country"
              component={NativeSelect}
              label={text('country')}
              autocomplete="shipping country"
              options={[{ value: '', label: text('countryPlaceholder') }, ...local.countries]}
            />
          </fieldset>
          <fieldset class="benos-checkout-block__fieldset">
            <legend class="benos-checkout-block__legend" dir="auto">
              {text('payment')}
            </legend>
            <Alert tone="info" class="benos-checkout-block__note">
              {text('paymentNote')}
            </Alert>
            <form.Field
              name="cardName"
              component={Input}
              label={text('cardName')}
              autocomplete="cc-name"
            />
            <form.Field
              name="cardNumber"
              component={Input}
              label={text('cardNumber')}
              inputMode="numeric"
              autocomplete="cc-number"
              placeholder="4242 4242 4242 4242"
              dir="ltr"
            />
            <div class="benos-checkout-block__row">
              <form.Field
                name="expiry"
                component={Input}
                label={text('expiry')}
                description={text('expiryHint')}
                inputMode="numeric"
                autocomplete="cc-exp"
                placeholder="12/30"
                dir="ltr"
              />
              <form.Field
                name="cvc"
                component={Input}
                label={text('cvc')}
                inputMode="numeric"
                autocomplete="cc-csc"
                placeholder="123"
                dir="ltr"
              />
            </div>
          </fieldset>
          <Show when={form.error()}>
            {(message) => (
              <Alert tone="danger" live>
                {message()}
              </Alert>
            )}
          </Show>
          <Button
            type="submit"
            size="lg"
            class="benos-checkout-block__submit"
            aria-disabled={form.submitting()}
          >
            {form.submitting() ? text('paying') : text('pay', { total: money(total()) })}
          </Button>
        </form>

        <Card class="benos-checkout-block__summary">
          <section aria-labelledby={id + '-summary-title'}>
            <h3 class="benos-checkout-block__summary-title" id={id + '-summary-title'} dir="auto">
              {text('summaryTitle')}
            </h3>
            <ul class="benos-checkout-block__items">
              {local.items.map((item) => (
                <li class="benos-checkout-block__item">
                  <span class="benos-checkout-block__item-text">
                    <span class="benos-checkout-block__item-name" dir="auto">
                      {item.name}
                    </span>
                    {item.detail !== undefined && (
                      <span class="benos-checkout-block__muted" dir="auto">
                        {item.detail}
                      </span>
                    )}
                    <span class="benos-checkout-block__muted" dir="auto">
                      {text('quantity', { count: String(item.quantity) })}
                    </span>
                  </span>
                  <span class="benos-checkout-block__money">
                    {money(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>
            <Separator decorative />
            <dl class="benos-checkout-block__totals">
              <div>
                <dt dir="auto">{text('subtotal')}</dt>
                <dd class="benos-checkout-block__money">{money(subtotal())}</dd>
              </div>
              <div>
                <dt dir="auto">{text('shippingCost')}</dt>
                <dd class="benos-checkout-block__money">
                  {local.shippingCost === 0 ? text('free') : money(local.shippingCost)}
                </dd>
              </div>
              <Show when={local.taxRate > 0}>
                <div>
                  <dt dir="auto">{text('tax')}</dt>
                  <dd class="benos-checkout-block__money">{money(tax())}</dd>
                </div>
              </Show>
              <div class="benos-checkout-block__total">
                <dt dir="auto">{text('total')}</dt>
                <dd class="benos-checkout-block__money">{money(total())}</dd>
              </div>
            </dl>
          </section>
        </Card>
      </div>
    </section>
  )
}

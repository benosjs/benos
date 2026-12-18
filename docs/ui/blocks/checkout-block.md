# Checkout block

`CheckoutBlock` lays out a checkout page: an order summary beside contact,
shipping and payment fields, validated with `@benosjs/forms`. It is a layout
only. It takes no payment and sends nothing; valid values go to `onSubmit`.
Before going live, replace the card fields with your payment provider's own
hosted fields, so card data never passes through your code.

```sh
npx benos add checkout-block
```

**API:** `items` (`{ id, name, detail?, quantity, price }`, prices in the
currency's major unit) is required. `shippingCost` (default 0, shown as
"Free"), `taxRate` (such as `0.08`), `currency` (default `USD`), `locale`,
`countries` (`{ value, label }` options; a short default list is exported as
`checkoutCountries`), `initialValues` (for example a saved address).
`onSubmit` receives `{ values, items, subtotal, shipping, tax, total }`;
return a promise to keep the form busy and reject to show the error's
message. `copy`, `dir`, `id`, `class`, callback `ref` (the root `section`).

```tsx
import { CheckoutBlock } from '@/components/ui/checkout-block'
import type { CheckoutSubmission } from '@/components/ui/checkout-block'

declare function placeOrder(order: CheckoutSubmission): Promise<void>

export function Checkout() {
  return (
    <CheckoutBlock
      currency="EUR"
      locale="fr-FR"
      shippingCost={4.9}
      taxRate={0.2}
      items={[
        { id: 'mug', name: 'Mug', detail: 'Blue', quantity: 2, price: 14 },
      ]}
      onSubmit={placeOrder}
    />
  )
}
```

Validation covers required fields, the email format, a postal code shape,
the card number's length and checksum, an `MM/YY` expiry that is not in the
past, and a 3 or 4 digit security code. Test with a payment provider's
published test card such as 4242 4242 4242 4242.

**Accessibility:** contact, shipping and payment are fieldsets with legends.
Every input is labelled, carries an `autocomplete` token (`email`,
`shipping street-address`, `cc-number`, `cc-exp`, …) and a numeric keypad
hint for card fields. After a submit with errors, an error summary takes
focus and links to each field; field errors are linked with
`aria-describedby`. Card fields stay left-to-right in RTL. The order summary
is a named region with a list of items and a description list of totals. On
narrow containers the summary moves above the form so the total is seen
first.

Builds on `alert`, `button`, `card`, `input`, `native-select`, `separator`
and the `field` stylesheet.

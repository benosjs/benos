# Input OTP

`InputOTP` renders a one-time code field drawn as separate slots over a
single real input.

**API:** `label` is required and visible. `length` (default 6) sets the slot
count and `maxlength`. `pattern` is a per-character `RegExp` (default digits);
other characters are dropped while typing and pasting. Use `value` with
`onValueChange`, or `defaultValue`. `onComplete(code)` runs when every slot is
filled. `invalid` and `disabled` style the slots and set `aria-invalid` and
`disabled`. `inputMode` defaults to `numeric` and `autocomplete` to
`one-time-code`; `name`, `required` and other input attributes go to the
input, which also receives `id` and the callback `ref`.

```tsx
import { InputOTP } from '@/components/ui/input-otp'

export function VerifyCode() {
  return (
    <form method="post">
      <InputOTP
        label="Verification code"
        name="code"
        onComplete={(code) => console.log(code)}
      />
    </form>
  )
}
```

**Accessibility:** assistive technology sees one labelled text input; the
slots are `aria-hidden`. Typing, Backspace, paste and one-time-code autofill
work on that input, so a pasted `123-456` fills every slot. The caret always
stays at the end of the code, and the slot that receives the next character
is outlined. Slots read left to right in RTL pages, as codes do. The caret
blink stops under reduced motion.

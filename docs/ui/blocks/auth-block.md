# Auth block

`AuthBlock` renders a sign-in form and a sign-up form in one card, validated
with `@benosjs/forms`. It does no network work: valid values go to
`onSubmit`.

```sh
npx benos add auth-block
```

**API:** `mode` (`'sign-in' | 'sign-up'`) or `defaultMode`, with
`onModeChange`. `onSubmit` receives `{ mode, values }`: sign-in values are
`{ email, password, remember }`, sign-up values are
`{ name, email, password, confirmPassword, terms }`. Return a promise to keep
the form busy. Reject with an `Error` to show its message above the form, or
with an object carrying Standard Schema `issues` to put the messages under
fields. `forgotPasswordHref` (default `/forgot-password`, `null` hides it),
`minPasswordLength` (default 8, used by sign-up), `copy` (every visible
string, see `authBlockCopy`), `dir`, `id`, `class`, and the callback `ref`
(the root `section`).

```tsx
import { AuthBlock } from '@/components/ui/auth-block'
import type { AuthSubmission } from '@/components/ui/auth-block'

declare function signIn(email: string, password: string): Promise<boolean>
declare function signUp(
  name: string,
  email: string,
  password: string,
): Promise<void>

async function submit(submission: AuthSubmission): Promise<void> {
  if (submission.mode === 'sign-up') {
    const { name, email, password } = submission.values
    return signUp(name, email, password)
  }
  const ok = await signIn(submission.values.email, submission.values.password)
  // Standard Schema issues are shown under the field they name.
  if (!ok)
    throw {
      issues: [{ message: 'Email or password is wrong.', path: ['password'] }],
    }
}

export function AccountPage() {
  return <AuthBlock forgotPasswordHref="/account/reset" onSubmit={submit} />
}
```

**Accessibility:** the block is a `section` named by its heading. Each
field has a label; its error is linked with `aria-describedby` and the control
gets `aria-invalid`. After a submit with errors, an error summary appears
above the form and takes focus. It lists every problem as a link that moves
focus to the field. The summary updates as fields are fixed and disappears
when none are left. The mode switch is a button that stays in place, so focus
is not lost when the form changes. Failed submits are announced through an
alert. The password hint is the sign-up password's description. Inputs carry
`autocomplete` tokens (`email`, `current-password`, `new-password`, `name`).
Layout uses logical properties and follows RTL; motion is removed under
reduced motion.

Builds on `alert`, `button`, `card`, `checkbox`, `input` and the `field`
stylesheet.

import { createUniqueId, signal } from '@benosjs/core'
import { For, mergeProps, Show, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'
import { checked, formModel } from '@benosjs/forms'
import type { FormIssue, StandardIssue, StandardSchemaV1 } from '@benosjs/forms'
import { mutation } from '@benosjs/query'
import { Alert } from './alert.js'
import { Button } from './button.js'
import { Card } from './card.js'
import { Checkbox } from './checkbox.js'
import { Input } from './input.js'

export type AuthMode = 'sign-in' | 'sign-up'

export interface SignInValues {
  email: string
  password: string
  remember: boolean
}

export interface SignUpValues {
  name: string
  email: string
  password: string
  confirmPassword: string
  terms: boolean
}

export type AuthSubmission =
  { mode: 'sign-in'; values: SignInValues } | { mode: 'sign-up'; values: SignUpValues }

/** Every visible string of the block, so it can be translated. */
export interface AuthBlockCopy {
  signInTitle: string
  signUpTitle: string
  signInDescription: string
  signUpDescription: string
  name: string
  email: string
  password: string
  confirmPassword: string
  passwordHint: string
  remember: string
  terms: string
  forgotPassword: string
  signInSubmit: string
  signUpSubmit: string
  submitting: string
  toSignUpPrompt: string
  toSignUp: string
  toSignInPrompt: string
  toSignIn: string
  summaryTitle: string
  nameRequired: string
  emailRequired: string
  emailInvalid: string
  passwordRequired: string
  passwordShort: string
  passwordMismatch: string
  termsRequired: string
}

export const authBlockCopy: AuthBlockCopy = {
  signInTitle: 'Sign in',
  signUpTitle: 'Create your account',
  signInDescription: 'Welcome back. Enter your details to continue.',
  signUpDescription: 'It takes a minute. No card needed.',
  name: 'Full name',
  email: 'Email',
  password: 'Password',
  confirmPassword: 'Confirm password',
  passwordHint: 'At least {min} characters.',
  remember: 'Keep me signed in on this device',
  terms: 'I accept the terms of service',
  forgotPassword: 'Forgot your password?',
  signInSubmit: 'Sign in',
  signUpSubmit: 'Create account',
  submitting: 'Please wait…',
  toSignUpPrompt: 'New here?',
  toSignUp: 'Create an account',
  toSignInPrompt: 'Already have an account?',
  toSignIn: 'Sign in instead',
  summaryTitle: 'Check the highlighted fields',
  nameRequired: 'Enter your name.',
  emailRequired: 'Enter your email address.',
  emailInvalid: 'Enter an email address like name@example.com.',
  passwordRequired: 'Enter your password.',
  passwordShort: 'Use at least {min} characters.',
  passwordMismatch: 'The passwords do not match.',
  termsRequired: 'Accept the terms to continue.',
}

export interface AuthBlockOwnProps {
  id?: string
  class?: string
  /** Controlled mode. */
  mode?: AuthMode
  defaultMode?: AuthMode
  onModeChange?: (mode: AuthMode) => void
  /**
   * Receives valid values. Return a promise to keep the form busy; reject with
   * an error to show its message, or with Standard Schema `issues` to put
   * messages under fields (for example a taken email address).
   */
  onSubmit?: (submission: AuthSubmission) => unknown
  /** Target of the "forgot password" link. Pass `null` to hide it. */
  forgotPasswordHref?: string | null
  minPasswordLength?: number
  copy?: Partial<AuthBlockCopy>
  dir?: 'ltr' | 'rtl'
  ref?: (element: HTMLElement) => void
}

export type AuthBlockProps = Omit<
  JSX.IntrinsicElements['section'],
  keyof AuthBlockOwnProps | 'children'
> &
  AuthBlockOwnProps

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u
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

/** Moves focus to the control whose field id is `id`. */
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

/**
 * Sign-in and sign-up forms with validation from `@benosjs/forms`, an error
 * summary that takes focus after a failed submit, and a "forgot password"
 * link. It does no network work: valid values go to `onSubmit`.
 */
export function AuthBlock(props: AuthBlockProps): JSX.Element {
  const merged = mergeProps(
    {
      defaultMode: 'sign-in' as AuthMode,
      forgotPasswordHref: '/forgot-password' as string | null,
      minPasswordLength: 8,
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'mode',
    'defaultMode',
    'onModeChange',
    'onSubmit',
    'forgotPasswordHref',
    'minPasswordLength',
    'copy',
    'dir',
    'ref',
  ] as const)
  const id = local.id ?? createUniqueId()
  const text = (key: keyof AuthBlockCopy): string =>
    (local.copy?.[key] ?? authBlockCopy[key]).replace('{min}', String(local.minPasswordLength))
  const internalMode = signal<AuthMode>(local.defaultMode)
  const mode = () => local.mode ?? internalMode()
  const attempted = signal<AuthMode | undefined>(undefined)
  let summaryElement: HTMLDivElement | undefined

  const submitTo = <V,>(kind: AuthMode) =>
    mutation({
      run: (values: V) =>
        Promise.resolve(local.onSubmit?.({ mode: kind, values } as AuthSubmission)),
    })

  const passwordIssues = (password: string): StandardIssue[] =>
    password === ''
      ? [{ message: text('passwordRequired'), path: ['password'] }]
      : password.length < local.minPasswordLength
        ? [{ message: text('passwordShort'), path: ['password'] }]
        : []
  const emailIssues = (email: string): StandardIssue[] =>
    email.trim() === ''
      ? [{ message: text('emailRequired'), path: ['email'] }]
      : EMAIL.test(email.trim())
        ? []
        : [{ message: text('emailInvalid'), path: ['email'] }]

  const signIn = formModel({
    initial: (): SignInValues => ({ email: '', password: '', remember: false }),
    schema: rules<SignInValues>((values) => [
      ...emailIssues(values.email),
      ...(values.password === ''
        ? [{ message: text('passwordRequired'), path: ['password'] }]
        : []),
    ]),
    save: submitTo<SignInValues>('sign-in'),
  })()
  const signUp = formModel({
    initial: (): SignUpValues => ({
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      terms: false,
    }),
    schema: rules<SignUpValues>((values) => [
      ...(values.name.trim() === '' ? [{ message: text('nameRequired'), path: ['name'] }] : []),
      ...emailIssues(values.email),
      ...passwordIssues(values.password),
      ...(values.confirmPassword !== values.password
        ? [{ message: text('passwordMismatch'), path: ['confirmPassword'] }]
        : []),
      ...(values.terms ? [] : [{ message: text('termsRequired'), path: ['terms'] }]),
    ]),
    save: submitTo<SignUpValues>('sign-up'),
  })()
  const signInIds = {
    email: signIn.field('email').id,
    password: signIn.field('password').id,
    remember: signIn.field('remember').id,
  }
  const signUpIds = {
    name: signUp.field('name').id,
    email: signUp.field('email').id,
    password: signUp.field('password').id,
    confirmPassword: signUp.field('confirmPassword').id,
    terms: signUp.field('terms').id,
  }

  const setMode = (next: AuthMode) => {
    attempted.set(undefined)
    internalMode.set(next)
    local.onModeChange?.(next)
  }
  const submit = (event: Event) => {
    const current = mode()
    const form = current === 'sign-in' ? signIn : signUp
    void form.submit(event).then((result) => {
      attempted.set(current)
      // The summary lists every problem; it takes focus so it is read first.
      if (!result.ok && result.reason === 'invalid') summaryElement?.focus()
    })
  }
  const issues = () => {
    const current = mode()
    if (attempted() !== current) return []
    return (current === 'sign-in' ? signIn : signUp).issues()
  }
  const formError = () => (mode() === 'sign-in' ? signIn.error() : signUp.error())
  const busy = () => (mode() === 'sign-in' ? signIn.submitting() : signUp.submitting())
  const ref = (element: HTMLElement) => local.ref?.(element)

  return (
    <section
      {...native}
      id={id}
      dir={local.dir}
      class={['benos-auth-block', local.class].filter(Boolean).join(' ')}
      aria-labelledby={id + '-title'}
      ref={ref}
    >
      <Card class="benos-auth-block__card" variant="raised">
        <header class="benos-auth-block__header">
          <h2 class="benos-auth-block__title" id={id + '-title'} dir="auto">
            {mode() === 'sign-in' ? text('signInTitle') : text('signUpTitle')}
          </h2>
          <p class="benos-auth-block__description" dir="auto">
            {mode() === 'sign-in' ? text('signInDescription') : text('signUpDescription')}
          </p>
        </header>
        <Show when={issues().length > 0}>
          <ErrorSummary
            id={id + '-summary'}
            title={text('summaryTitle')}
            issues={issues()}
            fieldIds={mode() === 'sign-in' ? signInIds : signUpIds}
            ref={(element) => {
              summaryElement = element
            }}
          />
        </Show>
        <Show when={formError()}>
          {(message) => (
            <Alert tone="danger" live class="benos-auth-block__error">
              {message()}
            </Alert>
          )}
        </Show>
        <Show
          when={mode() === 'sign-in'}
          fallback={
            <form class="benos-auth-block__form" noValidate onSubmit={submit}>
              <signUp.Field
                name="name"
                component={Input}
                label={text('name')}
                autocomplete="name"
              />
              <signUp.Field
                name="email"
                component={Input}
                label={text('email')}
                type="email"
                autocomplete="email"
              />
              <signUp.Field
                name="password"
                component={Input}
                label={text('password')}
                description={text('passwordHint')}
                type="password"
                autocomplete="new-password"
              />
              <signUp.Field
                name="confirmPassword"
                component={Input}
                label={text('confirmPassword')}
                type="password"
                autocomplete="new-password"
              />
              <signUp.Field
                name="terms"
                component={Checkbox}
                bind={checked}
                label={text('terms')}
              />
              <Button type="submit" class="benos-auth-block__submit" aria-disabled={busy()}>
                {busy() ? text('submitting') : text('signUpSubmit')}
              </Button>
            </form>
          }
        >
          <form class="benos-auth-block__form" noValidate onSubmit={submit}>
            <signIn.Field
              name="email"
              component={Input}
              label={text('email')}
              type="email"
              autocomplete="email"
            />
            <signIn.Field
              name="password"
              component={Input}
              label={text('password')}
              type="password"
              autocomplete="current-password"
            />
            <div class="benos-auth-block__row">
              <signIn.Field
                name="remember"
                component={Checkbox}
                bind={checked}
                label={text('remember')}
              />
              <Show when={local.forgotPasswordHref}>
                {(href) => (
                  <a class="benos-auth-block__link" href={href()} dir="auto">
                    {text('forgotPassword')}
                  </a>
                )}
              </Show>
            </div>
            <Button type="submit" class="benos-auth-block__submit" aria-disabled={busy()}>
              {busy() ? text('submitting') : text('signInSubmit')}
            </Button>
          </form>
        </Show>
        <p class="benos-auth-block__switch" dir="auto">
          <span>{mode() === 'sign-in' ? text('toSignUpPrompt') : text('toSignInPrompt')}</span>{' '}
          <button
            type="button"
            tabIndex={0}
            class="benos-auth-block__switch-button"
            onClick={() => setMode(mode() === 'sign-in' ? 'sign-up' : 'sign-in')}
          >
            {mode() === 'sign-in' ? text('toSignUp') : text('toSignIn')}
          </button>
        </p>
      </Card>
    </section>
  )
}

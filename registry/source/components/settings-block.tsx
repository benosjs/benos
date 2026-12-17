import { createUniqueId, signal } from '@benosjs/core'
import { mergeProps, Show, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'
import { checked, formModel } from '@benosjs/forms'
import type { StandardIssue, StandardSchemaV1 } from '@benosjs/forms'
import { mutation } from '@benosjs/query'
import { Alert } from './alert.js'
import { AlertDialog } from './alert-dialog.js'
import { Button } from './button.js'
import { Card } from './card.js'
import { Input } from './input.js'
import { Separator } from './separator.js'
import { Switch } from './switch.js'
import { Tabs } from './tabs.js'
import { Textarea } from './textarea.js'

export type SettingsTab = 'profile' | 'notifications' | 'danger'

export interface ProfileSettings {
  name: string
  email: string
  bio: string
}

export interface NotificationSettings {
  productUpdates: boolean
  mentions: boolean
  securityAlerts: boolean
  weeklyDigest: boolean
}

export interface SettingsBlockCopy {
  title: string
  description: string
  sectionsLabel: string
  profileTab: string
  notificationsTab: string
  dangerTab: string
  profileTitle: string
  name: string
  email: string
  bio: string
  bioHint: string
  saveProfile: string
  profileSaved: string
  notificationsTitle: string
  productUpdates: string
  productUpdatesHint: string
  mentions: string
  mentionsHint: string
  securityAlerts: string
  securityAlertsHint: string
  weeklyDigest: string
  weeklyDigestHint: string
  saveNotifications: string
  notificationsSaved: string
  dangerTitle: string
  dangerDescription: string
  deleteAccount: string
  deleteTitle: string
  deleteDescription: string
  deleteConfirm: string
  cancel: string
  saving: string
  nameRequired: string
  emailInvalid: string
  bioTooLong: string
}

export const settingsBlockCopy: SettingsBlockCopy = {
  title: 'Settings',
  description: 'Manage your profile, what we send you, and your account.',
  sectionsLabel: 'Settings sections',
  profileTab: 'Profile',
  notificationsTab: 'Notifications',
  dangerTab: 'Danger zone',
  profileTitle: 'Public profile',
  name: 'Display name',
  email: 'Email',
  bio: 'About you',
  bioHint: 'Up to {max} characters. Shown on your profile.',
  saveProfile: 'Save profile',
  profileSaved: 'Profile saved.',
  notificationsTitle: 'Email notifications',
  productUpdates: 'Product updates',
  productUpdatesHint: 'New features and improvements, about once a month.',
  mentions: 'Mentions',
  mentionsHint: 'When someone mentions you in a comment.',
  securityAlerts: 'Security alerts',
  securityAlertsHint: 'Sign-ins from new devices and password changes.',
  weeklyDigest: 'Weekly digest',
  weeklyDigestHint: 'A summary of activity every Monday.',
  saveNotifications: 'Save preferences',
  notificationsSaved: 'Preferences saved.',
  dangerTitle: 'Delete account',
  dangerDescription:
    'Deleting your account removes your profile and all of your data. This cannot be undone.',
  deleteAccount: 'Delete account…',
  deleteTitle: 'Delete your account?',
  deleteDescription: 'Your profile and data will be removed permanently.',
  deleteConfirm: 'Delete account',
  cancel: 'Cancel',
  saving: 'Saving…',
  nameRequired: 'Enter a display name.',
  emailInvalid: 'Enter an email address like name@example.com.',
  bioTooLong: 'Keep it under {max} characters.',
}

export interface SettingsBlockOwnProps {
  id?: string
  class?: string
  /** Saved profile values. The form follows them until the user edits a field. */
  profile?: ProfileSettings
  notifications?: NotificationSettings
  /** Saves the profile. Reject with an error or with Standard Schema `issues` to show them. */
  onSaveProfile?: (values: ProfileSettings) => unknown
  onSaveNotifications?: (values: NotificationSettings) => unknown
  /** Runs when the deletion is confirmed in the dialog. */
  onDeleteAccount?: () => void
  /** Controlled tab, for example from the URL. */
  tab?: SettingsTab
  defaultTab?: SettingsTab
  onTabChange?: (tab: SettingsTab) => void
  bioMaxLength?: number
  copy?: Partial<SettingsBlockCopy>
  dir?: 'ltr' | 'rtl'
  ref?: (element: HTMLElement) => void
}

export type SettingsBlockProps = Omit<
  JSX.IntrinsicElements['section'],
  keyof SettingsBlockOwnProps | 'children'
> &
  SettingsBlockOwnProps

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u
const EMPTY_PROFILE: ProfileSettings = { name: '', email: '', bio: '' }
const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  productUpdates: true,
  mentions: true,
  securityAlerts: true,
  weeklyDigest: false,
}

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

/**
 * A settings page in tabs: a profile form, notification switches, and a
 * danger zone whose deletion is confirmed in an alert dialog.
 */
export function SettingsBlock(props: SettingsBlockProps): JSX.Element {
  const merged = mergeProps({ defaultTab: 'profile' as SettingsTab, bioMaxLength: 160 }, props)
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'profile',
    'notifications',
    'onSaveProfile',
    'onSaveNotifications',
    'onDeleteAccount',
    'tab',
    'defaultTab',
    'onTabChange',
    'bioMaxLength',
    'copy',
    'dir',
    'ref',
  ] as const)
  const id = local.id ?? createUniqueId()
  const text = (key: keyof SettingsBlockCopy): string =>
    (local.copy?.[key] ?? settingsBlockCopy[key]).replace('{max}', String(local.bioMaxLength))

  // Values saved through the block replace the props until the props change.
  const savedProfile = signal<ProfileSettings | undefined>(undefined)
  const savedNotifications = signal<NotificationSettings | undefined>(undefined)
  const profileStatus = signal('')
  const notificationStatus = signal('')

  const profileForm = formModel({
    source: () => savedProfile() ?? local.profile ?? EMPTY_PROFILE,
    from: (profile: ProfileSettings): ProfileSettings => ({ ...profile }),
    schema: rules<ProfileSettings>((values) => [
      ...(values.name.trim() === '' ? [{ message: text('nameRequired'), path: ['name'] }] : []),
      ...(EMAIL.test(values.email.trim())
        ? []
        : [{ message: text('emailInvalid'), path: ['email'] }]),
      ...(values.bio.length > local.bioMaxLength
        ? [{ message: text('bioTooLong'), path: ['bio'] }]
        : []),
    ]),
    save: mutation({
      run: async (values: ProfileSettings) => {
        profileStatus.set('')
        await local.onSaveProfile?.(values)
        savedProfile.set({ ...values })
        profileStatus.set(text('profileSaved'))
      },
    }),
  })()
  const notificationForm = formModel({
    source: () => savedNotifications() ?? local.notifications ?? DEFAULT_NOTIFICATIONS,
    from: (settings: NotificationSettings): NotificationSettings => ({ ...settings }),
    schema: rules<NotificationSettings>(() => []),
    save: mutation({
      run: async (values: NotificationSettings) => {
        notificationStatus.set('')
        await local.onSaveNotifications?.(values)
        savedNotifications.set({ ...values })
        notificationStatus.set(text('notificationsSaved'))
      },
    }),
  })()
  const ref = (element: HTMLElement) => local.ref?.(element)

  const profilePanel = (
    <Card class="benos-settings-block__panel">
      <h3 class="benos-settings-block__panel-title" dir="auto">
        {text('profileTitle')}
      </h3>
      <form class="benos-settings-block__form" noValidate onSubmit={profileForm.submit}>
        <profileForm.Field name="name" component={Input} label={text('name')} autocomplete="name" />
        <profileForm.Field
          name="email"
          component={Input}
          label={text('email')}
          type="email"
          autocomplete="email"
        />
        <profileForm.Field
          name="bio"
          component={Textarea}
          label={text('bio')}
          description={text('bioHint')}
          rows={3}
        />
        <Show when={profileForm.error()}>
          {(message) => (
            <Alert tone="danger" live>
              {message()}
            </Alert>
          )}
        </Show>
        <div class="benos-settings-block__actions">
          <Button type="submit" aria-disabled={profileForm.submitting()}>
            {profileForm.submitting() ? text('saving') : text('saveProfile')}
          </Button>
          <p class="benos-settings-block__status" role="status" dir="auto">
            {profileStatus()}
          </p>
        </div>
      </form>
    </Card>
  )

  const notificationField = (name: keyof NotificationSettings, hint: keyof SettingsBlockCopy) => (
    <notificationForm.Field
      name={name}
      component={Switch}
      bind={checked}
      label={text(name)}
      description={text(hint)}
      class="benos-settings-block__switch"
    />
  )
  const notificationsPanel = (
    <Card class="benos-settings-block__panel">
      <form
        class="benos-settings-block__form"
        noValidate
        aria-labelledby={id + '-notifications-title'}
        onSubmit={notificationForm.submit}
      >
        <h3 class="benos-settings-block__panel-title" id={id + '-notifications-title'} dir="auto">
          {text('notificationsTitle')}
        </h3>
        <div class="benos-settings-block__switches">
          {notificationField('productUpdates', 'productUpdatesHint')}
          {notificationField('mentions', 'mentionsHint')}
          {notificationField('securityAlerts', 'securityAlertsHint')}
          {notificationField('weeklyDigest', 'weeklyDigestHint')}
        </div>
        <Show when={notificationForm.error()}>
          {(message) => (
            <Alert tone="danger" live>
              {message()}
            </Alert>
          )}
        </Show>
        <div class="benos-settings-block__actions">
          <Button type="submit" aria-disabled={notificationForm.submitting()}>
            {notificationForm.submitting() ? text('saving') : text('saveNotifications')}
          </Button>
          <p class="benos-settings-block__status" role="status" dir="auto">
            {notificationStatus()}
          </p>
        </div>
      </form>
    </Card>
  )

  const dangerPanel = (
    <Card class="benos-settings-block__panel benos-settings-block__danger">
      <h3 class="benos-settings-block__panel-title" dir="auto">
        {text('dangerTitle')}
      </h3>
      <p class="benos-settings-block__danger-text" dir="auto">
        {text('dangerDescription')}
      </p>
      <Separator decorative />
      <AlertDialog
        id={id + '-delete'}
        class="benos-settings-block__delete"
        title={text('deleteTitle')}
        description={text('deleteDescription')}
        trigger={text('deleteAccount')}
        triggerVariant="danger"
        actionVariant="danger"
        actionLabel={text('deleteConfirm')}
        cancelLabel={text('cancel')}
        {...(local.dir === undefined ? {} : { dir: local.dir })}
        onAction={() => local.onDeleteAccount?.()}
      />
    </Card>
  )

  return (
    <section
      {...native}
      id={id}
      dir={local.dir}
      class={['benos-settings-block', local.class].filter(Boolean).join(' ')}
      aria-labelledby={id + '-title'}
      ref={ref}
    >
      <header class="benos-settings-block__header">
        <h2 class="benos-settings-block__title" id={id + '-title'} dir="auto">
          {text('title')}
        </h2>
        <p class="benos-settings-block__description" dir="auto">
          {text('description')}
        </p>
      </header>
      <Tabs
        id={id + '-tabs'}
        class="benos-settings-block__tabs"
        label={text('sectionsLabel')}
        {...(local.tab === undefined ? {} : { value: local.tab })}
        defaultValue={local.defaultTab}
        {...(local.dir === undefined ? {} : { dir: local.dir })}
        onValueChange={(details) => local.onTabChange?.(details.value as SettingsTab)}
        items={[
          { value: 'profile', label: text('profileTab'), content: profilePanel },
          {
            value: 'notifications',
            label: text('notificationsTab'),
            content: notificationsPanel,
          },
          { value: 'danger', label: text('dangerTab'), content: dangerPanel },
        ]}
      />
    </section>
  )
}

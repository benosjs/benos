# Settings block

`SettingsBlock` is a settings page in three tabs: a profile form, email
notification switches, and a danger zone whose account deletion is confirmed
in an alert dialog.

```sh
npx benos add settings-block
```

**API:** `profile` (`{ name, email, bio }`) and `notifications`
(`{ productUpdates, mentions, securityAlerts, weeklyDigest }`) are the saved
values; untouched fields follow them. `onSaveProfile(values)` and
`onSaveNotifications(values)` save; return a promise to keep the form busy,
reject to show an error or field `issues`. After a save, the form shows the
saved values and a status message. `onDeleteAccount()` runs when the deletion
is confirmed. `tab` (`'profile' | 'notifications' | 'danger'`) or
`defaultTab`, with `onTabChange`, so the active tab can live in the URL.
`bioMaxLength` (default 160), `copy`, `dir`, `id`, `class`, callback `ref`
(the root `section`).

```tsx
import { signal } from '@benosjs/core'
import { SettingsBlock } from '@/components/ui/settings-block'
import type { SettingsTab } from '@/components/ui/settings-block'

declare function saveProfile(values: {
  name: string
  email: string
  bio: string
}): Promise<void>
declare function deleteAccount(): void

export function SettingsPage() {
  const tab = signal<SettingsTab>('profile')
  return (
    <SettingsBlock
      tab={tab()}
      onTabChange={(next) => tab.set(next)}
      profile={{ name: 'Ada Lovelace', email: 'ada@example.com', bio: '' }}
      onSaveProfile={saveProfile}
      onDeleteAccount={deleteAccount}
    />
  )
}
```

To keep the tab in the URL with `@benosjs/router`, give the settings route a
search codec and pass its value as `tab`, calling `navigate` with the new
search in `onTabChange`.

**Accessibility:** the tabs follow the WAI-ARIA tabs pattern (arrow keys move
and select; pass `dir="rtl"` so left and right swap in RTL). Each form field
is labelled; errors are linked with `aria-describedby`, and a failed submit
moves focus to the first invalid field. Switches are `role="switch"` inputs
whose descriptions are their hints. Save results are announced through a
`status` region. The delete dialog is an `alertdialog` that starts on Cancel,
closes on Escape, and returns focus to its trigger.

Builds on `alert`, `alert-dialog`, `button`, `card`, `input`, `separator`,
`switch`, `tabs`, `textarea` and the `field` stylesheet.

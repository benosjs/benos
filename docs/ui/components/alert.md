# Alert

`Alert` renders a callout for information, success, warning, or error
messages.

**API:** `tone` is `info` (default), `success`, `warning`, or `danger`.
`title` and `icon` are optional children; the icon is hidden from assistive
technology. `live` (default `false`) announces the alert: `role="alert"` for
danger and warning, `role="status"` otherwise. Div attributes, `class`, `id`,
and a callback `ref` are supported.

```tsx
import { Alert } from '@/components/ui/alert'

export function QuotaWarning() {
  return (
    <Alert tone="warning" title="Quota almost used" icon="!">
      You have used 90% of this month’s quota.
    </Alert>
  )
}
```

**Accessibility:** keep `live` off for alerts that are present when the page
loads; screen readers find them while reading. Turn it on only for alerts
that appear after a user action, so they are announced once. Write the
message in text: tone colour is supplementary. The accent border uses logical
properties and moves to the right edge in RTL.

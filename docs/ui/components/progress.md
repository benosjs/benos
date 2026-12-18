# Progress

`Progress` renders a labelled progress bar.

**API:** `label` is required and names the bar. `value` is a number from 0 to
`max` (default 100); values outside the range are clamped. Omit `value` or
pass `null` for an indeterminate bar. `tone` is `brand` (default), `success`,
`warning`, or `danger`. `showValue` prints the percentage; `valueText`
replaces the spoken value.

```tsx
import { signal } from '@benosjs/core'
import { Progress } from '@/components/ui/progress'

export function Upload() {
  const sent = signal(3)
  return (
    <Progress
      label="Uploading files"
      value={sent()}
      max={5}
      valueText={`${sent()} of 5 files`}
    />
  )
}
```

**Accessibility:** the track has `role="progressbar"`, `aria-valuemin`,
`aria-valuemax`, `aria-valuenow` and `aria-valuetext`, and is named by the
visible label. An indeterminate bar has no `aria-valuenow`. The fill grows
from the inline start, so it starts on the right in RTL. Under reduced motion
the indeterminate bar is shown as a static, faded fill.

# Spinner

`Spinner` is a small loading indicator.

**API:** `size` is `sm`, `md` (default), or `lg`. `label` (default
`Loading`) is the announced text; pass `null` when a visible label sits next
to it, which hides the spinner from assistive technology.

```tsx
import { Spinner } from '@/components/ui/spinner'
import { Button } from '@/components/ui/button'

export function SavingButton() {
  return (
    <Button disabled>
      <Spinner size="sm" label={null} /> Saving
    </Button>
  )
}
```

**Accessibility:** a labelled spinner has `role="status"` and an
`aria-label`, so it is announced when it appears. Under reduced motion the
rotation slows to one turn every 2.4 seconds instead of stopping, so the page
still shows that work is in progress.

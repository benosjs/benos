# Slider

`Slider` renders a labelled native range input with a filled track.

**API:** `label` is required and names the input. `min` (default 0), `max`
(default 100) and `step` (default 1) are numbers. Use `value` with
`onValueChange` for a controlled slider, or `defaultValue` (default `min`)
for an uncontrolled one. `showValue` prints the value next to the label;
`formatValue` formats that text and sets `aria-valuetext`. `disabled`, `name`
and other input attributes go to the range input, which also receives `id`
and the callback `ref`; `class` goes to the root. Inside a form it submits
`name` and restores its initial value on reset. A two-thumb range is not
provided.

```tsx
import { signal } from '@benosjs/core'
import { Slider } from '@/components/ui/slider'

export function VolumeControl() {
  const volume = signal(60)
  return (
    <Slider
      label="Volume"
      name="volume"
      value={volume()}
      onValueChange={(next) => volume.set(next)}
      showValue
      formatValue={(value) => value + '%'}
    />
  )
}
```

**Accessibility:** the control is a native `<input type="range">`, so the
`slider` role, arrow keys, Page Up/Page Down, Home and End come from the
browser. The visible label is associated with `for`/`id`. Pass `formatValue`
when the number alone is not meaningful, for example a percentage or a
price. The track and thumb mirror in RTL. Chromium and Firefox also mirror
Left/Right arrows in RTL; WebKit keeps ArrowRight as increase. The thumb has
a focus ring, and its transition is removed under reduced motion.

# Aspect ratio

`AspectRatio` keeps its content at a fixed width-to-height ratio.

**API:** `ratio` is width divided by height (default `16 / 9`). Images, video
and iframes inside fill the box with `object-fit: cover`.

```tsx
import { AspectRatio } from '@/components/ui/aspect-ratio'

export function Cover() {
  return (
    <AspectRatio ratio={4 / 3}>
      <img src="/cover.jpg" alt="The team at the 2026 offsite" />
    </AspectRatio>
  )
}
```

**Accessibility:** a layout container with no role. Give media inside it a
text alternative.

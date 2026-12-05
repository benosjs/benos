import { expectTypeOf } from 'expect-type'
import type { JSX } from '@benosjs/dom'
import { PixelBadge } from '../registry/source/components/pixel-badge.js'
import type { PixelBadgeVariant } from '../registry/source/components/pixel-badge.js'
import { PixelButton } from '../registry/source/components/pixel-button.js'
import type {
  PixelButtonProps,
  PixelButtonSize,
  PixelButtonVariant,
} from '../registry/source/components/pixel-button.js'
import {
  PixelCard,
  PixelCardFooter,
  PixelCardText,
  PixelCardTitle,
} from '../registry/source/components/pixel-card.js'
import { PixelCheckbox } from '../registry/source/components/pixel-checkbox.js'
import { PixelDialog } from '../registry/source/components/pixel-dialog.js'
import {
  PixelField,
  PixelInput,
} from '../registry/source/components/pixel-input.js'
import type { PixelInputType } from '../registry/source/components/pixel-input.js'
import { PixelProgress } from '../registry/source/components/pixel-progress.js'
import { PixelRadio } from '../registry/source/components/pixel-radio.js'
import { PixelSelect } from '../registry/source/components/pixel-select.js'
import { PixelTabs } from '../registry/source/components/pixel-tabs.js'
import { PixelTextarea } from '../registry/source/components/pixel-textarea.js'
import { PixelToggle } from '../registry/source/components/pixel-toggle.js'
import { PixelWall } from '../registry/source/components/pixel-wall.js'
import type { WallReaction } from '../registry/source/components/pixel-wall-engine.js'

expectTypeOf<PixelButtonVariant>().toEqualTypeOf<
  'default' | 'primary' | 'ghost'
>()
expectTypeOf<PixelButtonSize>().toEqualTypeOf<'small' | 'regular' | 'large'>()
expectTypeOf<PixelBadgeVariant>().toEqualTypeOf<
  'default' | 'accent' | 'success' | 'danger'
>()
expectTypeOf<PixelInputType>().toEqualTypeOf<
  'email' | 'number' | 'password' | 'search' | 'tel' | 'text' | 'url'
>()
expectTypeOf<PixelButtonProps['ref']>().toEqualTypeOf<
  ((element: HTMLButtonElement) => void) | undefined
>()

expectTypeOf<WallReaction>().toEqualTypeOf<
  'none' | 'trail' | 'spotlight' | 'both'
>()

// Every component returns an element and accepts the props its docs show.
export const pixelExamples: JSX.Element[] = [
  <PixelButton variant="primary" size="large" disabled onClick={() => {}}>
    Save game
  </PixelButton>,
  <PixelCard accent flat>
    <PixelCardTitle>New high score</PixelCardTitle>
    <PixelCardText>You beat your best by 1,200 points.</PixelCardText>
    <PixelCardFooter>
      <PixelButton>Share</PixelButton>
    </PixelCardFooter>
  </PixelCard>,
  <PixelField label="Player name" hint="Three letters, like the arcade.">
    <PixelInput placeholder="AAA" />
  </PixelField>,
  <PixelField label="Email" error="That is not an email address.">
    <PixelInput type="email" invalid />
  </PixelField>,
  <PixelTextarea placeholder="What happened?" invalid={false} />,
  <PixelSelect>
    <option>Easy</option>
    <option>Hard</option>
  </PixelSelect>,
  <PixelCheckbox checked>Music</PixelCheckbox>,
  <PixelCheckbox aria-label="Mute" />,
  <PixelRadio name="class" value="mage">
    Mage
  </PixelRadio>,
  <PixelToggle>Screen shake</PixelToggle>,
  <PixelProgress value={60} />,
  <PixelProgress value={3} max={5} variant="success" size="small" />,
  <PixelBadge variant="accent">New</PixelBadge>,
  <PixelTabs
    label="Character"
    items={[
      { value: 'stats', label: 'Stats', content: 'Strength 12.' },
      { value: 'items', label: 'Items', content: 'A rusty sword.' },
    ]}
  />,
  <PixelWall dark reaction="both" look="blocks" cellSize={24} fade={600}>
    <h1>Ship it in pixels</h1>
  </PixelWall>,
  <PixelDialog
    title="Quit without saving?"
    trigger="Quit game"
    triggerVariant="ghost"
    triggerSize="small"
  >
    You will lose progress since the last checkpoint.
  </PixelDialog>,
]

export const wrongVariant: JSX.Element = (
  // @ts-expect-error The pixel button has no "danger" variant.
  <PixelButton variant="danger">No</PixelButton>
)
// @ts-expect-error A progress bar needs a value.
export const missingValue: JSX.Element = <PixelProgress />
// @ts-expect-error Tabs need a label for screen readers.
export const unlabelledTabs: JSX.Element = <PixelTabs items={[]} />
// @ts-expect-error The wall has four reactions, and "explode" is not one.
export const wrongReaction: JSX.Element = <PixelWall reaction="explode" />

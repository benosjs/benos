import { signal } from '@benosjs/core'
import { render } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import { PixelBadge } from '../../../registry/source/components/pixel-badge.js'
import { PixelButton } from '../../../registry/source/components/pixel-button.js'
import {
  PixelCard,
  PixelCardFooter,
  PixelCardText,
  PixelCardTitle,
} from '../../../registry/source/components/pixel-card.js'
import { PixelCheckbox } from '../../../registry/source/components/pixel-checkbox.js'
import { PixelDialog } from '../../../registry/source/components/pixel-dialog.js'
import {
  PixelField,
  PixelInput,
} from '../../../registry/source/components/pixel-input.js'
import { PixelProgress } from '../../../registry/source/components/pixel-progress.js'
import { PixelRadio } from '../../../registry/source/components/pixel-radio.js'
import { PixelSelect } from '../../../registry/source/components/pixel-select.js'
import { PixelTabs } from '../../../registry/source/components/pixel-tabs.js'
import { PixelTextarea } from '../../../registry/source/components/pixel-textarea.js'
import { PixelToggle } from '../../../registry/source/components/pixel-toggle.js'
import './pixel.css'

function Sample(props: { title: string; children: Child }): JSX.Element {
  return (
    <section class="pixel-sample">
      <h2>{props.title}</h2>
      <div class="pixel-sample__stage">{props.children}</div>
    </section>
  )
}

function PixelGallery(): JSX.Element {
  const coins = signal(3)

  return (
    <main class="pixel-gallery">
      <h1>Pixel components</h1>
      <p>The pixel set, rendered straight from the registry source.</p>
      <div class="pixel-grid">
        <Sample title="Button">
          <PixelButton
            variant="primary"
            data-testid="pixel-coin-button"
            onClick={() => coins.set(coins() + 1)}
          >
            Coins: {coins()}
          </PixelButton>
          <PixelButton>Load game</PixelButton>
          <PixelButton variant="ghost" size="small">
            Cancel
          </PixelButton>
        </Sample>
        <Sample title="Card">
          <PixelCard accent>
            <PixelCardTitle>New high score</PixelCardTitle>
            <PixelCardText>You beat your best by 1,200 points.</PixelCardText>
            <PixelCardFooter>
              <PixelButton variant="primary">Play again</PixelButton>
            </PixelCardFooter>
          </PixelCard>
        </Sample>
        <Sample title="Input">
          <PixelField
            label="Player name"
            hint="Three letters, like the arcade."
          >
            <PixelInput placeholder="AAA" />
          </PixelField>
          <PixelField label="Email" error="That is not an email address.">
            <PixelInput type="email" value="player-one" invalid />
          </PixelField>
        </Sample>
        <Sample title="Textarea and select">
          <PixelField label="Bug report">
            <PixelTextarea placeholder="What happened?" />
          </PixelField>
          <PixelField label="Difficulty">
            <PixelSelect>
              <option>Easy</option>
              <option selected>Normal</option>
              <option>Hard</option>
            </PixelSelect>
          </PixelField>
        </Sample>
        <Sample title="Checkbox, radio and toggle">
          <PixelCheckbox checked>Music</PixelCheckbox>
          <PixelCheckbox>Sound effects</PixelCheckbox>
          <PixelRadio name="pixel-class" checked>
            Warrior
          </PixelRadio>
          <PixelRadio name="pixel-class">Mage</PixelRadio>
          <PixelToggle checked>Screen shake</PixelToggle>
        </Sample>
        <Sample title="Progress and badge">
          <PixelProgress value={60} />
          <PixelProgress value={85} variant="success" size="small" />
          <PixelBadge>Lv 12</PixelBadge>
          <PixelBadge variant="accent">New</PixelBadge>
          <PixelBadge variant="success">Online</PixelBadge>
          <PixelBadge variant="danger">Boss</PixelBadge>
        </Sample>
        <Sample title="Tabs">
          <PixelTabs
            label="Character"
            items={[
              {
                value: 'stats',
                label: 'Stats',
                content: 'Strength 12, speed 9, luck 3.',
              },
              {
                value: 'items',
                label: 'Items',
                content: 'A rusty sword and two potions.',
              },
              {
                value: 'quests',
                label: 'Quests',
                content: 'Find the missing semicolon.',
              },
            ]}
          />
        </Sample>
        <Sample title="Dialog">
          <PixelDialog
            title="Quit without saving?"
            description="You will lose progress since the last checkpoint."
            trigger="Quit game"
            closeLabel="Keep playing"
          >
            Your last save was three minutes ago.
          </PixelDialog>
        </Sample>
      </div>
    </main>
  )
}

const root = document.getElementById('app')
if (root) render(() => <PixelGallery />, root)

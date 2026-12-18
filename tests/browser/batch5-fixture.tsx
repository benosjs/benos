import { render } from '@benosjs/dom'
import { signal } from '@benosjs/core'
import { Alert } from '../../registry/source/components/alert.js'
import { AspectRatio } from '../../registry/source/components/aspect-ratio.js'
import { Avatar } from '../../registry/source/components/avatar.js'
import { Breadcrumb } from '../../registry/source/components/breadcrumb.js'
import { Kbd, KbdGroup } from '../../registry/source/components/kbd.js'
import { Progress } from '../../registry/source/components/progress.js'
import { Skeleton } from '../../registry/source/components/skeleton.js'
import { Spinner } from '../../registry/source/components/spinner.js'
import '../../examples/ui-gallery/src/ui.css'
import type { JSX } from '@benosjs/dom'

export const batchFiveNames = [
  'alert',
  'avatar',
  'breadcrumb',
  'skeleton',
  'progress',
  'spinner',
  'kbd',
  'aspect-ratio',
] as const
type ComponentName = (typeof batchFiveNames)[number]

declare global {
  interface Window {
    __benosBatchFive: {
      render: (
        name: ComponentName,
        theme: 'light' | 'dark',
        direction: 'ltr' | 'rtl',
      ) => void
      setProgress: (value: number | null) => void
      refId: () => string | undefined
      refCount: () => number
    }
  }
}

const host = document.querySelector<HTMLElement>('#app')
if (!host) throw new Error('Batch 5 fixture host is missing')

let dispose: (() => void) | undefined
let lastRef: Element | undefined
let refsCalled = 0
const progressValue = signal<number | null>(40)

function recordRef(element: Element): void {
  refsCalled++
  lastRef = element
}

const fixtures: Record<ComponentName, () => JSX.Element> = {
  alert: () => (
    <div class="field-stack">
      <Alert id="batch-alert" ref={recordRef} title="Heads up" icon="i">
        Static callouts are not announced.
      </Alert>
      <Alert id="batch-alert-danger" tone="danger" live title="Payment failed">
        Update your card.
      </Alert>
      <Alert id="batch-alert-success" tone="success" live>
        Saved.
      </Alert>
    </div>
  ),
  avatar: () => (
    <div>
      <Avatar
        id="batch-avatar"
        ref={recordRef}
        name="Amina Saleh"
        src="/assets/brand/benos-mark-navy.png"
      />
      <Avatar
        id="batch-avatar-broken"
        name="Daniel Haddad"
        src="/missing-avatar.png"
      />
      <Avatar id="batch-avatar-fallback" name="مريم خوري" />
      <Avatar id="batch-avatar-decorative" name="Omar Nasser" decorative />
    </div>
  ),
  breadcrumb: () => (
    <div>
      <Breadcrumb
        id="batch-breadcrumb"
        ref={recordRef}
        items={[
          { label: 'Home', href: '#home' },
          { label: 'Projects', href: '#projects' },
          { label: 'Settings', href: '#settings' },
        ]}
      />
      <button id="batch-after" tabIndex={0}>
        After breadcrumb
      </button>
    </div>
  ),
  skeleton: () => (
    <div
      id="batch-skeleton-region"
      aria-busy="true"
      aria-label="Loading profile"
      role="group"
    >
      <Skeleton id="batch-skeleton" ref={recordRef} width="12rem" />
      <Skeleton shape="circle" />
      <Skeleton shape="rect" height="4rem" />
    </div>
  ),
  progress: () => (
    <div class="field-stack">
      <Progress
        id="batch-progress"
        ref={recordRef}
        label="Uploading"
        value={progressValue()}
        showValue
      />
      <Progress
        id="batch-progress-steps"
        label="Steps"
        value={3}
        max={5}
        valueText="3 of 5 steps"
      />
      <Progress id="batch-progress-clamped" label="Clamped" value={180} />
      <Progress id="batch-progress-indeterminate" label="Preparing" />
    </div>
  ),
  spinner: () => (
    <div>
      <Spinner id="batch-spinner" ref={recordRef} />
      <Spinner id="batch-spinner-labelled" label="Saving draft" size="lg" />
      <button id="batch-spinner-button" tabIndex={0}>
        <Spinner id="batch-spinner-hidden" label={null} size="sm" /> Saving
      </button>
    </div>
  ),
  kbd: () => (
    <p>
      Press <KbdGroup id="batch-kbd-group" keys={['Ctrl', 'Shift', 'P']} /> or{' '}
      <Kbd id="batch-kbd" ref={recordRef}>
        /
      </Kbd>
      .
    </p>
  ),
  'aspect-ratio': () => (
    <div style={{ 'inline-size': '320px' }}>
      <AspectRatio id="batch-aspect" ref={recordRef} ratio={16 / 9}>
        <img src="/assets/brand/benos-mark-navy.png" alt="Benos mark" />
      </AspectRatio>
      <AspectRatio id="batch-aspect-square" ratio={1} />
    </div>
  ),
}

window.__benosBatchFive = {
  render(name, theme, direction) {
    dispose?.()
    refsCalled = 0
    lastRef = undefined
    progressValue.set(40)
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.dir = direction
    const Fixture = fixtures[name]
    dispose = render(() => <Fixture />, host)
  },
  setProgress(value) {
    progressValue.set(value)
  },
  refId: () => lastRef?.id,
  refCount: () => refsCalled,
}

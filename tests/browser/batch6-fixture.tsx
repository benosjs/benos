import { render } from '@benosjs/dom'
import { signal } from '@benosjs/core'
import { AlertDialog } from '../../registry/source/components/alert-dialog.js'
import { Collapsible } from '../../registry/source/components/collapsible.js'
import { ContextMenu } from '../../registry/source/components/context-menu.js'
import { Drawer } from '../../registry/source/components/drawer.js'
import { HoverCard } from '../../registry/source/components/hover-card.js'
import { Sheet } from '../../registry/source/components/sheet.js'
import type { SheetSide } from '../../registry/source/components/sheet.js'
import '../../examples/ui-gallery/src/ui.css'
import type { JSX } from '@benosjs/dom'

export const batchSixNames = [
  'alert-dialog',
  'sheet',
  'drawer',
  'hover-card',
  'context-menu',
  'collapsible',
] as const
type ComponentName = (typeof batchSixNames)[number]

declare global {
  interface Window {
    __benosBatchSix: {
      render: (
        name: ComponentName,
        theme: 'light' | 'dark',
        direction: 'ltr' | 'rtl',
      ) => void
      setSheetSide: (side: SheetSide) => void
      setControlledOpen: (open: boolean) => void
      events: () => string[]
      refId: () => string | undefined
      refCount: () => number
    }
  }
}

const host = document.querySelector<HTMLElement>('#app')
if (!host) throw new Error('Batch 6 fixture host is missing')

let dispose: (() => void) | undefined
let lastRef: Element | undefined
let refsCalled = 0
let events: string[] = []
const sheetSide = signal<SheetSide>('end')
const controlledOpen = signal(false)

function recordRef(element: Element): void {
  refsCalled++
  lastRef = element
}

const fixtures: Record<ComponentName, () => JSX.Element> = {
  'alert-dialog': () => (
    <div>
      <p>Projects you delete cannot be restored.</p>
      <AlertDialog
        id="batch-alert-dialog"
        ref={recordRef}
        trigger="Delete project"
        triggerVariant="danger"
        title="Delete this project?"
        description="This removes the project and its deployments."
        actionLabel="Delete"
        actionVariant="danger"
        onAction={() => events.push('action')}
        onOpenChange={(details) => events.push('open:' + details.open)}
      />
      <button id="batch-after" tabIndex={0}>
        After
      </button>
    </div>
  ),
  sheet: () => (
    <div>
      <Sheet
        id="batch-sheet"
        ref={recordRef}
        side={sheetSide()}
        trigger="Edit profile"
        title="Edit profile"
        description="Change your display name."
      >
        <label for="batch-sheet-name">Name</label>
        <input id="batch-sheet-name" value="Amina" />
      </Sheet>
      <button id="batch-after" tabIndex={0}>
        After
      </button>
    </div>
  ),
  drawer: () => (
    <div>
      <Drawer
        id="batch-drawer"
        ref={recordRef}
        trigger="Share"
        title="Share this page"
        description="Send a link to your team."
      >
        {Array.from({ length: 30 }, (_, index) => (
          <p>Paragraph {index + 1} of the drawer body.</p>
        ))}
      </Drawer>
      <button id="batch-after" tabIndex={0}>
        After
      </button>
    </div>
  ),
  'hover-card': () => (
    <div>
      <p>
        Written by{' '}
        <HoverCard
          id="batch-hover-card"
          ref={recordRef}
          href="#amina"
          trigger="Amina Saleh"
          onOpenChange={(details) => events.push('open:' + details.open)}
        >
          <p id="batch-hover-card-body">Design systems lead. Joined in 2021.</p>
        </HoverCard>{' '}
        on the design blog.
      </p>
      <button id="batch-after" tabIndex={0}>
        After
      </button>
      <p id="batch-far" style={{ 'margin-block-start': '12rem' }}>
        Far away text.
      </p>
    </div>
  ),
  'context-menu': () => (
    <div>
      <ContextMenu
        id="batch-context-menu"
        ref={recordRef}
        label="Report file"
        items={[
          { value: 'open', label: 'Open' },
          { value: 'rename', label: 'Rename' },
          { value: 'share', label: 'Share' },
          { value: 'delete', label: 'Delete', disabled: true },
        ]}
        onSelect={(details) => events.push('select:' + details.value)}
      >
        Right-click here
      </ContextMenu>
      <button id="batch-after" tabIndex={0}>
        After
      </button>
    </div>
  ),
  collapsible: () => (
    <div class="field-stack">
      <Collapsible
        id="batch-collapsible"
        ref={recordRef}
        trigger="Advanced settings"
      >
        <p>These options are rarely needed.</p>
      </Collapsible>
      <Collapsible
        id="batch-collapsible-controlled"
        trigger="Controlled section"
        open={controlledOpen()}
        onOpenChange={(details) => {
          events.push('open:' + details.open)
          controlledOpen.set(details.open)
        }}
      >
        <p>Controlled content.</p>
      </Collapsible>
      <Collapsible
        id="batch-collapsible-open"
        trigger="Open by default"
        defaultOpen
      >
        <p>Visible from the start.</p>
      </Collapsible>
      <Collapsible
        id="batch-collapsible-disabled"
        trigger="Disabled section"
        disabled
      >
        <p>Never shown.</p>
      </Collapsible>
    </div>
  ),
}

window.__benosBatchSix = {
  render(name, theme, direction) {
    dispose?.()
    refsCalled = 0
    lastRef = undefined
    events = []
    sheetSide.set('end')
    controlledOpen.set(false)
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.dir = direction
    const Fixture = fixtures[name]
    dispose = render(() => <Fixture />, host)
  },
  setSheetSide(side) {
    sheetSide.set(side)
  },
  setControlledOpen(open) {
    controlledOpen.set(open)
  },
  events: () => [...events],
  refId: () => lastRef?.id,
  refCount: () => refsCalled,
}

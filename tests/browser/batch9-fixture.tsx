import { render } from '@benosjs/dom'
import { signal } from '@benosjs/core'
import { Carousel } from '../../registry/source/components/carousel.js'
import { Chart } from '../../registry/source/components/chart.js'
import { Item, ItemGroup } from '../../registry/source/components/item.js'
import { Menubar } from '../../registry/source/components/menubar.js'
import { NavigationMenu } from '../../registry/source/components/navigation-menu.js'
import { Resizable } from '../../registry/source/components/resizable.js'
import { Sidebar } from '../../registry/source/components/sidebar.js'
import {
  Heading,
  Prose,
  Text,
} from '../../registry/source/components/typography.js'
import '../../examples/ui-gallery/src/ui.css'
import type { JSX } from '@benosjs/dom'

export const batchNineNames = [
  'sidebar',
  'resizable',
  'carousel',
  'menubar',
  'navigation-menu',
  'chart',
  'item',
  'typography',
] as const
type ComponentName = (typeof batchNineNames)[number]

declare global {
  interface Window {
    __benosBatchNine: {
      render: (
        name: ComponentName,
        theme: 'light' | 'dark',
        direction: 'ltr' | 'rtl',
      ) => void
      setShowTable: (show: boolean) => void
      events: () => string[]
      refId: () => string | undefined
      refCount: () => number
    }
  }
}

const host = document.querySelector<HTMLElement>('#app')
if (!host) throw new Error('Batch 9 fixture host is missing')

let dispose: (() => void) | undefined
let lastRef: Element | undefined
let refsCalled = 0
let events: string[] = []
const showTable = signal(false)

function recordRef(element: Element): void {
  refsCalled++
  lastRef = element
}

const log = (entry: string) => {
  events.push(entry)
}

const sales = [
  { month: 'Jan', revenue: 40, costs: 25 },
  { month: 'Feb', revenue: 55, costs: 30 },
  { month: 'Mar', revenue: 48, costs: 35 },
  { month: 'Apr', revenue: 70, costs: 32 },
]

const fixtures: Record<ComponentName, () => JSX.Element> = {
  sidebar: () => (
    <div class="catalog9-shell" id="batch-shell">
      <Sidebar
        id="batch-sidebar"
        ref={recordRef}
        label="Workspace"
        header="Benos"
        onCollapsedChange={(collapsed) => log('collapsed:' + collapsed)}
        groups={[
          {
            label: 'Overview',
            items: [
              {
                label: 'Dashboard',
                href: '#dashboard',
                icon: 'D',
                current: true,
              },
              { label: 'Inbox', href: '#inbox', icon: 'I', badge: '4' },
              { label: 'New report', onSelect: () => log('select:report') },
            ],
          },
          {
            label: 'Settings',
            collapsible: true,
            items: [
              { label: 'Profile', href: '#profile' },
              { label: 'Billing', href: '#billing' },
            ],
          },
        ]}
      />
      <div class="catalog9-shell__main" id="batch-main">
        <button id="batch-after" type="button" tabIndex={0}>
          After sidebar
        </button>
      </div>
    </div>
  ),
  resizable: () => (
    <div class="field-stack">
      <Resizable
        id="batch-resizable"
        ref={recordRef}
        style={{ 'inline-size': '600px', 'block-size': '160px' }}
        onLayout={(sizes) => log('layout:' + sizes.join(','))}
        panels={[
          {
            id: 'batch-panel-files',
            label: 'Files',
            defaultSize: 30,
            minSize: 10,
            content: 'A',
          },
          {
            label: 'Editor',
            defaultSize: 50,
            minSize: 20,
            maxSize: 70,
            content: 'B',
          },
          { label: 'Preview', defaultSize: 20, minSize: 10, content: 'C' },
        ]}
      />
      <Resizable
        id="batch-resizable-vertical"
        direction="vertical"
        style={{ 'inline-size': '300px', 'block-size': '300px' }}
        panels={[
          { label: 'Top', defaultSize: 50, content: 'Top' },
          { label: 'Bottom', defaultSize: 50, content: 'Bottom' },
        ]}
      />
    </div>
  ),
  carousel: () => (
    <div style={{ 'inline-size': '360px' }}>
      <Carousel
        id="batch-carousel"
        ref={recordRef}
        label="Featured"
        onIndexChange={(index) => log('index:' + index)}
        slides={[1, 2, 3].map((n) => ({
          content: (
            <div class="catalog9-slide">
              <button type="button" tabIndex={0} id={'batch-slide-button-' + n}>
                Slide action {n}
              </button>
            </div>
          ),
        }))}
      />
    </div>
  ),
  menubar: () => (
    <div>
      <button id="batch-before" type="button" tabIndex={0}>
        Before
      </button>
      <Menubar
        id="batch-menubar"
        ref={recordRef}
        label="Editor"
        onSelect={(menu, value) => log('select:' + menu + ':' + value)}
        menus={[
          {
            value: 'file',
            label: 'File',
            items: [
              { value: 'new', label: 'New file', shortcut: 'Ctrl+N' },
              { value: 'open', label: 'Open', shortcut: 'Ctrl+O' },
              { value: 'print', label: 'Print', disabled: true },
              { value: 'save', label: 'Save', shortcut: 'Ctrl+S' },
            ],
          },
          {
            value: 'edit',
            label: 'Edit',
            items: [
              { value: 'undo', label: 'Undo' },
              { value: 'redo', label: 'Redo' },
            ],
          },
          { label: 'View', items: [{ value: 'zoom', label: 'Zoom in' }] },
        ]}
      />
      <button id="batch-after" type="button" tabIndex={0}>
        After
      </button>
      <div style={{ 'block-size': '200px' }} />
    </div>
  ),
  'navigation-menu': () => (
    <div>
      <NavigationMenu
        id="batch-navigation"
        ref={recordRef}
        label="Site"
        items={[
          {
            label: 'Products',
            links: [
              {
                label: 'Analytics',
                href: '#analytics',
                description: 'Charts and reports',
              },
              { label: 'Automation', href: '#automation', current: true },
            ],
          },
          {
            label: 'Resources',
            links: [
              { label: 'Guides', href: '#guides', description: 'Step by step' },
            ],
          },
          { label: 'Pricing', href: '#pricing' },
        ]}
      />
      <button id="batch-after" type="button" tabIndex={0}>
        After
      </button>
      <div style={{ 'block-size': '220px' }} />
    </div>
  ),
  chart: () => (
    <div class="field-stack" style={{ 'inline-size': '480px' }}>
      <Chart
        id="batch-chart"
        ref={recordRef}
        title="Revenue and costs"
        data={sales}
        x="month"
        xLabel="Month"
        series={[
          { key: 'revenue', label: 'Revenue' },
          { key: 'costs', label: 'Costs' },
        ]}
        showTable={showTable()}
      />
      <Chart
        id="batch-chart-line"
        type="line"
        title="Revenue trend"
        description="Revenue grew from 40 in January to 70 in April."
        data={sales}
        x="month"
        series={[{ key: 'revenue', label: 'Revenue' }]}
      />
      <Chart
        id="batch-chart-area"
        type="area"
        title="Costs"
        data={sales}
        x="month"
        mirror={false}
        series={[{ key: 'costs', label: 'Costs' }]}
      />
    </div>
  ),
  item: () => (
    <ItemGroup id="batch-item-group" separated>
      <Item
        id="batch-item"
        ref={recordRef}
        variant="outline"
        media={<span aria-hidden="true">✉</span>}
        title="Email alerts"
        description="Daily digest"
        href="#alerts"
        actions={
          <button type="button" tabIndex={0} id="batch-item-action">
            Mute
          </button>
        }
      />
      <Item
        id="batch-item-muted"
        variant="muted"
        size="sm"
        title="Integrations"
      />
    </ItemGroup>
  ),
  typography: () => (
    <Prose id="batch-prose" ref={recordRef}>
      <Heading level={1}>Release notes</Heading>
      <p class="benos-prose__lead">A faster router.</p>
      <Heading level={2} size="sm" id="batch-heading-small">
        Changes
      </Heading>
      <p>
        Run <code>pnpm build</code> then press <kbd>Ctrl</kbd>.
      </p>
      <blockquote>Small runtime.</blockquote>
      <ul>
        <li>One</li>
      </ul>
      <table>
        <thead>
          <tr>
            <th scope="col">Name</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Router</td>
          </tr>
        </tbody>
      </table>
      <hr />
      <Text variant="muted" id="batch-text-muted">
        Updated today
      </Text>
      <Text variant="small" inline id="batch-text-inline">
        v1.0
      </Text>
    </Prose>
  ),
}

window.__benosBatchNine = {
  render(name, theme, direction) {
    dispose?.()
    refsCalled = 0
    lastRef = undefined
    events = []
    showTable.set(false)
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.dir = direction
    const Fixture = fixtures[name]
    dispose = render(() => <Fixture />, host)
  },
  setShowTable(show) {
    showTable.set(show)
  },
  events: () => [...events],
  refId: () => lastRef?.id,
  refCount: () => refsCalled,
}

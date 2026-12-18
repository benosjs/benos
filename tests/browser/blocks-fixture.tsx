import { render } from '@benosjs/dom'
import { AuthBlock } from '../../registry/source/components/auth-block.js'
import { CheckoutBlock } from '../../registry/source/components/checkout-block.js'
import { DashboardBlock } from '../../registry/source/components/dashboard-block.js'
import { DataTableBlock } from '../../registry/source/components/data-table-block.js'
import { MarketingBlock } from '../../registry/source/components/marketing-block.js'
import { SettingsBlock } from '../../registry/source/components/settings-block.js'
import '../../examples/ui-gallery/src/ui.css'
import '../../examples/ui-gallery/src/catalog/blocks.css'
import type { JSX } from '@benosjs/dom'

export const blockNames = [
  'auth',
  'dashboard',
  'settings',
  'data-table',
  'marketing',
  'checkout',
] as const
type BlockName = (typeof blockNames)[number]

declare global {
  interface Window {
    __benosBlocks: {
      render: (
        name: BlockName,
        theme: 'light' | 'dark',
        direction: 'ltr' | 'rtl',
      ) => void
      events: () => string[]
      refId: () => string | undefined
      refCount: () => number
      /** Makes the next submit callbacks reject with this value. */
      rejectWith: (value: unknown) => void
    }
  }
}

const host = document.querySelector<HTMLElement>('#app')
if (!host) throw new Error('Blocks fixture host is missing')

let dispose: (() => void) | undefined
let lastRef: Element | undefined
let refsCalled = 0
let events: string[] = []
let rejection: unknown

function recordRef(element: Element): void {
  refsCalled++
  lastRef = element
}

const log = (entry: string) => {
  events.push(entry)
}
const settle = () =>
  rejection === undefined ? Promise.resolve() : Promise.reject(rejection)

const people = [
  { id: 'p1', name: 'Ada Lovelace', role: 'Engineer', projects: 7 },
  { id: 'p2', name: 'Grace Hopper', role: 'Admiral', projects: 12 },
  { id: 'p3', name: 'Alan Turing', role: 'Researcher', projects: 3 },
  { id: 'p4', name: 'Katherine Johnson', role: 'Mathematician', projects: 9 },
  { id: 'p5', name: 'Linus Torvalds', role: 'Engineer', projects: 15 },
  { id: 'p6', name: 'Margaret Hamilton', role: 'Engineer', projects: 11 },
  { id: 'p7', name: 'Edsger Dijkstra', role: 'Researcher', projects: 5 },
]

const visits = [
  { month: 'Jan', visits: 120, signups: 32 },
  { month: 'Feb', visits: 180, signups: 41 },
  { month: 'Mar', visits: 150, signups: 38 },
]

function fixtures(dir: 'ltr' | 'rtl'): Record<BlockName, () => JSX.Element> {
  return {
    auth: () => (
      <AuthBlock
        id="block-auth"
        ref={recordRef}
        dir={dir}
        forgotPasswordHref="#forgot"
        onModeChange={(mode) => log('mode:' + mode)}
        onSubmit={(submission) => {
          log('submit:' + submission.mode + ':' + submission.values.email)
          return settle()
        }}
      />
    ),
    dashboard: () => (
      <DashboardBlock
        id="block-dashboard"
        ref={recordRef}
        dir={dir}
        title="Overview"
        description="This month at a glance."
        brand="Benos"
        user={{ name: 'Ada Lovelace', detail: 'Admin' }}
        onNavigate={(item) => log('navigate:' + item.href)}
        nav={[
          {
            label: 'Workspace',
            items: [
              { label: 'Overview', href: '/overview', current: true },
              { label: 'Reports', href: '/reports', badge: '3' },
            ],
          },
        ]}
        stats={[
          {
            label: 'Visitors',
            value: '4,210',
            change: '+12%',
            changeLabel: 'up 12% from last month',
            trend: 'up',
          },
          { label: 'Signups', value: '312', change: '-3%', trend: 'down' },
        ]}
        chart={{
          title: 'Visits by month',
          data: visits,
          series: [
            { key: 'visits', label: 'Visits' },
            { key: 'signups', label: 'Signups' },
          ],
          x: 'month',
          xLabel: 'Month',
        }}
        activity={[
          {
            id: 'a1',
            name: 'Grace Hopper',
            action: 'Published a report',
            time: '2 hours ago',
            status: 'Done',
            tone: 'success',
          },
          {
            id: 'a2',
            name: 'Alan Turing',
            action: 'Requested access',
            time: 'Yesterday',
            status: 'Pending',
            tone: 'warning',
          },
        ]}
      />
    ),
    settings: () => (
      <SettingsBlock
        id="block-settings"
        ref={recordRef}
        dir={dir}
        profile={{ name: 'Ada', email: 'ada@example.com', bio: '' }}
        onTabChange={(tab) => log('tab:' + tab)}
        onSaveProfile={(values) => {
          log('profile:' + values.name)
          return settle()
        }}
        onSaveNotifications={(values) => {
          log(
            'notifications:' +
              (Object.keys(values) as (keyof typeof values)[])
                .filter((key) => values[key])
                .join(','),
          )
          return settle()
        }}
        onDeleteAccount={() => log('delete')}
      />
    ),
    'data-table': () => (
      <DataTableBlock
        id="block-table"
        ref={recordRef}
        dir={dir}
        caption="Team members"
        rows={people}
        rowKey={(row) => row.id}
        rowLabel={(row) => row.name}
        pageSize={3}
        onSelectionChange={(keys) => log('selection:' + keys.join(','))}
        onSortChange={(sort) =>
          log('sort:' + (sort ? sort.key + ':' + sort.direction : 'none'))
        }
        columns={[
          { key: 'name', label: 'Name', value: (row) => row.name },
          { key: 'role', label: 'Role', value: (row) => row.role },
          {
            key: 'projects',
            label: 'Projects',
            value: (row) => row.projects,
            type: 'number',
          },
        ]}
      />
    ),
    marketing: () => (
      <MarketingBlock
        id="block-marketing"
        ref={recordRef}
        dir={dir}
        hero={{
          eyebrow: 'New',
          title: 'Ship interfaces you own',
          lead: 'Copy the source, keep control.',
          primary: { label: 'Get started', href: '#start' },
          secondary: { label: 'Read the docs', href: '#docs' },
        }}
        features={[
          {
            title: 'Signals',
            description: 'Fine-grained updates.',
            icon: '⚡',
          },
          { title: 'Accessible', description: 'Keyboard and screen readers.' },
        ]}
        plans={[
          {
            name: 'Hobby',
            price: '$0',
            period: 'per month',
            description: 'For side projects.',
            features: ['One project'],
            cta: { label: 'Start free', href: '#hobby' },
          },
          {
            name: 'Team',
            price: '$24',
            period: 'per month',
            description: 'For growing teams.',
            features: ['Unlimited projects', 'Priority support'],
            cta: { label: 'Choose Team' },
            highlighted: true,
            badge: 'Most popular',
          },
        ]}
        onChoosePlan={(plan) => log('plan:' + plan.name)}
        faq={[
          { question: 'Is it free?', answer: 'The Hobby plan is.' },
          { question: 'Can I cancel?', answer: 'At any time.' },
        ]}
        footer={{
          brand: 'Benos',
          links: [
            { label: 'Privacy', href: '#privacy' },
            { label: 'Terms', href: '#terms' },
          ],
          note: 'Example company.',
        }}
      />
    ),
    checkout: () => (
      <CheckoutBlock
        id="block-checkout"
        ref={recordRef}
        dir={dir}
        locale="en-US"
        shippingCost={5}
        taxRate={0.1}
        items={[
          {
            id: 'i1',
            name: 'Notebook',
            detail: 'A5, dotted',
            quantity: 2,
            price: 12.5,
          },
          { id: 'i2', name: 'Pen', quantity: 1, price: 4 },
        ]}
        onSubmit={(order) => {
          log('checkout:' + order.total.toFixed(2) + ':' + order.values.country)
          return settle()
        }}
      />
    ),
  }
}

window.__benosBlocks = {
  render(name, theme, direction) {
    dispose?.()
    refsCalled = 0
    lastRef = undefined
    events = []
    rejection = undefined
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.dir = direction
    const Fixture = fixtures(direction)[name]
    dispose = render(() => <Fixture />, host)
  },
  events: () => [...events],
  refId: () => lastRef?.id,
  refCount: () => refsCalled,
  rejectWith(value) {
    rejection = value
  },
}

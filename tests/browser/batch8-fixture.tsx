import { render } from '@benosjs/dom'
import { signal } from '@benosjs/core'
import { Calendar } from '../../registry/source/components/calendar.js'
import {
  Command,
  CommandDialog,
} from '../../registry/source/components/command.js'
import type { CommandGroup } from '../../registry/source/components/command.js'
import { DatePicker } from '../../registry/source/components/date-picker.js'
import { Empty } from '../../registry/source/components/empty.js'
import { Pagination } from '../../registry/source/components/pagination.js'
import { ScrollArea } from '../../registry/source/components/scroll-area.js'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '../../registry/source/components/table.js'
import '../../examples/ui-gallery/src/ui.css'
import '../../registry/source/css/table.css'
import '../../registry/source/css/pagination.css'
import '../../registry/source/css/scroll-area.css'
import '../../registry/source/css/empty.css'
import '../../registry/source/css/calendar.css'
import '../../registry/source/css/date-picker.css'
import '../../registry/source/css/command.css'
import type { JSX } from '@benosjs/dom'

export const batchEightNames = [
  'table',
  'pagination',
  'scroll-area',
  'empty',
  'calendar',
  'calendar-dst',
  'date-picker',
  'command',
] as const
type ComponentName = (typeof batchEightNames)[number]

declare global {
  interface Window {
    __benosBatchEight: {
      render: (
        name: ComponentName,
        theme: 'light' | 'dark',
        direction: 'ltr' | 'rtl',
      ) => void
      refId: () => string | undefined
      refCount: () => number
      events: () => string[]
    }
  }
}

const host = document.querySelector<HTMLElement>('#app')
if (!host) throw new Error('Batch 8 fixture host is missing')

let dispose: (() => void) | undefined
let lastRef: Element | undefined
let refsCalled = 0
let events: string[] = []
const page = signal(5)
const linkPage = signal(1)

function recordRef(element: Element): void {
  refsCalled++
  lastRef = element
}

const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`

const rows = [
  { id: 'INV-001', customer: 'Amina Saleh', status: 'Paid', amount: '250.00' },
  {
    id: 'INV-002',
    customer: 'Daniel Haddad',
    status: 'Pending',
    amount: '1,150.00',
  },
  { id: 'INV-003', customer: 'مريم خوري', status: 'Unpaid', amount: '35.50' },
]

const commandGroups: CommandGroup[] = [
  {
    heading: 'Suggestions',
    items: [
      { value: 'calendar', label: 'Calendar', keywords: ['date', 'schedule'] },
      { value: 'calculator', label: 'Calculator', disabled: true },
      { value: 'emoji', label: 'Search emoji' },
    ],
  },
  {
    heading: 'Settings',
    items: [
      { value: 'profile', label: 'Profile', shortcut: '⌘P' },
      { value: 'billing', label: 'Billing', shortcut: '⌘B' },
      { value: 'settings', label: 'Settings', shortcut: '⌘S' },
    ],
  },
  {
    heading: 'Files',
    items: Array.from({ length: 16 }, (_, index) => ({
      value: 'file-' + (index + 1),
      label: 'Report ' + (index + 1) + '.pdf',
    })),
  },
]

const fixtures: Record<ComponentName, () => JSX.Element> = {
  table: () => (
    <div class="field-stack">
      <div style={{ 'inline-size': '260px' }}>
        <Table id="batch-table" ref={recordRef}>
          <TableCaption>Invoices</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Status</TableHead>
              <TableHead numeric>Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow selected={index === 1} id={'batch-row-' + index}>
                <TableCell>{row.id}</TableCell>
                <TableCell>{row.customer}</TableCell>
                <TableCell>{row.status}</TableCell>
                <TableCell numeric>{row.amount}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={3}>Total</TableCell>
              <TableCell numeric id="batch-total">
                1,435.50
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
      <div style={{ 'inline-size': '600px' }}>
        <Table id="batch-table-fit" striped>
          <TableCaption side="bottom">Team</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead numeric>Age</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Omar</TableCell>
              <TableCell numeric>31</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </div>
  ),
  pagination: () => (
    <div class="field-stack">
      <Pagination
        id="batch-pagination"
        ref={recordRef}
        page={page()}
        pageCount={10}
        onPageChange={(next) => {
          events.push('page:' + next)
          page.set(next)
        }}
      />
      <Pagination
        id="batch-pagination-links"
        label="Results pages"
        page={linkPage()}
        pageCount={3}
        href={(number) => '#results-' + number}
        onPageChange={(next) => linkPage.set(next)}
      />
    </div>
  ),
  'scroll-area': () => (
    <div class="field-stack">
      <ScrollArea
        id="batch-scroll"
        ref={recordRef}
        label="Release notes"
        maxHeight={120}
      >
        {Array.from({ length: 30 }, (_, index) => (
          <p>Release note line {index + 1}</p>
        ))}
      </ScrollArea>
      <ScrollArea
        id="batch-scroll-x"
        label="Wide timeline"
        orientation="horizontal"
        maxWidth="200px"
      >
        <p style={{ 'inline-size': '900px', margin: '0' }}>
          A long horizontal timeline that is wider than its container.
        </p>
      </ScrollArea>
    </div>
  ),
  empty: () => (
    <Empty
      id="batch-empty"
      ref={recordRef}
      icon="⌕"
      headingLevel={2}
      title="No results"
      description="Try a different search term."
      actions={
        <button type="button" tabIndex={0}>
          Clear search
        </button>
      }
    />
  ),
  calendar: () => (
    <div class="field-stack">
      <Calendar
        id="batch-calendar"
        ref={recordRef}
        locale="en-US"
        weekStartsOn={0}
        today={new Date(2026, 2, 12)}
        defaultValue={new Date(2026, 2, 18)}
        isDateDisabled={(date) => date.getDate() === 20}
        onValueChange={(date) => events.push('calendar:' + iso(date))}
        onMonthChange={(month) => events.push('month:' + iso(month))}
      />
      <Calendar
        id="batch-calendar-bounded"
        locale="en-US"
        weekStartsOn={1}
        today={new Date(2026, 2, 12)}
        defaultMonth={new Date(2026, 2, 1)}
        min={new Date(2026, 2, 5)}
        max={new Date(2026, 2, 25)}
        headingLevel={3}
      />
    </div>
  ),
  'calendar-dst': () => (
    <div class="field-stack">
      <Calendar
        id="batch-calendar-sep"
        ref={recordRef}
        locale="en-US"
        weekStartsOn={0}
        today={new Date(2026, 8, 1)}
        defaultMonth={new Date(2026, 8, 1)}
      />
      <Calendar
        id="batch-calendar-nov"
        locale="en-US"
        weekStartsOn={0}
        today={new Date(2026, 10, 1)}
        defaultMonth={new Date(2026, 10, 1)}
        headingLevel={3}
      />
    </div>
  ),
  'date-picker': () => (
    <form
      id="batch-form"
      class="field-stack"
      onSubmit={(event) => event.preventDefault()}
    >
      <DatePicker
        id="batch-date-picker"
        ref={recordRef}
        label="Due date"
        name="due"
        locale="en-US"
        weekStartsOn={0}
        today={new Date(2026, 2, 12)}
        onValueChange={(date) => events.push('picked:' + iso(date))}
      />
      <button id="batch-after" type="button" tabIndex={0}>
        After
      </button>
    </form>
  ),
  command: () => (
    <div class="field-stack">
      <Command
        id="batch-command"
        ref={recordRef}
        label="Commands"
        groups={commandGroups}
        onSelect={(item) => events.push('command:' + item.value)}
      />
      <CommandDialog
        id="batch-command-dialog"
        label="Palette commands"
        title="Command palette"
        trigger="Open palette"
        shortcut
        groups={commandGroups}
        onSelect={(item) => events.push('dialog:' + item.value)}
      />
    </div>
  ),
}

window.__benosBatchEight = {
  render(name, theme, direction) {
    dispose?.()
    refsCalled = 0
    lastRef = undefined
    events = []
    page.set(5)
    linkPage.set(1)
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.dir = direction
    const Fixture = fixtures[name]
    dispose = render(() => <Fixture />, host)
  },
  refId: () => lastRef?.id,
  refCount: () => refsCalled,
  events: () => [...events],
}

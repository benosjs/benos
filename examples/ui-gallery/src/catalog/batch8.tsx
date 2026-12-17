import { signal } from '@benosjs/core'
import type { JSX } from '@benosjs/dom'
import { Calendar } from '../../../../registry/source/components/calendar.js'
import {
  Command,
  CommandDialog,
} from '../../../../registry/source/components/command.js'
import type { CommandGroup } from '../../../../registry/source/components/command.js'
import { DatePicker } from '../../../../registry/source/components/date-picker.js'
import { Empty } from '../../../../registry/source/components/empty.js'
import { Pagination } from '../../../../registry/source/components/pagination.js'
import { ScrollArea } from '../../../../registry/source/components/scroll-area.js'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../../registry/source/components/table.js'
import { CatalogSection, Demo } from './shared.js'
import type { ThemeMode } from './shared.js'

const invoices = [
  {
    id: 'INV-001',
    status: 'Paid',
    statusAr: 'مدفوعة',
    method: 'Card',
    methodAr: 'بطاقة',
    amount: 250,
  },
  {
    id: 'INV-002',
    status: 'Pending',
    statusAr: 'معلقة',
    method: 'Transfer',
    methodAr: 'تحويل',
    amount: 150,
  },
  {
    id: 'INV-003',
    status: 'Unpaid',
    statusAr: 'غير مدفوعة',
    method: 'Card',
    methodAr: 'بطاقة',
    amount: 350,
  },
]

function commandGroups(rtl: boolean): CommandGroup[] {
  return [
    {
      heading: rtl ? 'اقتراحات' : 'Suggestions',
      items: [
        {
          value: 'calendar',
          label: rtl ? 'التقويم' : 'Calendar',
          keywords: ['date'],
        },
        {
          value: 'search',
          label: rtl ? 'بحث' : 'Search emoji',
          keywords: ['emoji'],
        },
        {
          value: 'calculator',
          label: rtl ? 'الآلة الحاسبة' : 'Calculator',
          disabled: true,
        },
      ],
    },
    {
      heading: rtl ? 'الإعدادات' : 'Settings',
      items: [
        {
          value: 'profile',
          label: rtl ? 'الملف الشخصي' : 'Profile',
          shortcut: '⌘P',
        },
        {
          value: 'billing',
          label: rtl ? 'الفوترة' : 'Billing',
          shortcut: '⌘B',
        },
        {
          value: 'settings',
          label: rtl ? 'الإعدادات' : 'Settings',
          shortcut: '⌘S',
        },
      ],
    },
  ]
}

export function Batch8Samples(props: { mode: ThemeMode }): JSX.Element {
  const rtl = props.mode === 'rtl'
  const page = signal(4)
  const date = signal<Date | null>(null)
  const locale = rtl ? 'ar' : 'en-US'
  return (
    <CatalogSection
      mode={props.mode}
      id="data-navigation"
      title={rtl ? 'البيانات والتنقل' : 'Data and navigation'}
      guides={[
        ['table', 'Table'],
        ['pagination', 'Pagination'],
        ['scroll-area', 'Scroll area'],
        ['empty', 'Empty'],
        ['calendar', 'Calendar'],
        ['date-picker', 'Date picker'],
        ['command', 'Command'],
      ]}
    >
      <Demo title="Table" wide>
        <Table striped>
          <TableCaption>
            {rtl ? 'أحدث الفواتير' : 'Recent invoices'}
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>{rtl ? 'الفاتورة' : 'Invoice'}</TableHead>
              <TableHead>{rtl ? 'الحالة' : 'Status'}</TableHead>
              <TableHead>{rtl ? 'الطريقة' : 'Method'}</TableHead>
              <TableHead numeric>{rtl ? 'المبلغ' : 'Amount'}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.map((invoice, index) => (
              <TableRow selected={index === 1}>
                <TableCell>{invoice.id}</TableCell>
                <TableCell>{rtl ? invoice.statusAr : invoice.status}</TableCell>
                <TableCell>{rtl ? invoice.methodAr : invoice.method}</TableCell>
                <TableCell numeric>${invoice.amount.toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={3}>{rtl ? 'المجموع' : 'Total'}</TableCell>
              <TableCell numeric>$750.00</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </Demo>
      <Demo title="Pagination" wide>
        <Pagination
          page={page()}
          pageCount={10}
          onPageChange={(next) => page.set(next)}
          label={rtl ? 'ترقيم الصفحات' : 'Pagination'}
          previousLabel={rtl ? 'السابق' : 'Previous'}
          nextLabel={rtl ? 'التالي' : 'Next'}
          moreLabel={rtl ? 'صفحات أخرى' : 'More pages'}
          pageLabel={(number) => (rtl ? 'الصفحة ' : 'Page ') + number}
        />
      </Demo>
      <Demo title="Scroll area">
        <ScrollArea
          label={rtl ? 'الوسوم' : 'Tags'}
          maxHeight="12rem"
          class="catalog8-scroll"
        >
          <ul class="catalog8-tags">
            {Array.from({ length: 24 }, (_, index) => (
              <li>{(rtl ? 'وسم ' : 'v1.2.0-beta.') + (index + 1)}</li>
            ))}
          </ul>
        </ScrollArea>
      </Demo>
      <Demo title="Empty">
        <Empty
          icon="⌕"
          headingLevel={4}
          title={rtl ? 'لا توجد مشاريع' : 'No projects yet'}
          description={
            rtl
              ? 'أنشئ مشروعك الأول للبدء.'
              : 'Create your first project to get started.'
          }
          actions={
            <button
              type="button"
              class="benos-button benos-button--primary benos-button--sm"
            >
              {rtl ? 'إنشاء مشروع' : 'Create project'}
            </button>
          }
        />
      </Demo>
      <Demo title="Calendar">
        <Calendar
          id={'calendar-' + props.mode}
          locale={locale}
          headingLevel={4}
          previousLabel={rtl ? 'الشهر السابق' : 'Previous month'}
          nextLabel={rtl ? 'الشهر التالي' : 'Next month'}
          class="catalog8-calendar"
        />
      </Demo>
      <Demo title="Date picker">
        <DatePicker
          id={'date-picker-' + props.mode}
          label={rtl ? 'تاريخ الاستحقاق' : 'Due date'}
          placeholder={rtl ? 'اختر تاريخًا' : 'Pick a date'}
          locale={locale}
          value={date()}
          onValueChange={(next) => date.set(next)}
          name="due"
          previousLabel={rtl ? 'الشهر السابق' : 'Previous month'}
          nextLabel={rtl ? 'الشهر التالي' : 'Next month'}
        />
      </Demo>
      <Demo title="Command" wide>
        <div class="catalog-stack">
          <Command
            id={'command-' + props.mode}
            label={rtl ? 'الأوامر' : 'Commands'}
            placeholder={
              rtl ? 'اكتب أمرًا أو ابحث…' : 'Type a command or search…'
            }
            emptyMessage={rtl ? 'لا توجد نتائج.' : 'No results found.'}
            groups={commandGroups(rtl)}
          />
          <CommandDialog
            id={'command-dialog-' + props.mode}
            label={rtl ? 'الأوامر' : 'Commands'}
            title={rtl ? 'لوحة الأوامر' : 'Command palette'}
            trigger={rtl ? 'افتح لوحة الأوامر' : 'Open command palette'}
            shortcut={props.mode === 'light'}
            groups={commandGroups(rtl)}
          />
        </div>
      </Demo>
    </CatalogSection>
  )
}

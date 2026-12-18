import { signal } from '@benosjs/core'
import type { JSX } from '@benosjs/dom'
import { DataGrid } from '../../../../registry/source/components/data-grid.js'
import type {
  DataGridColumn,
  DataGridRowKey,
  DataGridSort,
} from '../../../../registry/source/components/data-grid.js'
import { CatalogSection, Demo } from './shared.js'
import type { ThemeMode } from './shared.js'
import './data-grid.css'

type Shipment = {
  id: number
  customer: string
  city: string
  items: number
  total: number
}

const customers = ['Amina Saleh', 'Daniel Haddad', 'Lina Aziz', 'Omar Nasser']
const arabicCustomers = ['أمينة صالح', 'دانيال حداد', 'لينا عزيز', 'عمر ناصر']
const cities = ['Beirut', 'Cairo', 'Dubai', 'Amman', 'Tunis']
const arabicCities = ['بيروت', 'القاهرة', 'دبي', 'عمّان', 'تونس']

function shipments(rtl: boolean): Shipment[] {
  const names = rtl ? arabicCustomers : customers
  const places = rtl ? arabicCities : cities
  return Array.from({ length: 10_000 }, (_, index) => ({
    id: 1000 + index,
    customer: names[index % names.length] as string,
    city: places[(index * 7) % places.length] as string,
    items: 1 + ((index * 13) % 9),
    total: ((index * 7919) % 100_000) / 100,
  }))
}

export function DataGridSamples(props: { mode: ThemeMode }): JSX.Element {
  const rtl = props.mode === 'rtl'
  const t = (en: string, ar: string) => (rtl ? ar : en)
  const rows = shipments(rtl)
  const money = new Intl.NumberFormat(rtl ? 'ar' : 'en-US', {
    style: 'currency',
    currency: 'USD',
  })
  const columns: readonly DataGridColumn<Shipment>[] = [
    {
      key: 'id',
      header: t('Order', 'الطلب'),
      value: (row) => row.id,
      numeric: true,
      width: 96,
    },
    {
      key: 'customer',
      header: t('Customer', 'العميل'),
      value: (row) => row.customer,
    },
    { key: 'city', header: t('City', 'المدينة'), value: (row) => row.city },
    {
      key: 'items',
      header: t('Items', 'العناصر'),
      value: (row) => row.items,
      numeric: true,
      width: 88,
    },
    {
      key: 'total',
      header: t('Total', 'المجموع'),
      value: (row) => row.total,
      numeric: true,
      cell: (row) => money.format(row.total),
    },
  ]
  const selected = signal<ReadonlySet<DataGridRowKey>>(new Set())
  const sort = signal<DataGridSort | null>(null)
  return (
    <CatalogSection
      mode={props.mode}
      id="data-grid"
      title={t('Data grid', 'شبكة البيانات')}
      guides={[['data-grid', 'Data grid']]}
    >
      <Demo title={t('10,000 rows', '10٬000 صف')} wide>
        <div class="catalog-data-grid">
          <DataGrid
            label={t('Shipments', 'الشحنات')}
            rows={rows}
            rowKey={(row) => row.id}
            columns={columns}
            height={320}
            selectable
            selected={selected()}
            onSelectionChange={(next) => selected.set(next)}
            sort={sort()}
            onSortChange={(next) => sort.set(next)}
            selectAllLabel={t('Select all rows', 'تحديد كل الصفوف')}
            rowLabel={(row) => t('Select order ', 'تحديد الطلب ') + row.id}
          />
          <p class="catalog-data-grid__status" aria-live="polite">
            {t('Selected: ', 'المحدد: ') + selected().size}
            {sort() ? t(' · sorted by ', ' · مرتب حسب ') + sort()?.key : ''}
          </p>
        </div>
      </Demo>
    </CatalogSection>
  )
}

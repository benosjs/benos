import { expectTypeOf } from 'expect-type'
import type {
  AuthBlockCopy,
  AuthBlockProps,
  AuthMode,
  AuthSubmission,
  SignInValues,
  SignUpValues,
} from '../registry/source/components/auth-block.js'
import type {
  CheckoutBlockProps,
  CheckoutSubmission,
  CheckoutValues,
} from '../registry/source/components/checkout-block.js'
import type {
  DashboardBlockProps,
  DashboardNavItem,
} from '../registry/source/components/dashboard-block.js'
import type {
  DataTableBlockProps,
  DataTableColumn,
  DataTableSort,
} from '../registry/source/components/data-table-block.js'
import type {
  MarketingBlockProps,
  MarketingPlan,
} from '../registry/source/components/marketing-block.js'
import type {
  NotificationSettings,
  ProfileSettings,
  SettingsBlockProps,
  SettingsTab,
} from '../registry/source/components/settings-block.js'

// Auth
expectTypeOf<AuthBlockProps['mode']>().toEqualTypeOf<AuthMode | undefined>()
expectTypeOf<AuthBlockProps['copy']>().toEqualTypeOf<
  Partial<AuthBlockCopy> | undefined
>()
expectTypeOf<AuthBlockProps['forgotPasswordHref']>().toEqualTypeOf<
  string | null | undefined
>()
expectTypeOf<
  Parameters<NonNullable<AuthBlockProps['onSubmit']>>[0]
>().toEqualTypeOf<AuthSubmission>()
expectTypeOf<
  Extract<AuthSubmission, { mode: 'sign-in' }>['values']
>().toEqualTypeOf<SignInValues>()
expectTypeOf<
  Extract<AuthSubmission, { mode: 'sign-up' }>['values']
>().toEqualTypeOf<SignUpValues>()
const auth: AuthBlockProps = { copy: { signInTitle: 'Welcome' } }
void auth
// @ts-expect-error Copy keys are checked.
const wrongCopy: AuthBlockProps = { copy: { heading: 'Welcome' } }
void wrongCopy

// Dashboard
// Chart rows are type aliases: interfaces have no index signature.
type Visit = {
  month: string
  visits: number
}
expectTypeOf<
  Parameters<NonNullable<DashboardBlockProps['onNavigate']>>[0]
>().toEqualTypeOf<DashboardNavItem>()
const dashboard: DashboardBlockProps<Visit> = {
  title: 'Overview',
  nav: [{ items: [{ label: 'Home', href: '/' }] }],
  stats: [{ label: 'Visits', value: '1,200', trend: 'up' }],
  activity: [],
  chart: {
    title: 'Visits',
    data: [{ month: 'Jan', visits: 3 }],
    series: [{ key: 'visits', label: 'Visits' }],
    x: 'month',
  },
}
void dashboard
const wrongSeries: DashboardBlockProps<Visit> = {
  title: 'Overview',
  nav: [],
  stats: [],
  activity: [],
  chart: {
    title: 'Visits',
    data: [],
    // @ts-expect-error Series keys must be keys of the row.
    series: [{ key: 'signups', label: 'Signups' }],
    x: 'month',
  },
}
void wrongSeries
// @ts-expect-error A dashboard needs a title.
const untitled: DashboardBlockProps = { nav: [], stats: [], activity: [] }
void untitled

// Settings
expectTypeOf<SettingsBlockProps['tab']>().toEqualTypeOf<
  SettingsTab | undefined
>()
expectTypeOf<SettingsBlockProps['onSaveProfile']>().toEqualTypeOf<
  ((values: ProfileSettings) => unknown) | undefined
>()
expectTypeOf<SettingsBlockProps['onSaveNotifications']>().toEqualTypeOf<
  ((values: NotificationSettings) => unknown) | undefined
>()
// @ts-expect-error Only the three sections exist.
const wrongTab: SettingsBlockProps = { tab: 'billing' }
void wrongTab

// Data table
interface Person {
  id: string
  name: string
  age: number
}
expectTypeOf<DataTableBlockProps<Person>['columns']>().toEqualTypeOf<
  readonly DataTableColumn<Person>[]
>()
expectTypeOf<DataTableBlockProps<Person>['onSortChange']>().toEqualTypeOf<
  ((sort: DataTableSort | null) => void) | undefined
>()
expectTypeOf<DataTableBlockProps<Person>['onSelectionChange']>().toEqualTypeOf<
  ((keys: string[]) => void) | undefined
>()
const table: DataTableBlockProps<Person> = {
  caption: 'People',
  rows: [],
  rowKey: (row) => row.id,
  rowLabel: (row) => row.name,
  columns: [
    { key: 'name', label: 'Name', value: (row) => row.name },
    { key: 'age', label: 'Age', value: (row) => row.age, type: 'number' },
  ],
}
void table
// @ts-expect-error Rows need a key.
const keyless: DataTableBlockProps<Person> = {
  caption: 'People',
  rows: [],
  rowLabel: (row) => row.name,
  columns: [],
}
void keyless

// Marketing
expectTypeOf<
  Parameters<NonNullable<MarketingBlockProps['onChoosePlan']>>[0]
>().toEqualTypeOf<MarketingPlan>()
// @ts-expect-error The hero is required.
const heroless: MarketingBlockProps = { features: [], plans: [], faq: [] }
void heroless

// Checkout
expectTypeOf<
  Parameters<NonNullable<CheckoutBlockProps['onSubmit']>>[0]
>().toEqualTypeOf<CheckoutSubmission>()
expectTypeOf<CheckoutBlockProps['initialValues']>().toEqualTypeOf<
  Partial<CheckoutValues> | undefined
>()
// @ts-expect-error Items are required.
const empty: CheckoutBlockProps = {}
void empty

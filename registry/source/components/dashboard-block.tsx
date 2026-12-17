import { createUniqueId, signal } from '@benosjs/core'
import { mergeProps, Show, splitProps } from '@benosjs/dom'
import type { Child, JSX } from '@benosjs/dom'
import { Avatar } from './avatar.js'
import { Badge } from './badge.js'
import type { BadgeTone } from './badge.js'
import { Button } from './button.js'
import { Card } from './card.js'
import { Chart } from './chart.js'
import type { ChartRow, ChartSeries, ChartType } from './chart.js'
import { Sidebar } from './sidebar.js'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './table.js'

export interface DashboardNavItem {
  label: string
  href: string
  /** Decorative icon; the sidebar shows the first letter when omitted. */
  icon?: Child
  /** Marks the link with `aria-current="page"`. */
  current?: boolean
  badge?: Child
}

export interface DashboardNavGroup {
  label?: string
  items: readonly DashboardNavItem[]
  collapsible?: boolean
}

export type DashboardTrend = 'up' | 'down' | 'flat'

export interface DashboardStat {
  label: string
  value: string
  /** Short change text such as "+12%". Its meaning is spelled out by `changeLabel`. */
  change?: string
  /** Screen-reader wording for the change, for example "up 12% from last month". */
  changeLabel?: string
  trend?: DashboardTrend
}

export interface DashboardActivity {
  id: string
  name: string
  /** Avatar image; initials are shown without it. */
  avatar?: string
  action: string
  time: string
  status: string
  tone?: BadgeTone
}

export interface DashboardChart<Row extends ChartRow> {
  title: string
  data: readonly Row[]
  series: readonly ChartSeries<Row>[]
  x: Extract<keyof Row, string>
  xLabel?: string
  type?: ChartType
  formatValue?: (value: number) => string
}

export interface DashboardBlockCopy {
  navLabel: string
  sidebarToggle: string
  statsLabel: string
  showTable: string
  activityTitle: string
  person: string
  action: string
  time: string
  status: string
  emptyActivity: string
}

export const dashboardBlockCopy: DashboardBlockCopy = {
  navLabel: 'Main',
  sidebarToggle: 'Sidebar',
  statsLabel: 'Key figures',
  showTable: 'Show data table',
  activityTitle: 'Recent activity',
  person: 'Person',
  action: 'Action',
  time: 'When',
  status: 'Status',
  emptyActivity: 'Nothing has happened yet.',
}

export interface DashboardBlockOwnProps<Row extends ChartRow> {
  id?: string
  class?: string
  /** Page heading. */
  title: string
  description?: string
  /** Sidebar header, such as a product name or logo. */
  brand?: Child
  nav: readonly DashboardNavGroup[]
  /**
   * Called on a plain left click on a navigation link, instead of following
   * it. Use it to navigate with `@benosjs/router` or another router; links
   * still work without it and with modifier keys.
   */
  onNavigate?: (item: DashboardNavItem, event: MouseEvent) => void
  /** Signed-in person shown in the header. */
  user?: { name: string; src?: string; detail?: string }
  /** Extra header content, such as buttons. */
  actions?: Child
  stats: readonly DashboardStat[]
  chart?: DashboardChart<Row>
  activity: readonly DashboardActivity[]
  sidebarCollapsed?: boolean
  defaultSidebarCollapsed?: boolean
  onSidebarCollapsedChange?: (collapsed: boolean) => void
  copy?: Partial<DashboardBlockCopy>
  dir?: 'ltr' | 'rtl'
  ref?: (element: HTMLDivElement) => void
}

export type DashboardBlockProps<Row extends ChartRow = ChartRow> = Omit<
  JSX.IntrinsicElements['div'],
  keyof DashboardBlockOwnProps<Row> | 'children'
> &
  DashboardBlockOwnProps<Row>

const TREND_SYMBOL: Record<DashboardTrend, string> = { up: '▲', down: '▼', flat: '■' }

/**
 * An application shell: a collapsible sidebar, a header, stat cards, a chart
 * whose data table can be shown, and a recent-activity table.
 */
export function DashboardBlock<Row extends ChartRow>(props: DashboardBlockProps<Row>): JSX.Element {
  const merged = mergeProps({ defaultSidebarCollapsed: false }, props)
  const [local, native] = splitProps(merged, [
    'id',
    'class',
    'title',
    'description',
    'brand',
    'nav',
    'onNavigate',
    'user',
    'actions',
    'stats',
    'chart',
    'activity',
    'sidebarCollapsed',
    'defaultSidebarCollapsed',
    'onSidebarCollapsedChange',
    'copy',
    'dir',
    'ref',
  ] as const)
  const id = local.id ?? createUniqueId()
  const text = (key: keyof DashboardBlockCopy): string =>
    local.copy?.[key] ?? dashboardBlockCopy[key]
  const showTable = signal(false)
  const ref = (element: HTMLDivElement) => local.ref?.(element)

  const navigate = (event: MouseEvent) => {
    const handler = local.onNavigate
    if (
      !handler ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return
    const anchor = (event.target as Element | null)?.closest('a[href]')
    if (!anchor) return
    const href = anchor.getAttribute('href')
    const item = local.nav.flatMap((group) => group.items).find((entry) => entry.href === href)
    if (!item) return
    event.preventDefault()
    handler(item, event)
  }

  return (
    <div
      {...native}
      id={id}
      dir={local.dir}
      class={['benos-dashboard-block', local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      <Sidebar
        id={id + '-sidebar'}
        class="benos-dashboard-block__sidebar"
        label={text('navLabel')}
        toggleLabel={text('sidebarToggle')}
        header={local.brand}
        groups={local.nav.map((group) => ({
          ...(group.label === undefined ? {} : { label: group.label }),
          ...(group.collapsible === undefined ? {} : { collapsible: group.collapsible }),
          items: group.items.map((item) => ({ ...item })),
        }))}
        {...(local.sidebarCollapsed === undefined ? {} : { collapsed: local.sidebarCollapsed })}
        defaultCollapsed={local.defaultSidebarCollapsed}
        {...(local.onSidebarCollapsedChange === undefined
          ? {}
          : { onCollapsedChange: local.onSidebarCollapsedChange })}
        onClick={navigate}
      />
      <section class="benos-dashboard-block__main" aria-labelledby={id + '-title'}>
        <header class="benos-dashboard-block__header">
          <div class="benos-dashboard-block__heading">
            <h2 class="benos-dashboard-block__title" id={id + '-title'} dir="auto">
              {local.title}
            </h2>
            <Show when={local.description}>
              {(description) => (
                <p class="benos-dashboard-block__description" dir="auto">
                  {description()}
                </p>
              )}
            </Show>
          </div>
          <div class="benos-dashboard-block__toolbar">
            {local.actions}
            <Show when={local.user}>
              {(user) => (
                <div class="benos-dashboard-block__user">
                  <Avatar
                    name={user().name}
                    {...(user().src === undefined ? {} : { src: user().src })}
                    size="sm"
                    decorative
                  />
                  <span class="benos-dashboard-block__user-text">
                    <span class="benos-dashboard-block__user-name" dir="auto">
                      {user().name}
                    </span>
                    <Show when={user().detail}>
                      {(detail) => (
                        <span class="benos-dashboard-block__user-detail" dir="auto">
                          {detail()}
                        </span>
                      )}
                    </Show>
                  </span>
                </div>
              )}
            </Show>
          </div>
        </header>

        <ul class="benos-dashboard-block__stats" aria-label={text('statsLabel')}>
          {local.stats.map((stat) => (
            <li class="benos-dashboard-block__stat-item">
              <Card class="benos-dashboard-block__stat">
                <p class="benos-dashboard-block__stat-label" dir="auto">
                  {stat.label}
                </p>
                <p class="benos-dashboard-block__stat-value" dir="auto">
                  {stat.value}
                </p>
                {stat.change !== undefined && (
                  <p
                    class={
                      'benos-dashboard-block__stat-change benos-dashboard-block__stat-change--' +
                      (stat.trend ?? 'flat')
                    }
                  >
                    <span aria-hidden="true">{TREND_SYMBOL[stat.trend ?? 'flat']} </span>
                    <span aria-hidden={stat.changeLabel === undefined ? undefined : 'true'}>
                      {stat.change}
                    </span>
                    {stat.changeLabel !== undefined && (
                      <span class="benos-dashboard-block__sr-only">{stat.changeLabel}</span>
                    )}
                  </p>
                )}
              </Card>
            </li>
          ))}
        </ul>

        <Show when={local.chart}>
          {(chart) => (
            <Card class="benos-dashboard-block__panel benos-dashboard-block__chart">
              <Chart
                id={id + '-chart'}
                title={chart().title}
                data={chart().data}
                series={chart().series}
                x={chart().x}
                {...(chart().xLabel === undefined ? {} : { xLabel: chart().xLabel })}
                type={chart().type ?? 'bar'}
                {...(chart().formatValue === undefined ? {} : { formatValue: chart().formatValue })}
                showTable={showTable()}
              />
              <Button
                variant="outline"
                size="sm"
                class="benos-dashboard-block__table-toggle"
                aria-pressed={showTable() ? 'true' : 'false'}
                onClick={() => showTable.set(!showTable())}
              >
                {text('showTable')}
              </Button>
            </Card>
          )}
        </Show>

        <Card class="benos-dashboard-block__panel">
          <Table class="benos-dashboard-block__activity" label={text('activityTitle')}>
            <TableCaption>{text('activityTitle')}</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>{text('person')}</TableHead>
                <TableHead>{text('action')}</TableHead>
                <TableHead>{text('time')}</TableHead>
                <TableHead>{text('status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <Show
                when={local.activity.length > 0}
                fallback={
                  <TableRow>
                    <TableCell colSpan={4} class="benos-dashboard-block__empty">
                      {text('emptyActivity')}
                    </TableCell>
                  </TableRow>
                }
              >
                {local.activity.map((entry) => (
                  <TableRow>
                    <TableCell>
                      <span class="benos-dashboard-block__person">
                        <Avatar
                          name={entry.name}
                          {...(entry.avatar === undefined ? {} : { src: entry.avatar })}
                          size="sm"
                          decorative
                        />
                        <span dir="auto">{entry.name}</span>
                      </span>
                    </TableCell>
                    <TableCell>{entry.action}</TableCell>
                    <TableCell>{entry.time}</TableCell>
                    <TableCell>
                      <Badge tone={entry.tone ?? 'neutral'}>{entry.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </Show>
            </TableBody>
          </Table>
        </Card>
      </section>
    </div>
  )
}

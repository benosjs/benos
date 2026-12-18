# Dashboard block

`DashboardBlock` is an application shell: a collapsible sidebar, a header
with the signed-in person, stat cards, a chart whose data table can be
shown, and a recent-activity table.

```sh
npx benos add dashboard-block
```

**API:** `title` (the page heading) and optional `description`; `brand`
(sidebar header); `nav` — groups of `{ label, href, icon?, current?, badge? }`
links; `onNavigate(item, event)`; `user` (`{ name, src?, detail? }`);
`actions` (header content); `stats` (`{ label, value, change?, changeLabel?,
trend? }`); `chart` (`{ title, data, series, x, xLabel?, type?, formatValue?
}`, passed to `Chart`); `activity` (`{ id, name, avatar?, action, time,
status, tone? }`); `sidebarCollapsed` / `defaultSidebarCollapsed` /
`onSidebarCollapsedChange`; `copy`; `dir`; `id`, `class`, callback `ref` (the
root `div`).

Navigation links are ordinary `href`s and work without JavaScript routing.
With `onNavigate`, a plain left click (no modifier keys) calls it instead of
following the link, so you can navigate with `@benosjs/router`; Ctrl/Cmd-click
still opens a new tab:

```tsx
import { browserHistory, createRouter, route } from '@benosjs/router'
import { DashboardBlock } from '@/components/ui/dashboard-block'

const overviewRoute = route('/')
const reportsRoute = route('/reports')
const router = createRouter({
  history: browserHistory(),
  routes: [
    { ref: overviewRoute, children: [] },
    { ref: reportsRoute, children: [] },
  ],
})
const targets = {
  [router.href({ to: overviewRoute })]: overviewRoute,
  [router.href({ to: reportsRoute })]: reportsRoute,
}

export function Home() {
  return (
    <DashboardBlock
      title="Overview"
      brand="Acme"
      nav={[
        {
          items: [
            {
              label: 'Overview',
              href: router.href({ to: overviewRoute }),
              current: true,
            },
            { label: 'Reports', href: router.href({ to: reportsRoute }) },
          ],
        },
      ]}
      onNavigate={(item) => {
        const to = targets[item.href]
        if (to) void router.navigate({ to })
      }}
      stats={[
        {
          label: 'Visitors',
          value: '4,210',
          change: '+12%',
          changeLabel: 'up 12%',
          trend: 'up',
        },
      ]}
      chart={{
        title: 'Visits by month',
        data: [
          { month: 'Jan', visits: 120 },
          { month: 'Feb', visits: 180 },
        ],
        series: [{ key: 'visits', label: 'Visits' }],
        x: 'month',
      }}
      activity={[
        {
          id: '1',
          name: 'Grace Hopper',
          action: 'Published a report',
          time: '2 hours ago',
          status: 'Done',
          tone: 'success',
        },
      ]}
    />
  )
}
```

**Accessibility:** the sidebar is a `nav` landmark (named by `copy.navLabel`,
default "Main") with `aria-current="page"` on the current link; the header
holds the page's `h2`. Stat cards are a named list; trend arrows are hidden
and `changeLabel` gives the change in words. The chart has a text summary and
an always-present data table; the "Show data table" toggle button
(`aria-pressed`) makes the table visible. The activity table has a caption,
column headers, and a scrollable named region when it overflows. In RTL the
sidebar sits on the right and the chart mirrors. Below 40rem the sidebar
stacks above the content.

Builds on `avatar`, `badge`, `button`, `card`, `chart`, `sidebar` and `table`.

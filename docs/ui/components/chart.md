# Chart

`Chart` draws a bar, line, or area chart as SVG and pairs it with a data table
that holds the exact values.

**API:** `title`, `data` (an array of rows), `x` (the row key used for
categories) and `series` (`{ key, label }`) are required; `x` and each
`key` are checked against the row type. `type` is `bar` (default), `line`, or
`area`. `description` is a visible summary; without it a generated summary is
used and visually hidden. `xLabel` heads the category column (defaults to
`x`). `showTable` (default `false`) shows the data table visibly.
`showLegend` and `showGrid` default to `true`. `mirror` (default `true`)
reverses the x axis and moves the value axis to the right in RTL. `ticks`
(default 5) is the approximate number of value ticks, and `formatValue`
(default `Intl.NumberFormat`) formats ticks and table cells. `width` (default 480) and `height` (default 240) set the viewBox; the chart scales to its
container width. Figure attributes, `class`, `id`, and a callback `ref` are
supported. Series colours come from five tokens that repeat after the fifth
series.

```tsx
import { Chart } from '@/components/ui/chart'

const sales = [
  { month: 'Jan', revenue: 40, costs: 25 },
  { month: 'Feb', revenue: 52, costs: 30 },
  { month: 'Mar', revenue: 61, costs: 33 },
]

export function SalesChart() {
  return (
    <Chart
      title="Revenue and costs"
      data={sales}
      x="month"
      xLabel="Month"
      series={[
        { key: 'revenue', label: 'Revenue' },
        { key: 'costs', label: 'Costs' },
      ]}
    />
  )
}
```

**Accessibility:** the chart is a `figure` whose caption is `title`. The SVG
has `role="img"`, is named by the caption, and is described by the summary
(for example "Bar chart of Revenue, Costs across 3 values of Month. The data
table has the exact values."); write a `description` that states the trend
you want readers to notice. Individual marks are not exposed. The data table
is the accessible fallback: it is always rendered, with the title as its
caption, column headers for the category and each series, and a row header
per category. By default it is visually hidden but still read by screen
readers; set `showTable` to show it to everyone, for example behind a "Show
data" toggle. The legend swatches are hidden from assistive technology, and
colour is never the only cue because the table names every series. In RTL the
x axis reads right to left unless `mirror` is `false`.

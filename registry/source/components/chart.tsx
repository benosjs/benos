import { computed, createUniqueId, effect, onMount, signal } from '@benosjs/core'
import { mergeProps, splitProps } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'

export type ChartType = 'bar' | 'line' | 'area'
export type ChartRow = Readonly<Record<string, string | number>>

export interface ChartSeries<Row extends ChartRow = ChartRow> {
  key: Extract<keyof Row, string>
  label: string
}

export type ChartProps<Row extends ChartRow = ChartRow> = Omit<
  JSX.IntrinsicElements['figure'],
  | 'class'
  | 'ref'
  | 'children'
  | 'title'
  | 'description'
  | 'type'
  | 'data'
  | 'x'
  | 'width'
  | 'height'
> & {
  id?: string
  class?: string
  /** Visible caption; it also names the chart image and the data table. */
  title: string
  /** Summary for assistive technology. A generated summary is used when omitted. */
  description?: string
  type?: ChartType
  data: readonly Row[]
  series: readonly ChartSeries<Row>[]
  /** Row key holding the category shown on the x axis. */
  x: Extract<keyof Row, string>
  /** Header of the category column in the data table (defaults to `x`). */
  xLabel?: string
  /** Show the data table visibly. It is always available to assistive technology. */
  showTable?: boolean
  showLegend?: boolean
  showGrid?: boolean
  /** Reverse the x axis and move the value axis to the right in RTL (default `true`). */
  mirror?: boolean
  /** Approximate number of value-axis ticks (default 5). */
  ticks?: number
  formatValue?: (value: number) => string
  /** viewBox size; the chart scales to its container width. */
  width?: number
  height?: number
  ref?: (element: HTMLElement) => void
}

interface Scale {
  min: number
  max: number
  ticks: number[]
}

function niceScale(low: number, high: number, count: number): Scale {
  const min = Math.min(0, low)
  const max = Math.max(0, high) === min ? min + 1 : Math.max(0, high)
  const raw = (max - min) / Math.max(count, 1)
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const normal = raw / magnitude
  const step =
    (normal <= 1 ? 1 : normal <= 2 ? 2 : normal <= 2.5 ? 2.5 : normal <= 5 ? 5 : 10) * magnitude
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let value = lo; value <= hi + step / 2; value += step) ticks.push(Number(value.toFixed(10)))
  return { min: lo, max: hi, ticks }
}

const SVG_NS = 'http://www.w3.org/2000/svg'

function svgNode(
  name: string,
  attributes: Record<string, string | number>,
  text?: string,
): SVGElement {
  const element = document.createElementNS(SVG_NS, name)
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value))
  if (text !== undefined) element.textContent = text
  return element
}

const PAD_START = 48
const PAD_END = 12
const PAD_TOP = 12
const PAD_BOTTOM = 28

export function Chart<Row extends ChartRow>(props: ChartProps<Row>): JSX.Element {
  const merged = mergeProps(
    {
      type: 'bar' as ChartType,
      showTable: false,
      showLegend: true,
      showGrid: true,
      mirror: true,
      ticks: 5,
      width: 480,
      height: 240,
      formatValue: (value: number) => new Intl.NumberFormat().format(value),
    },
    props,
  )
  const [local, native] = splitProps(merged, [
    'id',
    'title',
    'description',
    'type',
    'data',
    'series',
    'x',
    'xLabel',
    'showTable',
    'showLegend',
    'showGrid',
    'mirror',
    'ticks',
    'formatValue',
    'width',
    'height',
    'class',
    'ref',
  ] as const)
  const id = local.id ?? createUniqueId()
  const rtl = signal(false)
  const mounted = signal(false)
  let rootElement: HTMLElement | undefined
  let svgElement: SVGSVGElement | undefined
  onMount(() => {
    if (rootElement) rtl.set(getComputedStyle(rootElement).direction === 'rtl')
    mounted.set(true)
  })

  const value = (row: Row, key: string) => {
    const raw = Number(row[key])
    return Number.isFinite(raw) ? raw : 0
  }

  const geometry = computed(() => {
    const width = local.width
    const height = local.height
    const data = local.data
    const series = local.series
    const mirrored = local.mirror && rtl()
    const values = data.flatMap((row) => series.map((item) => value(row, item.key)))
    const scale = niceScale(Math.min(...values, 0), Math.max(...values, 0), local.ticks)
    const plotWidth = width - PAD_START - PAD_END
    const plotHeight = height - PAD_TOP - PAD_BOTTOM
    const left = mirrored ? PAD_END : PAD_START
    const right = left + plotWidth
    const y = (input: number) =>
      PAD_TOP + plotHeight - ((input - scale.min) / (scale.max - scale.min || 1)) * plotHeight
    /** Physical x of an offset along the reading direction. */
    const x = (offset: number) => (mirrored ? right - offset : left + offset)
    const band = plotWidth / Math.max(data.length, 1)
    const center = (index: number) => x((index + 0.5) * band)
    const groupWidth = band * 0.72
    const barWidth = groupWidth / Math.max(series.length, 1)
    const zero = y(0)
    const bars = data.flatMap((row, index) =>
      series.map((item, seriesIndex) => {
        const start = index * band + (band - groupWidth) / 2 + seriesIndex * barWidth
        const top = y(value(row, item.key))
        return {
          series: seriesIndex,
          x: mirrored ? x(start) - barWidth : x(start),
          y: Math.min(top, zero),
          width: Math.max(barWidth - 2, 1),
          height: Math.abs(zero - top),
        }
      }),
    )
    const lines = series.map((item, seriesIndex) => {
      const points = data.map((row, index) => ({
        x: center(index),
        y: y(value(row, item.key)),
      }))
      const line = points.map((point) => point.x + ',' + point.y).join(' ')
      const first = points[0]
      const last = points[points.length - 1]
      const area =
        first && last ? line + ' ' + last.x + ',' + zero + ' ' + first.x + ',' + zero : ''
      return { series: seriesIndex, points, line, area }
    })
    return {
      width,
      height,
      left,
      right,
      zero,
      mirrored,
      ticks: scale.ticks.map((tick) => ({ value: tick, y: y(tick) })),
      labels: data.map((row, index) => ({ text: String(row[local.x]), x: center(index) })),
      bars,
      lines,
    }
  })

  const seriesClass = (index: number) => 'benos-chart__series--' + ((index % 5) + 1)

  // Marks are drawn with createElementNS: JSX children created inside an
  // expression in <svg> are not given the SVG namespace by the renderer.
  effect(() => {
    const shape = geometry()
    if (!mounted() || !svgElement) return
    const marks: SVGElement[] = []
    if (local.showGrid)
      for (const tick of shape.ticks)
        marks.push(
          svgNode('line', {
            class: 'benos-chart__grid',
            x1: shape.left,
            x2: shape.right,
            y1: tick.y,
            y2: tick.y,
          }),
        )
    for (const tick of shape.ticks)
      marks.push(
        svgNode(
          'text',
          {
            class:
              'benos-chart__tick benos-chart__tick--y ' +
              (shape.mirrored ? 'benos-chart__anchor-start' : 'benos-chart__anchor-end'),
            x: shape.mirrored ? shape.right + 6 : shape.left - 6,
            y: tick.y,
          },
          local.formatValue(tick.value),
        ),
      )
    for (const label of shape.labels)
      marks.push(
        svgNode(
          'text',
          {
            class: 'benos-chart__tick benos-chart__tick--x benos-chart__anchor-middle',
            x: label.x,
            y: shape.height - PAD_BOTTOM + 18,
          },
          label.text,
        ),
      )
    if (local.type === 'bar')
      for (const bar of shape.bars)
        marks.push(
          svgNode('rect', {
            class: 'benos-chart__bar ' + seriesClass(bar.series),
            x: bar.x,
            y: bar.y,
            width: bar.width,
            height: bar.height,
          }),
        )
    else
      for (const line of shape.lines) {
        const group = svgNode('g', { class: 'benos-chart__line-group ' + seriesClass(line.series) })
        if (local.type === 'area')
          group.append(svgNode('polygon', { class: 'benos-chart__area', points: line.area }))
        group.append(svgNode('polyline', { class: 'benos-chart__line', points: line.line }))
        for (const point of line.points)
          group.append(
            svgNode('circle', { class: 'benos-chart__point', cx: point.x, cy: point.y, r: 3 }),
          )
        marks.push(group)
      }
    marks.push(
      svgNode('line', {
        class: 'benos-chart__axis',
        x1: shape.left,
        x2: shape.right,
        y1: shape.zero,
        y2: shape.zero,
      }),
    )
    svgElement.replaceChildren(...marks)
  })
  const summary = () =>
    local.description ??
    (local.type === 'bar' ? 'Bar' : local.type === 'line' ? 'Line' : 'Area') +
      ' chart of ' +
      local.series.map((item) => item.label).join(', ') +
      ' across ' +
      local.data.length +
      ' values of ' +
      (local.xLabel ?? local.x) +
      '. The data table has the exact values.'
  const ref = (element: HTMLElement) => {
    rootElement = element
    local.ref?.(element)
  }

  return (
    <figure
      {...native}
      id={id}
      class={['benos-chart', 'benos-chart--' + local.type, local.class].filter(Boolean).join(' ')}
      ref={ref}
    >
      <figcaption class="benos-chart__title" id={id + '-title'} dir="auto">
        {local.title}
      </figcaption>
      <p
        class={
          local.description === undefined
            ? 'benos-chart__description benos-chart__visually-hidden'
            : 'benos-chart__description'
        }
        id={id + '-description'}
        dir="auto"
      >
        {summary()}
      </p>
      <svg
        class="benos-chart__svg"
        role="img"
        aria-labelledby={id + '-title'}
        aria-describedby={id + '-description'}
        viewBox={'0 0 ' + geometry().width + ' ' + geometry().height}
        ref={(element) => {
          svgElement = element
        }}
      />
      {local.showLegend && (
        <ul class="benos-chart__legend">
          {local.series.map((item, index) => (
            <li class="benos-chart__legend-item">
              <span class={'benos-chart__swatch ' + seriesClass(index)} aria-hidden="true" />
              <span dir="auto">{item.label}</span>
            </li>
          ))}
        </ul>
      )}
      <div
        class={
          local.showTable
            ? 'benos-chart__table-wrap'
            : 'benos-chart__table-wrap benos-chart__visually-hidden'
        }
      >
        <table class="benos-chart__table">
          <caption dir="auto">{local.title}</caption>
          <thead>
            <tr>
              <th scope="col" dir="auto">
                {local.xLabel ?? local.x}
              </th>
              {local.series.map((item) => (
                <th scope="col" dir="auto">
                  {item.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {local.data.map((row) => (
              <tr>
                <th scope="row" dir="auto">
                  {String(row[local.x])}
                </th>
                {local.series.map((item) => (
                  <td class="benos-chart__number">{local.formatValue(value(row, item.key))}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}

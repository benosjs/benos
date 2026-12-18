import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  ChainStep,
  FlushDetails,
  FlushSummary,
  Recording,
} from '@benosjs/devtools'
import { createRecorder } from '../src/panel/Recorder.js'
import {
  FakeConnection,
  button,
  cleanup,
  click,
  createPage,
  hello,
  openPanel,
  settle,
} from './harness.js'

afterEach(() => cleanup())

const button1 = {
  id: 'n20',
  kind: 'effect' as const,
  tier: 'render' as const,
  name: '<button> text',
  loc: '/repo/src/Counter.tsx:7:9',
  binding: { target: '<button>', element: 'e5', kind: 'text' as const },
}
const count = { id: 'n1', kind: 'state' as const, name: 'count' }

function summary(id: number, extra: Partial<FlushSummary> = {}): FlushSummary {
  return {
    id,
    start: 1000 + id * 100,
    duration: 0.4,
    overhead: 0.05,
    trigger: { kind: 'event', text: 'click on <button>' },
    writes: 1,
    runs: 1,
    updates: 1,
    warnings: 0,
    ...extra,
  }
}

const details: FlushDetails = {
  summary: summary(2),
  writes: [
    {
      seq: 4,
      node: count,
      from: 1,
      to: 2,
      frame: {
        fn: 'increment',
        url: 'http://localhost:5173/src/Counter.tsx?t=1',
        line: 5,
        column: 11,
      },
    },
  ],
  updates: [{ seq: 5, node: button1, duration: 0.1 }],
  runs: [],
  warnings: [
    {
      kind: 'repeated-write',
      node: count,
      text: 'count written 2 times in one flush',
    },
  ],
}

const why: ChainStep = {
  kind: 'run',
  node: button1,
  flush: 2,
  seq: 5,
  causes: [
    {
      kind: 'write',
      node: count,
      flush: 2,
      seq: 4,
      from: 1,
      to: 2,
      trigger: { kind: 'event', text: 'click on <button>' },
      frame: {
        fn: 'increment',
        url: 'http://localhost:5173/src/Counter.tsx?t=1',
        line: 5,
        column: 11,
      },
      causes: [],
    },
  ],
}

function recorderPage(): FakeConnection {
  const page = createPage()
  let recording = false
  page.connection
    .handle('record.status', () => ({
      recording,
      flushes: 0,
      dropped: 0,
      options: null,
    }))
    .handle('record.flushes', () => ({ total: 1, flushes: [summary(1)] }))
    .handle('record.start', () => {
      recording = true
      return { recording: true, started: 1000 }
    })
    .handle('record.stop', () => {
      recording = false
      return { recording: false, flushes: 2 }
    })
    .handle('record.flush', () => details)
    .handle('record.flame', () => ({
      flush: 2,
      span: 1,
      omitted: 3,
      bars: [
        {
          seq: 3,
          node: { id: 'n9', kind: 'effect', name: 'effect sync' },
          at: 0,
          duration: 0.6,
          self: 0.4,
          depth: 0,
          update: false,
        },
        {
          seq: 5,
          node: button1,
          at: 0.1,
          duration: 0.1,
          self: 0.1,
          depth: 1,
          update: true,
        },
        { seq: 'bad' },
      ],
    }))
    .handle('record.profile', () => ({
      node: { id: 'n7', kind: 'computed', name: 'double' },
      total: 0.1,
      self: 0.1,
      max: 0.05,
      runs: [
        { flush: 1, seq: 2, duration: 0.05, self: 0.05, changed: 1 },
        {
          flush: 2,
          seq: 6,
          duration: 0.05,
          self: 0.05,
          changed: 1,
          failed: true,
        },
      ],
    }))
    .handle('record.chain', () => why)
    .handle('source.resolve', () => ({
      source: '/repo/src/Counter.tsx',
      line: 5,
      column: 5,
    }))
    .handle('record.report', () => ({
      flushes: 2,
      writes: 2,
      runs: 2,
      updates: 2,
      dropped: 0,
      computations: [
        {
          node: button1,
          runs: 2,
          total: 0.2,
          self: 0.2,
          average: 0.1,
          max: 0.1,
        },
        {
          node: { id: 'n7', kind: 'computed', name: 'double' },
          runs: 5,
          total: 0.1,
          self: 0.1,
          average: 0.02,
          max: 0.05,
        },
      ],
      components: [
        {
          name: 'Counter',
          loc: '/repo/src/App.tsx:4:5',
          instances: 2,
          computations: 3,
          runs: 7,
          total: 0.3,
          self: 0.25,
        },
      ],
      repeatedWrites: [{ flush: 2, node: count, count: 2 }],
      renderWrites: [],
      manyRuns: [],
      slow: [],
      leaks: [
        { kind: 'root', owner: 'r9', name: 'createRoot', effects: 1 },
        {
          kind: 'host',
          owner: 'r8',
          name: 'render → <section#gone>',
          effects: 3,
        },
      ],
    }))
  return page.connection
}

async function openRecorder(connection: FakeConnection): Promise<HTMLElement> {
  const { root } = await openPanel({ ...createPage(), connection })
  click(button(root, 'Recorder'))
  await settle()
  return root
}

function rows(root: HTMLElement): string[] {
  return [...root.querySelectorAll('.flush-row')].map((row) =>
    [...row.querySelectorAll('td')]
      .map((cell) => (cell.textContent ?? '').trim())
      .join('|'),
  )
}

describe('the Recorder tab', () => {
  it('lists recorded flushes and records only on request', async () => {
    const connection = recorderPage()
    const root = await openRecorder(connection)
    expect(connection.count('record.start')).toBe(0)
    expect(rows(root)).toEqual(['1|0.000 s|click on <button>|1|1|1|0.40 ms'])
    click(button(root, 'Start recording'))
    await settle()
    expect(connection.paramsOf('record.start')).toEqual([
      { stacks: false, highlight: false, measure: false },
    ])
    expect(
      root.querySelector('.recorder [role="status"]')?.textContent,
    ).toContain('recording')
    connection.emit('record.flush', {
      flushes: [summary(2, { warnings: 1 }), { id: 'bad' }],
      dropped: 0,
    })
    await settle()
    expect(rows(root)).toEqual(['2|0.200 s|click on <button>|1|1|1|0.40 ms ⚠'])
    click(button(root, 'Stop recording'))
    await settle()
    expect(connection.count('record.stop')).toBe(1)
  })

  it('passes the chosen options to record.start', async () => {
    const connection = recorderPage()
    const root = await openRecorder(connection)
    const boxes = [
      ...root.querySelectorAll<HTMLInputElement>(
        '.recorder input[type="checkbox"]',
      ),
    ]
    for (const box of boxes) {
      box.checked = true
      box.dispatchEvent(new Event('change', { bubbles: true }))
    }
    click(button(root, 'Start recording'))
    await settle()
    expect(connection.paramsOf('record.start')).toEqual([
      { stacks: true, highlight: true, measure: true },
    ])
  })

  it('shows a flush and explains a DOM update back to its write', async () => {
    const connection = recorderPage()
    const root = await openRecorder(connection)
    click(root.querySelector('.flush-row') as Element)
    await vi.waitFor(() =>
      expect(root.querySelector('.flush-view h2')?.textContent).toContain(
        'Flush #2',
      ),
    )
    const view = root.querySelector('.flush-view') as HTMLElement
    expect(view.querySelector('.warnings')?.textContent).toContain(
      'count written 2 times in one flush',
    )
    expect(view.textContent).toContain('increment /src/Counter.tsx:5:11')
    click(button(view, '<button> text'))
    await settle()
    expect(connection.paramsOf('record.chain')).toEqual([{ flush: 2, seq: 5 }])
    const chain = root.querySelector(
      'section[aria-label="Why did this update?"]',
    )
    expect(chain?.textContent).toContain('<button> text (render effect)')
    expect(chain?.textContent).toContain('written count, version 1 → 2')
    expect(chain?.textContent).toContain('in click on <button>, flush #2')
    const original = [...(chain?.querySelectorAll('button') ?? [])].find(
      (candidate) => candidate.textContent === 'original source',
    ) as HTMLButtonElement
    click(original)
    await settle()
    expect(connection.paramsOf('source.resolve')).toEqual([
      why.causes[0]?.frame,
    ])
    expect(chain?.textContent).toContain('→ /repo/src/Counter.tsx:5:5')
  })

  it('shows the report with leaks, repeated writes, and sortable computations', async () => {
    const connection = recorderPage()
    const root = await openRecorder(connection)
    click(button(root, 'Report'))
    await settle()
    const report = root.querySelector('.report') as HTMLElement
    expect(report.textContent).toContain('Possible leaks 2')
    expect(report.textContent).toContain(
      'host left the document without being disposed',
    )
    expect(report.textContent).toContain('count written 2 times in flush #2')
    const names = () =>
      [...report.querySelectorAll('.stats-table tbody tr td:first-child')].map(
        (cell) => cell.textContent,
      )
    expect(names()).toEqual(['<button> text', 'double'])
    click(button(report, 'Runs'))
    await settle()
    expect(names()).toEqual(['double', '<button> text'])
  })

  it('draws the flush as a flame chart and explains a bar', async () => {
    const connection = recorderPage()
    const root = await openRecorder(connection)
    click(root.querySelector('.flush-row') as Element)
    await vi.waitFor(() =>
      expect(root.querySelectorAll('.flame-bar')).toHaveLength(2),
    )
    const chart = root.querySelector('.flame-section') as HTMLElement
    expect(connection.paramsOf('record.flame')).toEqual([{ flush: 1 }])
    expect(chart.textContent).toContain('3 shortest runs not drawn')
    const bars = [...chart.querySelectorAll<HTMLElement>('.flame-bar')]
    expect(bars.map((bar) => bar.style.top)).toEqual(['0px', '18px'])
    expect(bars[1]?.classList.contains('update')).toBe(true)
    click(bars[1] as HTMLElement)
    await settle()
    expect(connection.paramsOf('record.chain')).toEqual([{ flush: 2, seq: 5 }])
  })

  it('groups time by component and lists the runs of one computation', async () => {
    const connection = recorderPage()
    const root = await openRecorder(connection)
    click(button(root, 'Report'))
    await settle()
    const report = root.querySelector('.report') as HTMLElement
    click(button(report, 'By component'))
    await settle()
    const components = report.querySelector(
      'section[aria-label="Time by component"]',
    ) as HTMLElement
    expect(
      [...components.querySelectorAll('tbody td')].map(
        (cell) => cell.textContent,
      ),
    ).toEqual(['Counter', '2', '3', '7', '0.30 ms', '0.25 ms'])
    click(button(report, 'By computation'))
    await settle()
    click(
      report.querySelector(
        'button[aria-label="Every run of double"]',
      ) as HTMLElement,
    )
    await settle()
    expect(connection.paramsOf('record.profile')).toEqual([{ node: 'n7' }])
    const runs = report.querySelector(
      'section[aria-label="Runs of one computation"]',
    ) as HTMLElement
    expect(runs.textContent).toContain('2 runs')
    expect(runs.textContent).toContain('threw')
    click(button(runs, '#1'))
    await settle()
    expect(connection.paramsOf('record.flush')).toEqual([{ flush: 1 }])
  })

  it('travels to a recorded write after confirming, and back', async () => {
    const connection = recorderPage()
    let travelling = false
    const points = [
      { seq: 4, flush: 2, node: count, value: { t: 'number', v: '1' } },
      { seq: 9, flush: 3, node: count, value: { t: 'number', v: '2' } },
    ]
    connection
      .handle('travel.status', () => ({
        travelling,
        at: travelling ? 4 : null,
      }))
      .handle('travel.points', () => ({ total: 2, points }))
      .handle('travel.state', (params) => [
        {
          node: count,
          writes: (params as { seq: number }).seq >= 9 ? 2 : 1,
          seq: (params as { seq: number }).seq,
          value:
            (params as { seq: number }).seq >= 9
              ? { t: 'number', v: '2' }
              : { t: 'number', v: '1' },
        },
        { bad: true },
      ])
      .handle('travel.apply', () => {
        travelling = true
        return { at: 4, written: 1, unknown: 0, gone: 0 }
      })
      .handle('travel.present', () => {
        travelling = false
        return { written: 1 }
      })
    const root = await openRecorder(connection)
    click(button(root, 'Time travel'))
    await settle()
    const view = root.querySelector('.travel') as HTMLElement
    // Opens at the present: after the last write.
    expect(view.querySelector('.travel-label')?.textContent).toBe(
      'After write 2 of 2: count = 2, flush #3',
    )
    click(button(view, 'Previous write'))
    await settle()
    expect(connection.paramsOf('travel.state').at(-1)).toEqual({ seq: 4 })
    expect(
      [...view.querySelectorAll('tbody td')].map((cell) => cell.textContent),
    ).toEqual(['count', '1', '1'])
    click(button(view, 'Put the page here'))
    await settle()
    expect(connection.count('travel.apply')).toBe(0)
    click(button(view, 'Write'))
    await settle()
    expect(connection.paramsOf('travel.apply')).toEqual([{ seq: 4 }])
    expect(root.querySelector('.travel-notice')?.textContent).toContain(
      'after write #4',
    )
    click(
      button(
        root.querySelector('.travel-notice') as HTMLElement,
        'Back to present',
      ),
    )
    await settle()
    expect(connection.count('travel.present')).toBe(1)
    expect(root.querySelector('.travel-notice')).toBeNull()
  })

  it('opens a link from a recorded chain in the Inspector', async () => {
    const connection = recorderPage()
    const root = await openRecorder(connection)
    click(root.querySelector('.flush-row') as Element)
    await settle()
    click(button(root.querySelector('.write-row') as HTMLElement, 'count'))
    await settle()
    expect(root.querySelector('.tab.on')?.textContent).toBe('Inspector')
    expect(connection.paramsOf('node.details')).toContainEqual({ node: 'n1' })
  })
})

describe('saved recordings', () => {
  const saved: Recording = {
    format: 'benos-recording',
    version: 1,
    options: { stacks: false, highlight: false, measure: false, limit: 100 },
    started: 0,
    nodes: { n1: count, n20: button1 },
    dropped: 0,
    flushes: [
      {
        id: 1,
        start: 10,
        end: 11,
        duration: 1,
        overhead: 0,
        trigger: { kind: 'write', text: 'count written' },
        writes: [{ seq: 1, node: 'n1', version: 1, time: 10, flush: 1 }],
        runs: [
          {
            seq: 2,
            node: 'n20',
            flush: 1,
            start: 10,
            duration: 0.5,
            self: 0.5,
            changed: ['n1'],
          },
        ],
        warnings: [],
      },
    ],
  }

  it('answers from the file without asking the page', async () => {
    const connection = new FakeConnection({ kind: 'ready', hello: hello() })
    connection
      .handle('record.status', () => ({
        recording: false,
        flushes: 0,
        dropped: 0,
      }))
      .handle('record.flushes', () => ({ total: 0, flushes: [] }))
    const model = createRecorder(connection)
    await settle()
    expect(model.open('not json')).toBe(false)
    expect(model.error()).toBe('This file is not a Benos recording.')
    expect(model.open(JSON.stringify(saved))).toBe(true)
    expect(model.flushes().map((flush) => flush.updates)).toEqual([1])
    await model.select(1)
    expect(model.details()?.updates[0]?.node.name).toBe('<button> text')
    await model.explain(2)
    expect(model.why()?.step.causes[0]).toMatchObject({
      kind: 'write',
      node: { name: 'count' },
      to: 1,
    })
    await model.loadReport()
    expect(model.report()?.computations[0]?.runs).toBe(1)
    expect(connection.count('record.flush')).toBe(0)
    expect(connection.count('record.chain')).toBe(0)
    await model.openTravel()
    expect(model.points().map((point) => point.seq)).toEqual([1])
    await model.choose(0)
    expect(model.state()[0]).toMatchObject({
      node: { name: 'count' },
      writes: 0,
    })
    expect(connection.count('travel.points')).toBe(0)
    expect(await model.exportRecording()).toBe(model.imported())
    model.dispose()
  })
})

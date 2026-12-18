import { afterEach, describe, expect, it } from 'vitest'
import { leakScan } from '../src/panel/Leaks.js'
import {
  button,
  cleanup,
  click,
  createPage,
  openPanel,
  settle,
} from './harness.js'

afterEach(() => cleanup())

function leaksPage() {
  const page = createPage()
  let tracking = false
  page.connection
    .handle('leaks.scan', () => ({
      outlived: [
        {
          owner: 'o40',
          effects: 2,
          creator: 'Ticker',
          creatorOwner: 'o12',
          effect: 'effect follow',
        },
        { owner: 7 },
      ],
      hosts: [
        { kind: 'host', owner: 'o8', name: 'render → <div#gone>', effects: 1 },
      ],
      recording: [],
      retention: {
        tracking,
        since: tracking ? 10 : null,
        components: tracking
          ? [
              {
                name: 'Row',
                disposed: 1000,
                collected: 998,
                alive: 2,
                oldest: 4500,
              },
            ]
          : [],
      },
    }))
    .handle('leaks.track', (params) => {
      tracking = (params as { on: boolean }).on
      return { tracking }
    })
  return page
}

describe('the Leaks tab', () => {
  it('scans on open and lists roots that outlived their owner', async () => {
    const page = leaksPage()
    const { root } = await openPanel(page)
    click(button(root, 'Leaks'))
    await settle()
    expect(page.connection.count('leaks.scan')).toBe(1)
    const outlived = root.querySelector(
      'section[aria-label="Roots that outlived their owner"]',
    ) as HTMLElement
    expect(outlived.querySelector('h3')?.textContent).toBe(
      'Outlived their owner 1',
    )
    expect(outlived.textContent).toContain(
      '2 effects still subscribed, first: effect follow',
    )
    expect(root.textContent).toContain(
      'host left the document without being disposed',
    )
    click(button(outlived, 'createRoot in Ticker'))
    await settle()
    expect(root.querySelector('.tab.on')?.textContent).toBe('Inspector')
    expect(page.connection.paramsOf('owner.details')).toContainEqual({
      owner: 'o40',
    })
  })

  it('turns retention tracking on and shows components still in memory', async () => {
    const page = leaksPage()
    const { root } = await openPanel(page)
    click(button(root, 'Leaks'))
    await settle()
    const box = root.querySelector<HTMLInputElement>(
      '.leaks input[type="checkbox"]',
    ) as HTMLInputElement
    box.checked = true
    box.dispatchEvent(new Event('change', { bubbles: true }))
    await settle()
    expect(page.connection.paramsOf('leaks.track')).toEqual([{ on: true }])
    const retained = root.querySelector(
      'section[aria-label="Disposed components still in memory"]',
    ) as HTMLElement
    expect(
      [...retained.querySelectorAll('tbody td')].map(
        (cell) => cell.textContent,
      ),
    ).toEqual(['Row', '1000', '998', '2', '4.5 s'])
  })

  it('drops malformed entries from the page', () => {
    expect(leakScan({ outlived: [{ owner: 1 }], retention: 'x' })).toEqual({
      outlived: [],
      hosts: [],
      recording: [],
      retention: { tracking: false, since: null, components: [] },
    })
  })
})

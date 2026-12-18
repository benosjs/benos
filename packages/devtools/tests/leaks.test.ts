// @vitest-environment happy-dom
import { hook } from './install.js'
import { must } from './support.js'
import { afterEach, describe, expect, it } from 'vitest'
import { createRoot, effect, onCleanup, signal } from '@benosjs/core'
import { jsx, render, Show } from '../../dom/src/index.js'
import { connectInProcess, type TestConnection } from '../src/testing.js'
import type { LeakScan } from '../src/recording.js'

// Leak detection (DX-15b-4): effects outliving their owners, any time.

let connection: TestConnection | undefined
const cleanups: Array<() => void> = []

afterEach(() => {
  connection?.disconnect()
  connection = undefined
  while (cleanups.length) cleanups.pop()?.()
  document.body.replaceChildren()
})

function scan(): LeakScan {
  return must(connection).request<LeakScan>('leaks.scan')
}

/** Shows `Ticker` while `shown` is true; `Ticker` makes a root in its body. */
function mountTicker(disposeInCleanup: boolean) {
  const shown = signal(true)
  const tick = signal(0, { name: 'tick' })
  function Ticker() {
    const dispose = createRoot((done) => {
      effect(function follow() {
        tick()
      })
      return done
    })
    // The component's own cleanup, not the root's.
    if (disposeInCleanup) onCleanup(dispose)
    else cleanups.push(dispose)
    return jsx('p', { children: 'ticking' })
  }
  const host = document.createElement('div')
  document.body.append(host)
  cleanups.push(
    render(
      () =>
        jsx(Show, {
          get when() {
            return shown()
          },
          children: jsx(Ticker, {}),
        }),
      host,
    ),
  )
  return shown
}

describe('leak detection', () => {
  it('finds a root that outlived the component that made it', () => {
    const shown = mountTicker(false)
    connection = connectInProcess(hook)
    expect(scan().outlived).toEqual([])
    shown.set(false)
    const leaks = scan()
    expect(leaks.outlived).toHaveLength(1)
    expect(leaks.outlived[0]).toMatchObject({
      creator: 'Ticker',
      effects: 1,
      effect: 'effect follow',
    })
    // Without a recording, nothing is reported as made while recording.
    expect(leaks.recording).toEqual([])
  })

  it('reports nothing when the component disposes its root', () => {
    const shown = mountTicker(true)
    connection = connectInProcess(hook)
    shown.set(false)
    expect(scan().outlived).toEqual([])
  })

  it('does not report roots made outside any owner', () => {
    connection = connectInProcess(hook)
    const value = signal(0)
    createRoot((dispose) => {
      cleanups.push(dispose)
      effect(() => void value())
    })
    expect(scan().outlived).toEqual([])
  })

  it('lists an outlived root once when it was also made while recording', () => {
    const shown = signal(false)
    const tick = signal(0)
    function Ticker() {
      createRoot((dispose) => {
        cleanups.push(dispose)
        effect(() => void tick())
      })
      return jsx('p', {})
    }
    const host = document.createElement('div')
    document.body.append(host)
    cleanups.push(
      render(
        () =>
          jsx(Show, {
            get when() {
              return shown()
            },
            children: jsx(Ticker, {}),
          }),
        host,
      ),
    )
    connection = connectInProcess(hook)
    connection.request('record.start', {})
    shown.set(true)
    shown.set(false)
    const leaks = scan()
    expect(leaks.outlived).toHaveLength(1)
    expect(leaks.recording).toEqual([])
  })

  it('counts disposed components while tracking retention', () => {
    connection = connectInProcess(hook)
    expect(scan().retention.tracking).toBe(false)
    expect(
      must(connection).request<{ tracking: boolean }>('leaks.track', {
        on: true,
      }),
    ).toEqual({ tracking: true })
    const shown = mountTicker(true)
    shown.set(false)
    const retention = scan().retention
    expect(retention.tracking).toBe(true)
    expect(retention.components).toContainEqual(
      expect.objectContaining({ name: 'Ticker', disposed: 1 }),
    )
    must(connection).request('leaks.track', { on: false })
    expect(scan().retention).toMatchObject({ tracking: false, components: [] })
  })
})

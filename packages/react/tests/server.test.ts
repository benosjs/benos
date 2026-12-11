import { describe, expect, it } from 'vitest'
import { jsx } from '@benosjs/dom'
import { renderToString } from '@benosjs/server'
import { createElement as h } from 'react'
import { renderToString as renderReactToString } from 'react-dom/server'
import { fromReact, toReact } from '../src/index.js'

describe('server rendering (client only)', () => {
  it('renders the empty fromReact host without calling React', async () => {
    let calls = 0
    function Chart() {
      calls++
      return h('svg')
    }
    const BenosChart = fromReact(Chart)
    const { html } = await renderToString(() =>
      jsx('div', { children: jsx(BenosChart, {}) }),
    )
    expect(html).toContain(
      '<benos-react style="display: contents"></benos-react>',
    )
    expect(calls).toBe(0)
  })

  it('renders the empty toReact host without running the Benos component', () => {
    let calls = 0
    function Panel() {
      calls++
      return jsx('p', { children: 'panel' })
    }
    const ReactPanel = toReact(Panel)
    expect(renderReactToString(h(ReactPanel))).toBe(
      '<benos-root style="display:contents"></benos-root>',
    )
    expect(calls).toBe(0)
  })
})

// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { REPLAY_SCRIPT, replayEvents } from '../src/replay.js'

afterEach(() => {
  replayEvents()
  document.body.replaceChildren()
})

function byId(id: string): HTMLElement {
  const element = document.getElementById(id)
  if (!element) throw new Error(`No #${id}`)
  return element
}

function install(): void {
  new Function(REPLAY_SCRIPT)()
}

describe('event replay', () => {
  it('queues clicks, input, and form submits until hydration, then replays them', () => {
    document.body.innerHTML = `
      <button id="plain" type="button">Plain</button>
      <a id="link" href="#x"><span id="inside">Link</span></a>
      <input id="check" type="checkbox">
      <input id="text">
      <form id="enhanced" data-benos-form action="?_action=add"><button id="submit">Go</button></form>`
    install()
    const plain = byId('plain')
    const text = byId('text') as HTMLInputElement
    const form = byId('enhanced') as HTMLFormElement
    plain.click()
    byId('inside').click()
    byId('check').click()
    text.value = 'typed'
    text.dispatchEvent(new Event('input', { bubbles: true }))
    const submit = new Event('submit', { bubbles: true, cancelable: true })
    form.dispatchEvent(submit)
    expect(submit.defaultPrevented).toBe(true)

    // Hydration attaches handlers, then replays.
    const seen: string[] = []
    plain.addEventListener('click', () => seen.push('click'))
    text.addEventListener('input', () => seen.push(`input:${text.value}`))
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      seen.push('submit')
    })
    byId('link').addEventListener('click', () => seen.push('link'))
    replayEvents()
    expect(seen).toEqual(['click', 'input:typed', 'submit'])
    expect('__benos_replay' in globalThis).toBe(false)
    // Listeners are gone: a later click is not queued.
    plain.click()
    expect(seen).toEqual(['click', 'input:typed', 'submit', 'click'])
  })

  it('leaves forms without data-benos-form to the browser', () => {
    document.body.innerHTML = '<form id="plain"></form>'
    install()
    const submit = new Event('submit', { bubbles: true, cancelable: true })
    byId('plain').dispatchEvent(submit)
    expect(submit.defaultPrevented).toBe(false)
  })

  it('skips elements removed before hydration', () => {
    document.body.innerHTML = '<button id="gone" type="button">x</button>'
    install()
    const gone = byId('gone')
    gone.click()
    gone.remove()
    let clicked = false
    gone.addEventListener('click', () => (clicked = true))
    replayEvents()
    expect(clicked).toBe(false)
  })
})

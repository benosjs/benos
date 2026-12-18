// Content script, isolated world, document_start, all frames: relays between
// the page (hook and agent, through window.postMessage) and the background
// (through a runtime port). It forwards only well-formed devtools messages
// that the page posted to itself.
import {
  isPageMessage,
  type BridgeMessage,
  type Detection,
  type PageMessage,
} from './messages.js'

let port: chrome.runtime.Port | null = null
let detection: Detection | null = null
let agentReady = false
let closed = false

const toPage = (message: PageMessage): void => window.postMessage(message, '*')

function connect(): void {
  if (closed) return
  try {
    port = chrome.runtime.connect({ name: 'benos-bridge' })
  } catch {
    // The extension was reloaded or removed: this script is orphaned.
    closed = true
    return
  }
  port.onMessage.addListener((message: BridgeMessage) => {
    if (message.type === 'envelope')
      toPage({ benosDevtools: 'bridge', envelope: message.envelope })
    else if (message.type === 'session')
      toPage({ benosDevtools: 'bridge', session: message.session })
  })
  port.onDisconnect.addListener(() => {
    port = null
    // The background can restart (an idle service worker stops); reconnect
    // and repeat what the page reported.
    setTimeout(connect, 250)
  })
  if (detection) send({ type: 'detected', detected: detection })
  if (agentReady) send({ type: 'detected', detected: { kind: 'agent' } })
}

function send(message: BridgeMessage): void {
  port?.postMessage(message)
}

window.addEventListener('message', (event) => {
  if (event.source !== window || !isPageMessage(event.data)) return
  const data = event.data
  if (data.benosDevtools === 'bridge') return
  if (data.detected) {
    if (data.detected.kind === 'agent') agentReady = true
    else detection = data.detected
    send({ type: 'detected', detected: data.detected })
  }
  if (data.benosDevtools === 'agent' && data.envelope)
    send({ type: 'envelope', envelope: data.envelope })
})

connect()
toPage({ benosDevtools: 'bridge', query: 'detection' })

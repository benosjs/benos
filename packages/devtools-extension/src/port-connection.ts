import {
  PROTOCOL,
  type Envelope,
  type Hello,
  type Method,
} from '@benosjs/devtools'
import type { PanelConnection } from './connection.js'
import type { PageStatus, PanelMessage } from './messages.js'

export interface PortConnectionOptions {
  /**
   * Evaluates an expression in the inspected page with DevTools' helpers
   * (`inspect`). Absent outside DevTools, where `reveal` does nothing.
   */
  evaluate?: (expression: string) => void
  /** Reads the inspected page's origin (through DevTools). */
  origin?: () => Promise<string | null>
}

/**
 * The panel's connection to the inspected tab, over a runtime port to the
 * background. It reconnects when the port drops (an idle service worker can
 * stop), says `hello` whenever an agent becomes ready, and rejects pending
 * requests when the page goes away.
 */
export function connectToInspectedPage(
  tabId: number,
  options: PortConnectionOptions = {},
): PanelConnection {
  let port: chrome.runtime.Port | null = null
  let status: PageStatus = { kind: 'connecting' }
  let next = 0
  const pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >()
  const statusListeners = new Set<(status: PageStatus) => void>()
  const eventListeners = new Set<(name: string, data: unknown) => void>()

  const setStatus = (value: PageStatus): void => {
    status = value
    if (value.kind !== 'ready') rejectPending('The page changed')
    for (const listener of statusListeners) listener(value)
  }

  const rejectPending = (reason: string): void => {
    for (const { reject } of pending.values()) reject(new Error(reason))
    pending.clear()
  }

  const send = (message: PanelMessage): void => port?.postMessage(message)

  const request = <T>(method: Method, params?: unknown): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      if (!port) {
        reject(new Error('Not connected'))
        return
      }
      const id = ++next
      pending.set(id, {
        resolve: resolve as (value: unknown) => void,
        reject,
      })
      const envelope: Envelope = {
        benos: 'devtools',
        protocol: PROTOCOL,
        kind: 'request',
        id,
        method,
        ...(params === undefined ? {} : { params }),
      }
      send({ type: 'envelope', envelope })
    })

  const hello = async (): Promise<void> => {
    try {
      const answer = await request<Hello>('hello')
      setStatus(
        answer.protocol === PROTOCOL
          ? { kind: 'ready', hello: answer }
          : {
              kind: 'unsupported',
              message: `This page's Benos speaks devtools protocol ${answer.protocol}; this extension speaks ${PROTOCOL}. Update the extension or Benos.`,
            },
      )
    } catch (error) {
      setStatus({
        kind: 'unsupported',
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }

  const receive = (envelope: Envelope): void => {
    if (envelope.kind === 'event') {
      for (const listener of eventListeners)
        listener(envelope.name, envelope.data)
      return
    }
    if (envelope.kind !== 'response') return
    const waiting = pending.get(envelope.id)
    if (!waiting) return
    pending.delete(envelope.id)
    if (envelope.error) waiting.reject(new Error(envelope.error.message))
    else waiting.resolve(envelope.result)
  }

  const connect = (): void => {
    port = chrome.runtime.connect({ name: `benos-panel:${tabId}` })
    port.onMessage.addListener((message: PanelMessage) => {
      if (message.type === 'status') setStatus(message.status)
      else if (message.type === 'agent-ready') void hello()
      else if (message.type === 'envelope') receive(message.envelope)
    })
    port.onDisconnect.addListener(() => {
      port = null
      setStatus({ kind: 'disconnected' })
      setTimeout(connect, 300)
    })
    void options.origin?.().then((origin) => {
      if (origin) send({ type: 'origin', origin })
    })
  }
  connect()

  return {
    request,
    onEvent(listener) {
      eventListeners.add(listener)
      return () => eventListeners.delete(listener)
    },
    onStatus(listener) {
      listener(status)
      statusListeners.add(listener)
      return () => statusListeners.delete(listener)
    },
    reload(reloadOptions) {
      send({
        type: 'reload',
        bindingsFromLoad: reloadOptions?.bindingsFromLoad === true,
      })
    },
    reveal(handle) {
      options.evaluate?.(
        `inspect(window.__BENOS_DEVTOOLS_HOOK__.agent.object(${JSON.stringify(handle)}))`,
      )
    },
    async enableSite() {
      if (status.kind !== 'restricted') return false
      const origin = status.origin
      const granted = await chrome.permissions.request({
        origins: [`${origin}/*`],
      })
      if (granted) send({ type: 'enable-site', origin })
      return granted
    },
  }
}

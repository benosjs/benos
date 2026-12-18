// The background (a service worker in Chrome, an event page in Firefox). It
// routes protocol messages between each tab's bridge and that tab's panels,
// injects the agent when a panel first connects, ends the agent's session
// when the last panel closes, and shows what each tab runs on the toolbar.
// It keeps nothing that a restart cannot rebuild: ports reconnect and the
// bridge repeats what the page reported.
import {
  BINDINGS_FROM_LOAD_KEY,
  type BridgeMessage,
  type Detection,
  type PageStatus,
  type PanelMessage,
} from './messages.js'

interface TabState {
  bridge: chrome.runtime.Port | null
  detection: Detection
  agent: boolean
  injecting: boolean
  panels: Set<chrome.runtime.Port>
  /** The inspected origin as a panel reported it. */
  origin: string | null
}

const tabs = new Map<number, TabState>()

function stateOf(tabId: number): TabState {
  let state = tabs.get(tabId)
  if (!state) {
    state = {
      bridge: null,
      detection: { kind: 'none' },
      agent: false,
      injecting: false,
      panels: new Set(),
      origin: null,
    }
    tabs.set(tabId, state)
  }
  return state
}

function toPanels(state: TabState, message: PanelMessage): void {
  for (const panel of state.panels) panel.postMessage(message)
}

async function statusOf(tabId: number, state: TabState): Promise<PageStatus> {
  if (!state.bridge) {
    // No bridge: the page is loading, is not a web page, or the extension
    // may not run there.
    const tab = await chrome.tabs.get(tabId).catch(() => undefined)
    const href = tab?.url ?? state.origin
    const url = href ? new URL(href) : null
    if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:'))
      return { kind: 'none' }
    const allowed = await chrome.permissions
      .contains({ origins: [`${url.origin}/*`] })
      .catch(() => false)
    return allowed
      ? { kind: 'connecting' }
      : { kind: 'restricted', origin: url.origin }
  }
  if (state.detection.kind === 'none') return { kind: 'none' }
  if (state.detection.kind === 'production') return { kind: 'production' }
  return { kind: 'connecting' }
}

async function announce(tabId: number, state: TabState): Promise<void> {
  const status = await statusOf(tabId, state)
  toPanels(state, { type: 'status', status })
  if (state.agent && state.panels.size > 0)
    toPanels(state, { type: 'agent-ready' })
}

async function injectAgent(tabId: number, state: TabState): Promise<void> {
  if (state.agent || state.injecting || !state.bridge) return
  state.injecting = true
  try {
    await chrome.scripting.executeScript({
      target: { tabId, frameIds: [0] },
      world: 'MAIN',
      files: ['agent.js'],
    })
  } catch {
    // The page navigated away; its next bridge will report again.
  } finally {
    state.injecting = false
  }
}

function showBadge(tabId: number, detection: Detection): void {
  const badge =
    detection.kind === 'development'
      ? {
          text: 'dev',
          color: '#1d6ee8',
          title: `Benos ${detection.benos}, development build`,
        }
      : detection.kind === 'production'
        ? {
            text: 'prod',
            color: '#6b7280',
            title: 'Benos, production build (no devtools)',
          }
        : { text: '', color: '#6b7280', title: 'Benos Devtools' }
  void chrome.action.setBadgeText({ tabId, text: badge.text }).catch(() => {})
  void chrome.action
    .setBadgeBackgroundColor({ tabId, color: badge.color })
    .catch(() => {})
  void chrome.action.setTitle({ tabId, title: badge.title }).catch(() => {})
}

function onBridge(port: chrome.runtime.Port): void {
  const tabId = port.sender?.tab?.id
  // The agent runs in the top frame only, for now.
  if (tabId === undefined || port.sender?.frameId !== 0) return
  const state = stateOf(tabId)
  state.bridge = port
  state.agent = false
  state.detection = { kind: 'none' }
  port.onMessage.addListener((message: BridgeMessage) => {
    if (message.type === 'envelope') {
      toPanels(state, message)
      return
    }
    if (message.type !== 'detected') return
    if (message.detected.kind === 'agent') {
      state.agent = true
      if (state.panels.size > 0) {
        port.postMessage({
          type: 'session',
          session: 'start',
        } satisfies BridgeMessage)
        toPanels(state, { type: 'agent-ready' })
      }
      return
    }
    state.detection = message.detected
    showBadge(tabId, message.detected)
    void announce(tabId, state)
    if (message.detected.kind === 'development' && state.panels.size > 0)
      void injectAgent(tabId, state)
  })
  port.onDisconnect.addListener(() => {
    if (state.bridge !== port) return
    // The page unloaded (navigation or reload).
    state.bridge = null
    state.agent = false
    state.detection = { kind: 'none' }
    void announce(tabId, state)
  })
}

function onPanel(port: chrome.runtime.Port, tabId: number): void {
  const state = stateOf(tabId)
  state.panels.add(port)
  port.onMessage.addListener((message: PanelMessage) => {
    if (message.type === 'envelope') state.bridge?.postMessage(message)
    else if (message.type === 'reload')
      void reload(tabId, message.bindingsFromLoad)
    else if (message.type === 'enable-site')
      void enableSite(tabId, message.origin)
    else if (message.type === 'origin') {
      state.origin = message.origin
      void announce(tabId, state)
    }
  })
  port.onDisconnect.addListener(() => {
    state.panels.delete(port)
    if (state.panels.size === 0)
      state.bridge?.postMessage({
        type: 'session',
        session: 'end',
      } satisfies BridgeMessage)
  })
  void announce(tabId, state)
  if (state.detection.kind !== 'development') return
  if (state.agent)
    state.bridge?.postMessage({
      type: 'session',
      session: 'start',
    } satisfies BridgeMessage)
  else void injectAgent(tabId, state)
}

async function reload(tabId: number, bindingsFromLoad: boolean): Promise<void> {
  if (bindingsFromLoad)
    await chrome.scripting
      .executeScript({
        target: { tabId, frameIds: [0] },
        world: 'MAIN',
        func: (key: string) => sessionStorage.setItem(key, 'load'),
        args: [BINDINGS_FROM_LOAD_KEY],
      })
      .catch(() => undefined)
  await chrome.tabs.reload(tabId)
}

/** After the user granted an origin from the panel: run there from now on. */
async function enableSite(tabId: number, origin: string): Promise<void> {
  const allowed = await chrome.permissions.contains({
    origins: [`${origin}/*`],
  })
  if (!allowed) return
  const id = `benos-${origin.replace(/[^a-z0-9]+/gi, '-')}`
  const registered = await chrome.scripting.getRegisteredContentScripts()
  if (!registered.some((script) => script.id === `${id}-hook`)) {
    const common = {
      matches: [`${origin}/*`],
      runAt: 'document_start' as const,
      allFrames: true,
      persistAcrossSessions: true,
    }
    await chrome.scripting.registerContentScripts([
      { id: `${id}-hook`, js: ['hook.js'], world: 'MAIN', ...common },
      { id: `${id}-bridge`, js: ['bridge.js'], ...common },
    ])
  }
  await chrome.tabs.reload(tabId)
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'benos-bridge') onBridge(port)
  else if (port.name.startsWith('benos-panel:')) {
    const tabId = Number(port.name.slice('benos-panel:'.length))
    if (Number.isInteger(tabId)) onPanel(port, tabId)
  }
})

chrome.tabs.onRemoved.addListener((tabId) => {
  tabs.delete(tabId)
})

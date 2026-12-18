import type { Envelope, Hello } from '@benosjs/devtools'

/**
 * What the panel knows about the inspected page. The background keeps it per
 * tab from what the bridge reports, and pushes every change to the panel.
 */
export type PageStatus =
  /** Waiting for the page or the agent. */
  | { kind: 'connecting' }
  /** The page runs no Benos. */
  | { kind: 'none' }
  /** The page runs a production build of Benos, which has no devtools hook. */
  | { kind: 'production' }
  /** The extension has no access to this origin; the panel may ask for it. */
  | { kind: 'restricted'; origin: string }
  /** The agent answered `hello`. */
  | { kind: 'ready'; hello: Hello }
  /** The page's Benos speaks a protocol this extension does not. */
  | { kind: 'unsupported'; message: string }
  /** The tab navigated away or closed, or the extension restarted. */
  | { kind: 'disconnected' }

/** Messages on the panel's runtime port (panel ⇄ background). */
export type PanelMessage =
  /** Protocol traffic, relayed unchanged. */
  | { type: 'envelope'; envelope: Envelope }
  /** Background → panel: the page's status changed. */
  | { type: 'status'; status: PageStatus }
  /** Background → panel: an agent is listening; the panel says `hello`. */
  | { type: 'agent-ready' }
  /** Panel → background: reload the page, optionally recording bindings from load. */
  | { type: 'reload'; bindingsFromLoad: boolean }
  /** Panel → background: the user granted this origin; inject and reload. */
  | { type: 'enable-site'; origin: string }
  /**
   * Panel → background: the inspected page's origin, read through DevTools.
   * Without the `tabs` permission the background cannot read the URL of a
   * page it has no access to, so this is how it can offer that origin.
   */
  | { type: 'origin'; origin: string }

/** Messages on a frame's runtime port (bridge ⇄ background). */
export type BridgeMessage =
  | { type: 'envelope'; envelope: Envelope }
  | { type: 'detected'; detected: Detection }
  /** Background → bridge → agent: a panel is open (start) or none is (end). */
  | { type: 'session'; session: 'start' | 'end' }

/** What the hook script saw on the page. */
export type Detection =
  | { kind: 'none' }
  | { kind: 'production' }
  | { kind: 'development'; benos: string }
  /** The injected agent is listening. */
  | { kind: 'agent' }

/** `window.postMessage` traffic between the MAIN world and the bridge. */
export interface PageMessage {
  benosDevtools: 'hook' | 'agent' | 'bridge'
  detected?: Detection
  envelope?: Envelope
  /** Bridge → hook: report the current detection. */
  query?: 'detection'
  /** Bridge → agent: start or end the connected level. */
  session?: 'start' | 'end'
}

/** The sessionStorage key that makes the next load record bindings from load. */
export const BINDINGS_FROM_LOAD_KEY = 'benos-devtools-bindings'

export function isPageMessage(value: unknown): value is PageMessage {
  if (typeof value !== 'object' || value === null) return false
  const from = (value as { benosDevtools?: unknown }).benosDevtools
  return from === 'hook' || from === 'agent' || from === 'bridge'
}

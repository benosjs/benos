import type { Method } from '@benosjs/devtools'
import type { PageStatus } from './messages.js'

/**
 * Everything the panel and the Elements sidebar use to reach the inspected
 * page. The extension implements it over a runtime port
 * (`connectToInspectedPage`); tests implement it in memory.
 */
export interface PanelConnection {
  /** Sends a protocol request to the agent; rejects with the agent's error. */
  request<T>(method: Method, params?: unknown): Promise<T>
  /** Agent events (`tree.stale`, `values`, `picked`, …); returns an unsubscribe. */
  onEvent(listener: (name: string, data: unknown) => void): () => void
  /** Called now with the current status, then on every change. */
  onStatus(listener: (status: PageStatus) => void): () => void
  /**
   * Reloads the inspected page. With `bindingsFromLoad`, that one load records
   * bindings from the start, so every element is linked to its bindings.
   */
  reload(options?: { bindingsFromLoad?: boolean }): void
  /** Opens a function the agent has a handle for in the browser's Sources panel. */
  reveal(handle: string): void
  /** Asks the user to let the extension run on the inspected origin. */
  enableSite(): Promise<boolean>
}

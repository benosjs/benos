// Content script, MAIN world, document_start, all frames: installs the page
// hook before any page script runs, and tells the bridge what the page runs.
import { installHook } from '@benosjs/devtools/hook'
import {
  BINDINGS_FROM_LOAD_KEY,
  isPageMessage,
  type Detection,
  type PageMessage,
} from './messages.js'

let bindings: 'load' | 'connect' = 'connect'
try {
  // Set by the panel's "Reload and record bindings": this one load records
  // bindings from the start.
  if (sessionStorage.getItem(BINDINGS_FROM_LOAD_KEY) === 'load') {
    bindings = 'load'
    sessionStorage.removeItem(BINDINGS_FROM_LOAD_KEY)
  }
} catch {
  // Storage is unavailable in some sandboxed frames.
}

let detected: Detection = { kind: 'none' }
const post = (): void => {
  const message: PageMessage = { benosDevtools: 'hook', detected }
  window.postMessage(message, '*')
}

installHook({
  bindings,
  onRuntime(runtime) {
    detected = { kind: 'development', benos: runtime.core.benos }
    post()
  },
})

// A production build registers no runtime, but sets core's internal registry.
function checkProduction(): void {
  if (detected.kind === 'none' && '__benosCoreInternal' in globalThis) {
    detected = { kind: 'production' }
    post()
  }
}

window.addEventListener('load', () => setTimeout(checkProduction, 0), {
  once: true,
})
window.addEventListener('message', (event) => {
  if (event.source !== window || !isPageMessage(event.data)) return
  if (event.data.benosDevtools !== 'bridge' || !event.data.query) return
  checkProduction()
  post()
})

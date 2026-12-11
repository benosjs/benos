// Installs the devtools hook and an in-page agent with a direct transport, so
// the browser tests can drive the agent without the extension.
import { installHook } from '../../packages/devtools/src/hook.js'
import { connectInProcess } from '../../packages/devtools/src/testing.js'

// `?bindings=load` records bindings from page load, as after the panel's
// "Reload and record bindings"; otherwise from the first connection.
const hook = installHook({
  bindings:
    new URLSearchParams(location.search).get('bindings') === 'load'
      ? 'load'
      : 'connect',
})
let connection: ReturnType<typeof connectInProcess> | undefined

declare global {
  interface Window {
    __devtools: {
      connect(): void
      request(method: string, params?: unknown): Promise<unknown>
      drain(): void
      events(): Array<{ name: string; data: unknown }>
    }
  }
}

window.__devtools = {
  connect() {
    connection ??= connectInProcess(hook)
  },
  request(method, params) {
    if (!connection) throw new Error('Not connected')
    return connection.requestAsync(method, params)
  },
  drain() {
    connection?.drain()
  },
  events() {
    return (connection?.events ?? []).map(({ name, data }) => ({ name, data }))
  },
}

// Injected into the inspected page's MAIN world on the first panel
// connection. It starts the agent once per page and relays its messages
// through window.postMessage to the bridge.
import { Agent, getHook } from '@benosjs/devtools'
import { isPageMessage, type PageMessage } from './messages.js'

const post = (message: PageMessage): void => window.postMessage(message, '*')
const hook = getHook()

if (hook) {
  let agent = hook.agent instanceof Agent ? hook.agent : undefined
  if (!agent) {
    const created = new Agent({
      hook,
      send: (envelope) => post({ benosDevtools: 'agent', envelope }),
    })
    hook.agent = created
    agent = created
    window.addEventListener('message', (event) => {
      if (event.source !== window || !isPageMessage(event.data)) return
      const { benosDevtools, envelope, session } = event.data
      if (benosDevtools !== 'bridge') return
      if (session === 'start') created.connect()
      else if (session === 'end') created.disconnect()
      else if (envelope) created.receive(envelope)
    })
  }
  agent.connect()
  post({ benosDevtools: 'agent', detected: { kind: 'agent' } })
}

import { Agent } from './agent.js'
import { getHook, type BenosDevtoolsHook } from './hook.js'
import { PROTOCOL, type Envelope, type Event } from './protocol.js'

/**
 * An agent wired to an in-process "panel", for tests: requests are answered
 * synchronously, and scheduled event batches run only when `drain()` is
 * called.
 */
export interface TestConnection {
  readonly agent: Agent
  readonly events: Event[]
  request<T = unknown>(method: string, params?: unknown): T
  /** For methods the agent answers later (`source.resolve`); any method works. */
  requestAsync<T = unknown>(method: string, params?: unknown): Promise<T>
  drain(): void
  disconnect(): void
}

export function connectInProcess(
  hook: BenosDevtoolsHook | undefined = getHook(),
): TestConnection {
  if (!hook) throw new Error('Install the hook before Benos is imported')
  const queue: Array<() => void> = []
  const events: Event[] = []
  let response: Envelope | undefined
  const waiting = new Map<number, (message: Envelope) => void>()
  const agent = new Agent({
    hook,
    send(message) {
      if (message.kind === 'event') events.push(message)
      else if (message.kind === 'response' && waiting.has(message.id)) {
        waiting.get(message.id)?.(message)
        waiting.delete(message.id)
      } else response = message
    },
    schedule(fn) {
      queue.push(fn)
    },
  })
  agent.connect()
  let next = 0
  return {
    agent,
    events,
    request<T>(method: string, params?: unknown): T {
      response = undefined
      const id = ++next
      agent.receive({
        benos: 'devtools',
        protocol: PROTOCOL,
        kind: 'request',
        id,
        method,
        ...(params === undefined ? {} : { params }),
      })
      const answer = response as Envelope | undefined
      if (!answer || answer.kind !== 'response' || answer.id !== id)
        throw new Error(`No response to ${method}`)
      if (answer.error) throw new Error(answer.error.message)
      return answer.result as T
    },
    requestAsync<T>(method: string, params?: unknown): Promise<T> {
      const id = ++next
      return new Promise<T>((resolve, reject) => {
        waiting.set(id, (answer) => {
          if (answer.kind !== 'response') return
          if (answer.error) reject(new Error(answer.error.message))
          else resolve(answer.result as T)
        })
        agent.receive({
          benos: 'devtools',
          protocol: PROTOCOL,
          kind: 'request',
          id,
          method,
          ...(params === undefined ? {} : { params }),
        })
      })
    },
    drain() {
      while (queue.length) queue.shift()?.()
    },
    disconnect() {
      agent.disconnect()
    },
  }
}

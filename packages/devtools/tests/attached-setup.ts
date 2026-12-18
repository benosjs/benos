// Vitest setup for the `devtools-attached` project: every existing core and
// DOM test runs with the hook installed and an agent connected, and after
// every flush the agent pulls the tree, owner details, and node details. The
// tests must pass unchanged, and no pull may throw.
import { afterEach, expect } from 'vitest'
import { Agent } from '../src/agent.js'
import { installHook } from '../src/hook.js'
import type { OwnerDetails, RootSummary } from '../src/protocol.js'

const hook = installHook()
const failures: unknown[] = []
/** Bounds the work per flush in tests that build thousands of rows. */
const BUDGET = 300

function pull(): void {
  let budget = BUDGET
  const visit = (id: string): void => {
    if (budget-- <= 0) return
    const details = agent.handle({
      method: 'owner.details',
      params: { owner: id },
    }) as OwnerDetails
    for (const node of [...details.signals, ...details.computations])
      agent.handle({ method: 'node.details', params: { node: node.id } })
    const { children } = agent.handle({
      method: 'tree.children',
      params: { owner: id, limit: 50 },
    }) as { children: Array<{ id: string }> }
    for (const child of children) visit(child.id)
  }
  for (const root of agent.handle({ method: 'tree.roots' }) as RootSummary[])
    visit(root.id)
}

const agent = new Agent({
  hook,
  send() {},
  schedule(fn) {
    try {
      fn()
      pull()
    } catch (error) {
      failures.push(error)
    }
  },
})
agent.connect()

afterEach(() => {
  const found = failures.splice(0)
  expect(found).toEqual([])
})

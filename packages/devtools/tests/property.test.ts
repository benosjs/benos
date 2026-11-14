import { hook } from './install.js'
import { must } from './support.js'
import fc from 'fast-check'
import { expect, it } from 'vitest'
import {
  batch,
  computed,
  createRoot,
  effect,
  signal,
} from '../../core/src/index.js'
import {
  inspectInternalComputed,
  inspectInternalOwnerCreations,
  inspectInternalQueues,
  inspectInternalSignal,
  runWithOwner,
} from '../../core/src/runtime.js'
import { connectInProcess } from '../src/testing.js'
import type { NodeDetails, RootSummary } from '../src/protocol.js'

const core = must(hook.runtimes[0]).core

type Operation =
  | { op: 'signal' }
  | { op: 'computed'; deps: number[] }
  | { op: 'effect'; deps: number[] }
  | { op: 'write'; index: number; value: number }
  | { op: 'batch'; writes: Array<{ index: number; value: number }> }
  | { op: 'read'; index: number }
  | { op: 'dispose'; index: number }

const index = fc.nat({ max: 20 })
const value = fc.integer({ min: -3, max: 3 })
const operation: fc.Arbitrary<Operation> = fc.oneof(
  fc.constant({ op: 'signal' as const }),
  fc
    .array(index, { minLength: 1, maxLength: 4 })
    .map((deps) => ({ op: 'computed' as const, deps })),
  fc
    .array(index, { minLength: 0, maxLength: 4 })
    .map((deps) => ({ op: 'effect' as const, deps })),
  fc
    .record({ index, value })
    .map((write) => ({ op: 'write' as const, ...write })),
  fc
    .array(fc.record({ index, value }), { minLength: 1, maxLength: 4 })
    .map((writes) => ({ op: 'batch' as const, writes })),
  index.map((at) => ({ op: 'read' as const, index: at })),
  index.map((at) => ({ op: 'dispose' as const, index: at })),
)

it('pulls the same graph the kernel inspects, and looking changes nothing', () => {
  fc.assert(
    fc.property(
      fc.array(operation, { minLength: 1, maxLength: 30 }),
      (operations) => {
        const connection = connectInProcess()
        const signals: Array<ReturnType<typeof signal<number>>> = []
        const computeds: Array<() => number> = []
        const effects: Array<() => void> = []
        let owner: object | null = null
        const disposeRoot = createRoot((dispose) => {
          owner = core.currentOwner()
          signals.push(signal(0))
          return dispose
        })
        const readables = (): Array<() => number> => [...signals, ...computeds]
        const pick = <T>(list: T[], at: number): T | undefined =>
          list.length ? list[at % list.length] : undefined
        const reads = (deps: number[]): Array<() => number> =>
          deps
            .map((dep) => pick(readables(), dep))
            .filter((read): read is () => number => read !== undefined)

        const inspectAll = () => ({
          signals: signals.map((read) => {
            const inspected = inspectInternalSignal(read)
            return {
              id: inspected.id,
              version: inspected.version,
              subscribers: inspected.subscribers,
              edges: new Set(inspected.edges),
            }
          }),
          computeds: computeds.map((read) => inspectInternalComputed(read)),
          queues: inspectInternalQueues(),
          owners: inspectInternalOwnerCreations(),
        })

        const pullEverything = (): Map<() => number, NodeDetails> => {
          const details = new Map<() => number, NodeDetails>()
          connection.agent.snapshot(false)
          for (const root of connection.request<RootSummary[]>('tree.roots'))
            connection.request('owner.details', { owner: root.id })
          for (const read of readables()) {
            const id = connection.agent.id(must(core.nodeOf(read)), 'n')
            details.set(
              read,
              connection.request<NodeDetails>('node.details', { node: id }),
            )
            connection.request('node.graph', { node: id, depth: 2 })
          }
          return details
        }

        const check = (): void => {
          const before = inspectAll()
          const details = pullEverything()
          expect(inspectAll()).toEqual(before)
          for (const read of signals) {
            const inspected = inspectInternalSignal(read)
            const pulled = must(details.get(read))
            expect(pulled.kernelId).toBe(inspected.id)
            expect(pulled.version).toBe(inspected.version)
            expect(pulled.subscribers).toHaveLength(inspected.subscribers)
          }
          for (const read of computeds) {
            const inspected = inspectInternalComputed(read)
            const pulled = must(details.get(read))
            const sourceIds = pulled.sources.map(
              (id) => core.describe(connection.agent.object(id)).id,
            )
            expect(sourceIds).toEqual(inspected.sourceIds)
            expect(pulled.subscribers).toHaveLength(inspected.subscribers)
            expect(pulled.live).toBe(inspected.live)
          }
        }

        try {
          for (const step of operations) {
            switch (step.op) {
              case 'signal':
                runWithOwner(owner as never, () => signals.push(signal(0)))
                break
              case 'computed': {
                const deps = reads(step.deps)
                runWithOwner(owner as never, () =>
                  computeds.push(
                    computed(() => deps.reduce((sum, read) => sum + read(), 0)),
                  ),
                )
                break
              }
              case 'effect': {
                const deps = reads(step.deps)
                effects.push(
                  createRoot((dispose) => {
                    effect(() => {
                      for (const read of deps) read()
                    })
                    return dispose
                  }),
                )
                break
              }
              case 'write':
                pick(signals, step.index)?.set(step.value)
                break
              case 'batch':
                batch(() => {
                  for (const write of step.writes)
                    pick(signals, write.index)?.set(write.value)
                })
                break
              case 'read':
                pick(computeds, step.index)?.()
                break
              case 'dispose': {
                const at = effects.length ? step.index % effects.length : -1
                if (at >= 0) effects.splice(at, 1)[0]?.()
                break
              }
            }
            check()
          }
        } finally {
          while (effects.length) effects.pop()?.()
          disposeRoot()
          connection.disconnect()
        }
      },
    ),
    { numRuns: 150 },
  )
})

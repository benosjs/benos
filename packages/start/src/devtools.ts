/**
 * The Benos Start panel of the devtools (docs/architecture/devtools.md, 6.4;
 * DX-15b). Development builds only: every use is a standalone
 * `if (devtoolsBuild && devtools)` statement or a
 * `devtoolsBuild ? startDevtools() : undefined` initializer, so production
 * builds drop this module entirely.
 *
 * Each package entry is bundled on its own, so the record lives on
 * `globalThis` under a registered symbol and is shared by the client entry,
 * the islands entry, and the shared components.
 */
import { fromWireValue } from './codec.js'
import type { PagePayload } from './shared.js'

/** Kept per list; older entries are dropped first. */
const LOG_LIMIT = 50

type Mode = 'not started' | 'server rendered' | 'client rendered' | 'islands'

interface Exchange {
  /** `data`, `action`, or `function`. */
  kind: string
  label: string
  started: number
  ended: number | undefined
  /** `pending`, `ok`, `redirect`, `failure`, `error`, or an HTTP status. */
  outcome: string
  status: number | undefined
  detail: unknown
}

interface Island {
  id: string
  root: string
  started: number
}

export interface StartDevtools {
  /** The client entry started on this page. */
  page(
    payload: PagePayload | null,
    mode: Mode,
    consumed: ReadonlySet<string>,
  ): void
  hydrated(): void
  /** A data request (the client loaders' fetch), tracked until it settles. */
  data(url: string, request: Promise<unknown>): void
  /** An action or server-function request starts; `token` names it later. */
  begin(kind: 'action' | 'function', label: string, token: object): void
  /** It answered with an HTTP status. */
  status(token: object, status: number): void
  /** It finished: `ok`, `redirect`, `failure`, or `error`. */
  end(token: object, outcome: string, detail?: unknown): void
  island(id: string, root: string): void
  replayed(count: number): void
}

interface Holder {
  [key: symbol]: unknown
  __BENOS_DEVTOOLS_HOOK__?: {
    module?: (adapter: object) => {
      instance(object: object): void
      changed(): void
    }
  }
}

function now(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now()
}

/** A time in milliseconds to a tenth, for the panel. */
function ms(value: number | undefined): number | undefined {
  return value === undefined ? undefined : Math.round(value * 10) / 10
}

interface Record {
  mode: Mode
  url: string | undefined
  payload: PagePayload | null
  consumed: ReadonlySet<string>
  hydratedAt: number | undefined
  replayed: number | undefined
  exchanges: Exchange[]
  open: WeakMap<object, Exchange>
  islands: Island[]
}

function describeRecord(record: Record): object {
  const entries = Object.entries(record.payload?.entries ?? {})
  const exchanges = (kind: string, title: string) => {
    const list = record.exchanges.filter((exchange) => exchange.kind === kind)
    return {
      title,
      badge: String(list.length),
      key: kind,
      children: list
        .slice()
        .reverse()
        .map((exchange, index) => ({
          title: exchange.label,
          key: `${kind}-${list.length - index}`,
          badge: exchange.outcome,
          fields: [
            ['started at', ms(exchange.started)],
            [
              'duration',
              exchange.ended === undefined
                ? undefined
                : ms(exchange.ended - exchange.started),
            ],
            ['status', exchange.status],
            ['detail', exchange.detail],
          ],
        })),
    }
  }
  const decode = (value: unknown): unknown => {
    try {
      return fromWireValue(value)
    } catch {
      return value
    }
  }
  return {
    title: 'Benos Start',
    badge: record.mode,
    fields: [
      ['url', record.url],
      ['hydrated at', ms(record.hydratedAt)],
      ['events replayed', record.replayed],
      ['action failure on load', record.payload?.action],
    ],
    children: [
      {
        title: 'Loader data in the page',
        badge: `${entries.length} entries`,
        key: 'payload',
        children: entries.map(([id, entry]) => ({
          title: id,
          key: `payload-${id}`,
          badge: entry.e
            ? `error ${entry.e.status}`
            : record.consumed.has(id)
              ? 'consumed'
              : 'not read',
          fields: entry.e
            ? [['error', entry.e.message]]
            : [['data', decode(entry.d)]],
        })),
      },
      exchanges('data', 'Data requests'),
      exchanges('action', 'Actions'),
      exchanges('function', 'Server functions'),
      {
        title: 'Islands',
        badge: String(record.islands.length),
        key: 'islands',
        children: record.islands.map((island) => ({
          title: island.id,
          key: `island-${island.root}`,
          badge: `root ${island.root}`,
          fields: [
            ['root', island.root],
            ['hydration started at', ms(island.started)],
          ],
        })),
      },
    ],
  }
}

/** The page's Start record, registered with the devtools hook on first use. */
export function startDevtools(): StartDevtools | undefined {
  const holder = globalThis as unknown as Holder
  const key = Symbol.for('benos.start.devtools')
  const existing = holder[key] as StartDevtools | undefined
  if (existing) return existing
  const reporter = holder.__BENOS_DEVTOOLS_HOOK__?.module?.({
    protocol: 1,
    name: 'start',
    describe: (instance: object) => describeRecord(instance as Record),
  })
  if (!reporter) return undefined
  const record: Record = {
    mode: 'not started',
    url: undefined,
    payload: null,
    consumed: new Set(),
    hydratedAt: undefined,
    replayed: undefined,
    exchanges: [],
    open: new WeakMap(),
    islands: [],
  }
  const changed = (): void => reporter.changed()
  const add = (exchange: Exchange): void => {
    record.exchanges.push(exchange)
    const same = record.exchanges.filter(
      (other) => other.kind === exchange.kind,
    )
    if (same.length > LOG_LIMIT)
      record.exchanges.splice(record.exchanges.indexOf(same[0] as Exchange), 1)
    changed()
  }
  const api: StartDevtools = {
    page(payload, mode, consumed) {
      record.payload = payload
      record.mode = mode
      record.consumed = consumed
      record.url = typeof location === 'undefined' ? undefined : location.href
      changed()
    },
    hydrated() {
      record.hydratedAt = now()
      changed()
    },
    data(url, request) {
      const exchange: Exchange = {
        kind: 'data',
        label: url,
        started: now(),
        ended: undefined,
        outcome: 'pending',
        status: undefined,
        detail: undefined,
      }
      add(exchange)
      request.then(
        (value) => {
          exchange.ended = now()
          const response = value as {
            entries?: { [id: string]: unknown }
            redirect?: string
          }
          if (response.redirect) {
            exchange.outcome = 'redirect'
            exchange.detail = response.redirect
          } else {
            exchange.outcome = 'ok'
            exchange.detail = Object.keys(response.entries ?? {})
          }
          changed()
        },
        (error: unknown) => {
          exchange.ended = now()
          exchange.outcome = 'error'
          exchange.detail = error instanceof Error ? error.message : error
          changed()
        },
      )
    },
    begin(kind, label, token) {
      const exchange: Exchange = {
        kind,
        label,
        started: now(),
        ended: undefined,
        outcome: 'pending',
        status: undefined,
        detail: undefined,
      }
      record.open.set(token, exchange)
      add(exchange)
    },
    status(token, status) {
      const exchange = record.open.get(token)
      if (!exchange) return
      exchange.status = status
      changed()
    },
    end(token, outcome, detail) {
      const exchange = record.open.get(token)
      if (!exchange) return
      record.open.delete(token)
      exchange.ended = now()
      exchange.outcome = outcome
      if (detail !== undefined) exchange.detail = detail
      changed()
    },
    island(id, root) {
      record.mode = 'islands'
      record.url = typeof location === 'undefined' ? undefined : location.href
      record.islands.push({ id, root, started: now() })
      changed()
    },
    replayed(count) {
      record.replayed = (record.replayed ?? 0) + count
      changed()
    },
  }
  holder[key] = api
  reporter.instance(record)
  return api
}

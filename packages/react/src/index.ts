import {
  batch,
  createContext as createBenosContext,
  createRoot as createBenosRoot,
  effect,
  getContext,
  onCleanup,
  signal,
  untrack,
} from '@benosjs/core'
import type { Context, Signal } from '@benosjs/core'
import { createInternalOwner, runWithOwner } from '@benosjs/core/internal'
import type { InternalOwner } from '@benosjs/core/internal'
import { jsx, render } from '@benosjs/dom'
import type { Child, Component, JSX } from '@benosjs/dom'
import { prepareInternalStage } from '@benosjs/dom/internal'
import {
  Fragment as ReactFragment,
  createContext as createReactContext,
  createElement,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type {
  ComponentType,
  Context as ReactContext,
  FunctionComponent,
  ReactNode,
  ReactPortal,
} from 'react'
import { createPortal } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'

/** Pairs a Benos context with a React context for {@link fromReact} and {@link toReact}. */
export interface ContextBridge<T> {
  readonly benos: Context<T>
  readonly react: ReactContext<T>
}

export interface BridgeOptions {
  /** Tag of the `display: contents` host element. */
  readonly as?: string
  /** Contexts to carry across this boundary. */
  // A bridge's value type is invariant; any bridge may be listed here.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly bridges?: readonly ContextBridge<any>[]
}

/** Props of a React component as a Benos component receives them. */
export type BenosPropsOf<P> = Omit<P, 'children'> &
  ('children' extends keyof P ? { children?: Child } : unknown)

/** Props of a Benos component as a React component receives them. */
export type ReactPropsOf<P> = Omit<P, 'children'> &
  ('children' extends keyof P ? { children?: ReactNode } : unknown)

/**
 * Links a Benos context and a React context so the value provided on one side
 * is provided on the other when a tree crosses a bridge boundary.
 */
export function bridgeContext<T>(
  benos: Context<T>,
  react: ReactContext<T>,
): ContextBridge<T> {
  return { benos, react }
}

interface PortalHost {
  set(key: string, node: ReactPortal | null): void
}

// Set by toReact for the Benos tree it mounts: React islands inside that tree
// render as portals of the enclosing React tree instead of separate roots.
const PortalHostContext = createBenosContext<PortalHost | null>(null)
// Set by fromReact for the React tree it renders: Benos islands inside that
// tree mount under the Benos owner where the React component was written.
const OwnerContext = createReactContext<InternalOwner | null>(null)

let nextKey = 0
const portalKey = (): string => `benos-react-${nextKey++}`
// Counts toReact mounts and disposals in progress: React forbids unmounting a
// root synchronously while it is committing, so those unmounts wait a microtask.
let reactCommitDepth = 0

function snapshotProps(
  props: object,
  skipChildren: boolean,
): Record<PropertyKey, unknown> {
  const result: Record<PropertyKey, unknown> = {}
  for (const key of Object.keys(props))
    if (!skipChildren || key !== 'children')
      result[key] = (props as Record<string, unknown>)[key]
  return result
}

function provideReact(
  element: ReactNode,
  owner: InternalOwner,
  values: ReadonlyArray<readonly [ReactContext<unknown>, unknown]>,
): ReactNode {
  let result: ReactNode = createElement(
    OwnerContext.Provider,
    { value: owner },
    element,
  )
  for (let index = values.length - 1; index >= 0; index--) {
    const [context, value] = values[index] as readonly [
      ReactContext<unknown>,
      unknown,
    ]
    result = createElement(context.Provider, { value }, result)
  }
  return result
}

interface BenosSlotProps {
  readonly owner: InternalOwner
  readonly render: () => Child
}

// A portal host whose portals render where the calling React component is.
function usePortalHost(): {
  host: PortalHost
  portals: ReadonlyMap<string, ReactPortal>
} {
  const [portals, setPortals] = useState<ReadonlyMap<string, ReactPortal>>(
    () => new Map(),
  )
  const host = useRef<PortalHost | null>(null)
  host.current ??= {
    set(key, node) {
      setPortals((previous) => {
        if (!node && !previous.has(key)) return previous
        const next = new Map(previous)
        if (node) next.set(key, node)
        else next.delete(key)
        return next
      })
    },
  }
  return { host: host.current, portals }
}

// Mounts Benos children inside a React tree, under the owner of the place the
// children were written. React islands among those children render as portals
// here, inside the React component that received the children, so they see
// its React context.
function BenosSlot({ owner, render: renderChild }: BenosSlotProps): ReactNode {
  const ref = useRef<HTMLElement>(null)
  const { host: portalHost, portals } = usePortalHost()
  useLayoutEffect(() => {
    const host = ref.current
    if (!host) return
    const content = (): JSX.Element =>
      jsx(PortalHostContext.Provider as Component, {
        value: portalHost,
        children: renderChild,
      })
    let stage: ReturnType<typeof prepareInternalStage>
    try {
      stage = runWithOwner(owner, () => prepareInternalStage(content, host))
    } catch (error) {
      if (error instanceof Error && error.message === 'Owner is disposed')
        return
      throw error
    }
    stage.commit(null)
    return () => {
      reactCommitDepth++
      try {
        stage.dispose()
      } finally {
        reactCommitDepth--
      }
    }
  }, [owner, renderChild, portalHost])
  return createElement(
    ReactFragment,
    null,
    createElement('benos-slot', { ref, style: { display: 'contents' } }),
    ...portals.values(),
  )
}

/**
 * Wraps a React component as a Benos component. Props are read by one Benos
 * effect, so a signal read by any prop re-renders the React component with the
 * new props. Benos children mount under the Benos owner of the call site.
 */
export function fromReact<P extends object>(
  component: ComponentType<P>,
  options: BridgeOptions = {},
): (props: Readonly<BenosPropsOf<P>>) => JSX.Element {
  const tag = options.as ?? 'benos-react'
  const bridges = (options.bridges ?? []) as readonly ContextBridge<unknown>[]
  return function ReactIsland(props: Readonly<BenosPropsOf<P>>): JSX.Element {
    const portalHost = getContext(PortalHostContext)
    const bridged = bridges.map(
      (bridge) => [bridge.react, getContext(bridge.benos)] as const,
    )
    const owner = createInternalOwner('branch')
    const hasChildren = Object.prototype.hasOwnProperty.call(props, 'children')
    const slot = hasChildren
      ? createElement(BenosSlot, {
          owner,
          render: () => (props as { children?: Child }).children,
        })
      : undefined
    return jsx(tag, {
      style: 'display: contents',
      ref(host: Element) {
        const key = portalKey()
        let root: Root | undefined
        effect(() => {
          const next = snapshotProps(props, true)
          if (slot) next.children = slot
          const element = provideReact(
            createElement(component as ComponentType<object>, next),
            owner,
            bridged,
          )
          if (portalHost) portalHost.set(key, createPortal(element, host, key))
          else (root ??= createRoot(host)).render(element)
        })
        onCleanup(() => {
          if (portalHost) portalHost.set(key, null)
          else if (root) {
            const unmounting = root
            if (reactCommitDepth > 0) queueMicrotask(() => unmounting.unmount())
            else unmounting.unmount()
          }
        })
      },
    })
  }
}

interface ReactSlotProps {
  readonly node: ReactNode
}

// Renders React children passed through a Benos component as a portal of the
// enclosing React tree, so they keep its context and state.
function ReactSlot(props: ReactSlotProps): Child {
  const portalHost = getContext(PortalHostContext)
  const owner = createInternalOwner('branch')
  return jsx('react-slot', {
    style: 'display: contents',
    ref(host: Element) {
      if (!portalHost) return
      const key = portalKey()
      effect(() => {
        const node = props.node
        portalHost.set(
          key,
          createPortal(
            createElement(OwnerContext.Provider, { value: owner }, node),
            host,
            key,
          ),
        )
      })
      onCleanup(() => portalHost.set(key, null))
    },
  })
}

interface PropsState {
  readonly props: object
  write(next: object): void
}

function createPropsState(): PropsState {
  const signals = new Map<string, Signal<unknown>>()
  const props: Record<string, unknown> = {}
  const ensure = (key: string): Signal<unknown> => {
    const existing = signals.get(key)
    if (existing) return existing
    const created = signal<unknown>(undefined)
    signals.set(key, created)
    Object.defineProperty(props, key, {
      configurable: true,
      enumerable: true,
      get:
        key === 'children'
          ? (): Child => {
              const node = created()
              if (node === null || node === undefined || node === false)
                return undefined
              return jsx(ReactSlot as unknown as Component, {
                get node() {
                  return created()
                },
              })
            }
          : () => created(),
    })
    return created
  }
  return {
    props,
    write(next) {
      batch(() => {
        const seen = new Set<string>()
        for (const key of Object.keys(next)) {
          seen.add(key)
          ensure(key).set((next as Record<string, unknown>)[key])
        }
        for (const [key, value] of signals)
          if (!seen.has(key)) value.set(undefined)
      })
    },
  }
}

/**
 * Wraps a Benos component as a React component. The Benos component runs once
 * per React mount; each React render writes changed props to per-prop
 * signals. React children render as portals of the enclosing React tree.
 */
export function toReact<P extends object>(
  component: Component<P>,
  options: BridgeOptions = {},
): FunctionComponent<ReactPropsOf<P>> {
  const tag = options.as ?? 'benos-root'
  const bridges = (options.bridges ?? []) as readonly ContextBridge<unknown>[]
  function BenosIsland(props: ReactPropsOf<P>): ReactNode {
    const ref = useRef<HTMLElement>(null)
    const outerOwner = useContext(OwnerContext)
    const bridged = bridges.map((bridge) => useContext(bridge.react))
    const { host: portalHost, portals } = usePortalHost()
    const state = useRef<PropsState | null>(null)
    state.current ??= createPropsState()
    useLayoutEffect(() => {
      state.current?.write(props)
    })
    useLayoutEffect(() => {
      const target = ref.current
      const propsState = state.current
      if (!target || !propsState) return
      const app = (): JSX.Element => {
        let content = (): Child =>
          jsx(component as Component, propsState.props as never)
        for (let index = bridges.length - 1; index >= 0; index--) {
          const inner = content
          const bridge = bridges[index] as ContextBridge<unknown>
          const value = bridged[index]
          content = () =>
            jsx(bridge.benos.Provider as Component, {
              value,
              children: inner,
            })
        }
        return jsx(PortalHostContext.Provider as Component, {
          value: portalHost,
          children: content,
        })
      }
      reactCommitDepth++
      let dispose: () => void
      try {
        if (outerOwner) {
          let stage: ReturnType<typeof prepareInternalStage>
          try {
            stage = runWithOwner(outerOwner, () =>
              prepareInternalStage(app, target),
            )
          } catch (error) {
            // The enclosing Benos island is already gone.
            if (error instanceof Error && error.message === 'Owner is disposed')
              return
            throw error
          }
          stage.commit(null)
          dispose = stage.dispose
        } else dispose = render(app, target)
      } finally {
        reactCommitDepth--
      }
      return () => {
        reactCommitDepth++
        try {
          dispose()
        } finally {
          reactCommitDepth--
        }
      }
      // The bridged values are the remount keys; the other inputs are stable.
    }, [outerOwner, ...bridged])
    return createElement(
      ReactFragment,
      null,
      createElement(tag, { ref, style: { display: 'contents' } }),
      ...portals.values(),
    )
  }
  return BenosIsland
}

/**
 * Subscribes a React component to a Benos signal or computed and returns its
 * current value.
 */
export function useSignal<T>(read: () => T): T {
  const subscribe = useCallback(
    (notify: () => void) =>
      createBenosRoot((dispose) => {
        effect(() => {
          read()
          notify()
        })
        return dispose
      }),
    [read],
  )
  const snapshot = (): T => untrack(read)
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

import { signal, type Signal } from '@benosjs/core'
import { dynamicChild, jsx, type Child } from '@benosjs/dom'

/** The part of Vite's `import.meta.hot` this runtime uses. */
export interface HotContext {
  data: Record<string, unknown>
}

type Component<P> = (props: P) => Child
interface Entry {
  current: Signal<Component<never>>
  proxy: Component<never>
}

/**
 * Returns a stable component for `name` in this module. The first version
 * makes a proxy that renders the current implementation; each later version
 * of the module swaps the implementation, and every mounted instance renders
 * the new one. The component's own local state starts fresh; module-level
 * signals keep theirs (see `hmrState`).
 */
export function hmrComponent<P>(
  hot: HotContext | undefined,
  name: string,
  implementation: Component<P>,
): Component<P> {
  if (!hot) return implementation
  const store = (hot.data.benosComponents ??= {}) as Record<string, Entry>
  const entry = store[name]
  if (entry) {
    entry.current.set(implementation as Component<never>)
    return entry.proxy as Component<P>
  }
  const current = signal(implementation as Component<never>, {
    equals: false,
  })
  const proxy = (props: P): Child =>
    dynamicChild(
      () =>
        jsx(
          current() as unknown as (props: object) => Child,
          props as object,
        ) as Child,
    )
  Object.defineProperty(proxy, 'name', { value: name })
  store[name] = { current, proxy: proxy as Component<never> }
  return proxy
}

/** Keeps a module-level value, such as a signal, across hot updates. */
export function hmrState<T>(
  hot: HotContext | undefined,
  key: string,
  create: () => T,
): T {
  if (!hot) return create()
  const store = (hot.data.benosState ??= {}) as Record<string, T>
  if (!(key in store)) store[key] = create()
  return store[key] as T
}

import { createContext, getContext, signal } from '@benosjs/core'
import type { Signal } from '@benosjs/core'
import { Fragment, jsx, render } from '@benosjs/dom'
import type { Child, Component, JSX } from '@benosjs/dom'

/** How an attribute value is parsed into a property value. */
export type PropType = 'string' | 'number' | 'boolean' | 'json' | 'any'

export interface PropDefinition<T = unknown> {
  /** Attribute parsing; `any` props are property-only. Default `string`. */
  readonly type?: PropType
  /** Attribute name, or `false` for a property-only prop. Default: kebab-case of the prop name. */
  readonly attribute?: string | false
  /** Write property changes back to the attribute. */
  readonly reflect?: boolean
  /** Value while neither the property nor the attribute is set. */
  readonly default?: T
}

export type PropDefinitions<P> = {
  readonly [K in keyof P]?: PropDefinition<P[K]>
}

export interface ElementOptions<P> {
  /** The component's props exposed as element properties and attributes. */
  readonly props?: PropDefinitions<P>
  /** Render into a shadow root (default, open) or into the element itself. */
  readonly shadow?: boolean | ShadowRootInit
  /** CSS added as `<style>` elements before the component's output. */
  readonly styles?: string | readonly string[]
}

/** An instance of an element made by {@link defineElement}. */
export type BenosElement<P> = HTMLElement & Omit<P, 'children'>

export interface BenosElementConstructor<P> {
  new (): BenosElement<P>
  readonly prototype: BenosElement<P>
  readonly observedAttributes: readonly string[]
}

const HostContext = createContext<HTMLElement | null>(null)

/** The custom element hosting the current component. */
export function getElementHost(): HTMLElement {
  const host = getContext(HostContext)
  if (!host)
    throw new Error('getElementHost requires a component of defineElement')
  return host
}

const kebab = (name: string): string =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

function parseAttribute(
  value: string | null,
  definition: PropDefinition,
): unknown {
  switch (definition.type ?? 'string') {
    case 'boolean':
      return value !== null
    case 'number':
      return value === null ? (definition.default ?? null) : Number(value)
    case 'json':
      return value === null
        ? (definition.default ?? null)
        : (JSON.parse(value) as unknown)
    default:
      return value === null ? (definition.default ?? null) : value
  }
}

function serializeAttribute(
  value: unknown,
  definition: PropDefinition,
): string | null {
  if (value === null || value === undefined) return null
  switch (definition.type ?? 'string') {
    case 'boolean':
      return value ? '' : null
    case 'json':
      return JSON.stringify(value)
    default:
      return String(value)
  }
}

interface PropEntry {
  readonly key: string
  readonly definition: PropDefinition
  readonly attribute: string | null
}

/**
 * Registers a Benos component as a custom element. Each declared prop is a
 * signal behind an element property (and attribute), so a write updates the
 * component's bindings in place. The component mounts on connection and is
 * disposed when the element stays disconnected past the current task.
 */
export function defineElement<P extends object>(
  name: string,
  component: Component<P>,
  options: ElementOptions<P> = {},
): BenosElementConstructor<P> {
  if (
    typeof HTMLElement === 'undefined' ||
    typeof customElements === 'undefined'
  )
    throw new Error('defineElement needs a browser DOM')
  const entries: PropEntry[] = Object.entries(
    (options.props ?? {}) as Record<string, PropDefinition>,
  ).map(([key, definition]) => ({
    key,
    definition,
    attribute:
      definition.attribute === false || definition.type === 'any'
        ? null
        : (definition.attribute ?? kebab(key)).toLowerCase(),
  }))
  const byAttribute = new Map<string, PropEntry>()
  for (const entry of entries)
    if (entry.attribute) byAttribute.set(entry.attribute, entry)
  const shadowInit: ShadowRootInit | null =
    options.shadow === false
      ? null
      : options.shadow === true || options.shadow === undefined
        ? { mode: 'open' }
        : options.shadow
  const styles =
    typeof options.styles === 'string'
      ? [options.styles]
      : (options.styles ?? [])

  class BenosCustomElement extends HTMLElement {
    static readonly observedAttributes: readonly string[] = [
      ...byAttribute.keys(),
    ]
    readonly #signals = new Map<string, Signal<unknown>>()
    readonly #props: Record<string, unknown> = {}
    readonly #root: ShadowRoot | null
    readonly #pendingReflect = new Set<string>()
    #dispose: (() => void) | null = null
    #disposeQueued = false
    #reflecting = false

    constructor() {
      super()
      for (const { key, definition } of entries) {
        const value = signal<unknown>(definition.default ?? null)
        this.#signals.set(key, value)
        Object.defineProperty(this.#props, key, {
          enumerable: true,
          get: () => value(),
        })
      }
      if (shadowInit)
        Object.defineProperty(this.#props, 'children', {
          enumerable: true,
          get: () => jsx('slot', {}),
        })
      this.#root = shadowInit
        ? (this.shadowRoot ?? this.attachShadow(shadowInit))
        : null
      // A property set before the definition was registered shadows the
      // accessor; move it behind the accessor (the "upgrade" pattern).
      for (const { key, definition } of entries) {
        if (!Object.prototype.hasOwnProperty.call(this, key)) continue
        const value = (this as unknown as Record<string, unknown>)[key]
        Reflect.deleteProperty(this, key)
        this.#signals.get(key)?.set(value)
        if (definition.reflect) this.#pendingReflect.add(key)
      }
    }

    connectedCallback(): void {
      for (const key of this.#pendingReflect) this.#reflect(key)
      this.#pendingReflect.clear()
      this.#disposeQueued = false
      if (this.#dispose) return
      const props = this.#props as unknown as P
      const app = (): JSX.Element =>
        jsx(Fragment as unknown as Component, {
          children: [
            ...styles.map((css) => jsx('style', { children: css })),
            jsx(HostContext.Provider as Component, {
              value: this,
              children: (): Child =>
                jsx(component as Component, props as never),
            }),
          ],
        })
      this.#dispose = render(app, this.#root ?? this)
    }

    disconnectedCallback(): void {
      this.#disposeQueued = true
      queueMicrotask(() => {
        if (!this.#disposeQueued || this.isConnected) return
        this.#disposeQueued = false
        const dispose = this.#dispose
        this.#dispose = null
        dispose?.()
      })
    }

    attributeChangedCallback(
      attribute: string,
      _previous: string | null,
      value: string | null,
    ): void {
      if (this.#reflecting) return
      const entry = byAttribute.get(attribute)
      if (entry)
        this.#signals
          .get(entry.key)
          ?.set(parseAttribute(value, entry.definition))
    }

    static {
      for (const { key, definition } of entries)
        Object.defineProperty(this.prototype, key, {
          configurable: true,
          enumerable: true,
          get(this: BenosCustomElement): unknown {
            return this.#signals.get(key)?.()
          },
          set(this: BenosCustomElement, value: unknown) {
            this.#signals.get(key)?.set(value)
            if (definition.reflect) this.#reflect(key)
          },
        })
    }

    #reflect(key: string): void {
      const entry = entries.find((candidate) => candidate.key === key)
      if (!entry?.attribute) return
      const next = serializeAttribute(
        this.#signals.get(key)?.(),
        entry.definition,
      )
      this.#reflecting = true
      try {
        if (next === null) this.removeAttribute(entry.attribute)
        else this.setAttribute(entry.attribute, next)
      } finally {
        this.#reflecting = false
      }
    }
  }

  customElements.define(name, BenosCustomElement)
  return BenosCustomElement as unknown as BenosElementConstructor<P>
}

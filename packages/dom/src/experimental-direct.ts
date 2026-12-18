import { jsx, type Child } from '@benosjs/dom'

export type DirectNamespace = 'html' | 'svg' | 'mathml'

export interface DirectAttributeDefinition {
  readonly path: readonly number[]
  readonly name: string
  readonly namespace: DirectNamespace
  readonly value: unknown
}

export interface DirectBindingDefinition {
  readonly kind: 'attribute' | 'child' | 'event'
  readonly path: readonly number[]
  readonly namespace: DirectNamespace
  readonly name?: string
  readonly capture?: boolean
  readonly get: (values: readonly unknown[]) => unknown
  /** Development output only: where the binding is written, for the devtools. */
  readonly loc?: string
}

export interface DirectTemplateDefinition {
  readonly id: string
  readonly html: string
  readonly attributes: readonly DirectAttributeDefinition[]
  readonly bindings: readonly DirectBindingDefinition[]
}

export interface DirectTemplateDescriptor {
  readonly kind: 'direct-template'
  readonly definition: DirectTemplateDefinition
  readonly values: readonly unknown[]
}

type CompactDirectTemplateDefinition = readonly [
  string,
  string,
  readonly (readonly [readonly number[], string, DirectNamespace, unknown])[],
  readonly (readonly [
    DirectBindingDefinition['kind'],
    readonly number[],
    DirectNamespace,
    string | null,
    boolean,
    DirectBindingDefinition['get'],
  ])[],
]

export function directTemplateDefinition(
  value: DirectTemplateDefinition | CompactDirectTemplateDefinition,
): DirectTemplateDefinition {
  if (!Array.isArray(value)) return value as DirectTemplateDefinition
  const [id, html, attributes, bindings] =
    value as CompactDirectTemplateDefinition
  return {
    id,
    html,
    attributes: attributes.map(([path, name, namespace, attributeValue]) => ({
      path,
      name,
      namespace,
      value: attributeValue,
    })),
    bindings: bindings.map(([kind, path, namespace, name, capture, get]) => ({
      kind,
      path,
      namespace,
      ...(name === null ? {} : { name }),
      ...(capture ? { capture } : {}),
      get,
    })),
  }
}

export function directTemplate(
  definition: DirectTemplateDefinition,
  values: readonly unknown[],
): DirectTemplateDescriptor {
  return { kind: 'direct-template', definition, values }
}

/**
 * A component call the compiler wrote: its props are an object literal that
 * nothing else holds, so the descriptor takes it as is instead of copying it,
 * which is what `jsx` does for props it cannot vouch for. Anything that is not
 * a plain component call (a string tag behind a capitalized name, a key) goes
 * through `jsx` unchanged.
 */
export function componentCall(
  type: unknown,
  props: Record<PropertyKey, unknown>,
  key?: unknown,
): Child {
  return typeof type === 'function' && key === undefined
    ? ({ kind: 'component', component: type, props } as unknown as Child)
    : jsx(type as Parameters<typeof jsx>[0], props, key)
}

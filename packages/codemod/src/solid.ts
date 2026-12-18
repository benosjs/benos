import type { NodePath } from '@babel/traverse'
import * as t from '@babel/types'
import {
  ImportSet,
  TodoLog,
  accessorParameter,
  attribute,
  attributeExpression,
  benosEventName,
  bindingReferences,
  findComponents,
  finish,
  flagPackageComponents,
  jsxName,
  parseSource,
  rewriteSetter,
  traverse,
} from './shared.js'
import type { TransformOptions, TransformResult } from './shared.js'

const CORE = '@benosjs/core'
const DOM = '@benosjs/dom'
const ASYNC = '@benosjs/async'

export interface SolidOptions extends TransformOptions {
  /** Solid major version; detected from the file when omitted. */
  readonly solidVersion?: 1 | 2
}

const SOLID_MODULES = new Set([
  'solid-js',
  'solid-js/web',
  '@solidjs/web',
  'solid-js/store',
])

// Solid export → Benos module and export. Special cases are handled in code.
const DIRECT: Record<string, readonly [string, string]> = {
  onMount: [CORE, 'onMount'],
  onSettled: [CORE, 'onMount'],
  onCleanup: [CORE, 'onCleanup'],
  createContext: [CORE, 'createContext'],
  useContext: [CORE, 'getContext'],
  createRoot: [CORE, 'createRoot'],
  batch: [CORE, 'batch'],
  untrack: [CORE, 'untrack'],
  createUniqueId: [CORE, 'createUniqueId'],
  mergeProps: [DOM, 'mergeProps'],
  splitProps: [DOM, 'splitProps'],
  children: [DOM, 'children'],
  Show: [DOM, 'Show'],
  For: [DOM, 'For'],
  Switch: [DOM, 'Switch'],
  Match: [DOM, 'Match'],
  ErrorBoundary: [DOM, 'ErrorBoundary'],
  Errored: [DOM, 'ErrorBoundary'],
  Dynamic: [DOM, 'Dynamic'],
  Portal: [DOM, 'Portal'],
  render: [DOM, 'render'],
  Suspense: [ASYNC, 'Suspense'],
}

const HINTS: Record<string, string> = {
  createStore:
    'createStore: Benos has no store; use signals, or an object whose fields are signals',
  produce: 'produce (solid-js/store): update the signals directly',
  reconcile: 'reconcile (solid-js/store): set the signal to the new value',
  unwrap: 'unwrap (solid-js/store): read the signals',
  createMutable: 'createMutable: use signals',
  createResource:
    'createResource: use resource(source, fetcher) from @benosjs/async',
  lazy: 'lazy: use a dynamic import with resource() from @benosjs/async, or the router’s lazy route',
  Index:
    '<Index>: use <For> (items are keyed by identity in Benos, not by index)',
  on: 'on(): read the dependencies inside effect() and untrack the rest',
  createSelector:
    'createSelector: use a computed per item, or compare inside the binding',
  getOwner: 'getOwner/runWithOwner are private in Benos',
  runWithOwner: 'getOwner/runWithOwner are private in Benos',
  createDeferred: 'createDeferred has no Benos equivalent',
  startTransition: 'startTransition: use transition() from @benosjs/async',
  useTransition: 'useTransition: use transition() from @benosjs/async',
  isServer: 'isServer: check typeof window, or render with @benosjs/server',
  hydrate:
    'hydrate: use hydrate from @benosjs/dom/hydrate with @benosjs/server output',
  renderToString: 'renderToString: use renderToString from @benosjs/server',
  SuspenseList: 'SuspenseList has no Benos equivalent',
  Loading: '<Loading>: use <Suspense> from @benosjs/async',
  createOptimistic: 'createOptimistic: use a mutation from @benosjs/query',
  action: 'action: use a mutation from @benosjs/query',
  flush: 'flush: Benos flushes synchronously after a batch',
}

interface SolidImports {
  readonly named: Map<string, string>
  readonly declarations: NodePath<t.ImportDeclaration>[]
  readonly others: NodePath<t.ImportDeclaration>[]
}

function collect(program: NodePath<t.Program>): SolidImports {
  const named = new Map<string, string>()
  const declarations: NodePath<t.ImportDeclaration>[] = []
  const others: NodePath<t.ImportDeclaration>[] = []
  for (const statement of program.get('body')) {
    if (!statement.isImportDeclaration()) continue
    const source = statement.node.source.value
    if (SOLID_MODULES.has(source)) {
      declarations.push(statement)
      for (const specifier of statement.node.specifiers)
        if (t.isImportSpecifier(specifier))
          named.set(
            specifier.local.name,
            t.isIdentifier(specifier.imported)
              ? specifier.imported.name
              : specifier.imported.value,
          )
    } else if (/^@solidjs\/|^solid-/.test(source)) others.push(statement)
  }
  return { named, declarations, others }
}

function solidName(
  node: t.Node,
  imports: SolidImports,
  scope: NodePath['scope'],
): string | null {
  if (!t.isIdentifier(node) && !t.isJSXIdentifier(node)) return null
  const imported = imports.named.get(node.name)
  if (!imported) return null
  return scope.getBinding(node.name)?.kind === 'module' ? imported : null
}

function returnsValue(fn: t.Function): boolean {
  if (!t.isBlockStatement(fn.body)) return true
  let found = false
  const visit = (node: t.Node): void => {
    if (found) return
    if (t.isReturnStatement(node) && node.argument) {
      found = true
      return
    }
    if (t.isFunction(node)) return
    for (const key of t.VISITOR_KEYS[node.type] ?? []) {
      const child = (node as unknown as Record<string, unknown>)[key]
      if (Array.isArray(child))
        for (const item of child) {
          if (item && typeof item === 'object' && 'type' in item)
            visit(item as t.Node)
        }
      else if (child && typeof child === 'object' && 'type' in child)
        visit(child as t.Node)
    }
  }
  for (const statement of fn.body.body) visit(statement)
  return found
}

function root0(ast: t.File): NodePath<t.Program> {
  let program: NodePath<t.Program> | undefined
  traverse(ast, {
    Program(path) {
      program = path
      path.stop()
    },
  })
  if (!program) throw new Error('No program')
  return program
}

export function transformSolid(
  source: string,
  options: SolidOptions = {},
): TransformResult {
  const ast = parseSource(source, options.filename)
  let program: NodePath<t.Program> | undefined
  traverse(ast, {
    Program(path) {
      program = path
      path.stop()
    },
  })
  if (!program) throw new Error('No program')
  const solid = collect(program)
  const { components } = findComponents(program)
  const log = new TodoLog(components)
  // Some Solid setups auto-import Show, For, A and friends: find unbound JSX tags.
  const unbound: NodePath<t.JSXIdentifier>[] = []
  root0(ast).traverse({
    JSXOpeningElement(path) {
      const name = path.node.name
      if (
        t.isJSXIdentifier(name) &&
        /^[A-Z]/.test(name.name) &&
        !path.scope.hasBinding(name.name)
      )
        unbound.push(path.get('name') as NodePath<t.JSXIdentifier>)
    },
  })
  if (!solid.declarations.length && !solid.others.length && !unbound.length)
    return finish(ast, source, components, log, false)
  const version =
    options.solidVersion ??
    (solid.declarations.some(
      (declaration) => declaration.node.source.value === '@solidjs/web',
    )
      ? 2
      : 1)
  const imports = new ImportSet()
  const root = program

  // Signals: const [value, setValue] = createSignal(initial)
  root.traverse({
    VariableDeclarator(path) {
      const init = path.get('init')
      if (!init.isCallExpression()) return
      const name = solidName(init.node.callee, solid, path.scope)
      if (name !== 'createSignal') return
      const id = path.node.id
      if (
        !t.isArrayPattern(id) ||
        !t.isIdentifier(id.elements[0]) ||
        (id.elements[1] && !t.isIdentifier(id.elements[1]))
      ) {
        log.add(
          path,
          'createSignal result is not destructured as [value, setValue]',
        )
        return
      }
      const value = (id.elements[0] as t.Identifier).name
      const setter = (id.elements[1] as t.Identifier | undefined)?.name
      if (setter)
        for (const reference of bindingReferences(path.scope, setter))
          rewriteSetter(reference, value)
      path.get('id').replaceWith(t.identifier(value))
      const args = init.node.arguments.length
        ? init.node.arguments
        : [t.identifier('undefined')]
      init.replaceWith(
        t.callExpression(t.identifier(imports.need(CORE, 'signal')), args),
      )
    },
  })

  root.traverse({
    CallExpression(path) {
      const name = solidName(path.node.callee, solid, path.scope)
      if (!name) return
      const [first, second] = path.node.arguments
      const isFn = (
        node: t.Node | undefined,
      ): node is t.ArrowFunctionExpression | t.FunctionExpression =>
        t.isArrowFunctionExpression(node) || t.isFunctionExpression(node)
      if (name === 'createMemo') {
        if (isFn(first) && first.params.length === 0) {
          path.node.callee = t.identifier(imports.need(CORE, 'computed'))
          path.node.arguments = [first]
        } else
          log.add(
            path,
            'createMemo with a previous value: keep the previous value in a variable',
          )
      } else if (
        name === 'createEffect' ||
        name === 'createRenderEffect' ||
        name === 'createComputed'
      ) {
        if (first && t.isExpression(first) && isFn(second) && version === 2) {
          if (returnsValue(second)) {
            log.add(
              path,
              'effect cleanup returned from the apply function: register it with onCleanup',
            )
            return
          }
          // Solid 2: createEffect(compute, apply)
          const value = path.scope.generateUid('value').replace(/^_/, '')
          const compute = !isFn(first)
            ? t.callExpression(first, [])
            : t.isExpression(first.body) && first.params.length === 0
              ? first.body
              : t.callExpression(first, [])
          path.replaceWith(
            t.callExpression(t.identifier(imports.need(CORE, 'effect')), [
              t.arrowFunctionExpression(
                [],
                t.blockStatement([
                  t.variableDeclaration('const', [
                    t.variableDeclarator(t.identifier(value), compute),
                  ]),
                  t.expressionStatement(
                    t.callExpression(
                      t.identifier(imports.need(CORE, 'untrack')),
                      [
                        t.arrowFunctionExpression(
                          [],
                          t.callExpression(second, [t.identifier(value)]),
                        ),
                      ],
                    ),
                  ),
                ]),
              ),
            ]),
          )
        } else if (isFn(first) && first.params.length === 0 && !second) {
          path.node.callee = t.identifier(imports.need(CORE, 'effect'))
        } else
          log.add(
            path,
            'effect with a previous value or an initial value: keep the previous value in a variable',
          )
      } else if (name === 'omit' && first && t.isExpression(first)) {
        // Solid 2 omit(props, ...keys) is the rest of splitProps.
        const keys = path.node.arguments.slice(1)
        if (keys.every((key) => t.isStringLiteral(key)))
          path.replaceWith(
            t.memberExpression(
              t.callExpression(t.identifier(imports.need(DOM, 'splitProps')), [
                first,
                t.arrayExpression(keys as t.StringLiteral[]),
              ]),
              t.numericLiteral(1),
              true,
            ),
          )
        else
          log.add(
            path,
            'omit with computed keys: use splitProps(props, [...keys])[1]',
          )
      } else if (DIRECT[name]) {
        const [module, exported] = DIRECT[name] as readonly [string, string]
        path.node.callee = t.identifier(imports.need(module, exported))
      }
    },
  })

  // JSX: control flow, refs, and Solid-only attributes.
  root.traverse({
    JSXElement(path) {
      const opening = path.node.openingElement
      const name =
        solidName(opening.name, solid, path.scope) ??
        (t.isJSXIdentifier(opening.name) &&
        !path.scope.hasBinding(opening.name.name) &&
        DIRECT[opening.name.name]
          ? opening.name.name
          : null)
      const children = path.node.children.filter(
        (child) => !t.isJSXText(child) || child.value.trim(),
      )
      const callback =
        children.length === 1 && t.isJSXExpressionContainer(children[0])
          ? children[0].expression
          : null
      const callbackPath = (): NodePath<
        t.ArrowFunctionExpression | t.FunctionExpression
      > | null => {
        const index = path.node.children.indexOf(
          children[0] as t.JSXExpressionContainer,
        )
        const container = path.get('children')[index]
        const expression = container?.get('expression') as NodePath | undefined
        return expression?.isArrowFunctionExpression() ||
          expression?.isFunctionExpression()
          ? expression
          : null
      }
      if (name === 'For') {
        if (version === 1) {
          const fn = callbackPath()
          if (fn && !accessorParameter(fn, 0, 'item'))
            log.add(
              path,
              'list item parameter shape: <For> passes an accessor, item()',
            )
        } else {
          const keyed = attribute(opening, 'keyed')
          if (keyed) {
            const value = attributeExpression(keyed.value)
            if (
              value &&
              (t.isArrowFunctionExpression(value) ||
                t.isFunctionExpression(value) ||
                t.isIdentifier(value))
            )
              keyed.name = t.jsxIdentifier('by')
            else if (t.isBooleanLiteral(value) && !value.value)
              log.add(
                path,
                '<For keyed={false}> keys by index; Benos keys by identity or by={...}',
              )
            else
              opening.attributes = opening.attributes.filter(
                (item) => item !== keyed,
              )
          }
        }
      } else if (name === 'Show') {
        const keyed = attribute(opening, 'keyed')
        if (keyed) {
          opening.attributes = opening.attributes.filter(
            (item) => item !== keyed,
          )
          const fn = callbackPath()
          if (fn && callback && !accessorParameter(fn, 0, 'value'))
            log.add(
              path,
              '<Show keyed> child parameter: Benos passes an accessor, value()',
            )
        }
      }
    },
    JSXAttribute(path) {
      const name = path.node.name
      if (t.isJSXNamespacedName(name)) {
        const namespace = name.namespace.name
        if (namespace === 'on') return
        log.add(path, `${namespace}:${name.name.name} has no Benos equivalent`)
        return
      }
      const opening = path.parentPath as NodePath<t.JSXOpeningElement>
      const intrinsic = /^[a-z]/.test(jsxName(opening.node.name))
      if (name.name === 'class' && intrinsic) {
        const value = attributeExpression(path.node.value)
        if (
          t.isArrayExpression(value) &&
          value.elements.every((item) => t.isExpression(item))
        ) {
          path.node.value = t.jsxExpressionContainer(
            t.callExpression(
              t.memberExpression(
                t.callExpression(
                  t.memberExpression(value, t.identifier('filter')),
                  [t.identifier('Boolean')],
                ),
                t.identifier('join'),
              ),
              [t.stringLiteral(' ')],
            ),
          )
        } else if (t.isArrayExpression(value) || t.isObjectExpression(value))
          log.add(
            path,
            'class with an object or spread: build the class string',
          )
        return
      }
      if (name.name === 'textContent' && intrinsic) {
        const element = opening.parentPath as NodePath<t.JSXElement>
        const value = attributeExpression(path.node.value)
        if (
          value &&
          !element.node.children.some(
            (child) => !t.isJSXText(child) || child.value.trim(),
          )
        ) {
          element.node.children = [t.jsxExpressionContainer(value)]
          if (opening.node.selfClosing) {
            opening.node.selfClosing = false
            element.node.closingElement = t.jsxClosingElement(
              t.cloneNode(opening.node.name),
            )
          }
          path.remove()
        } else log.add(path, 'textContent: render the text as a child')
      } else if (name.name === 'classList') {
        const value = attributeExpression(path.node.value)
        const entries = t.isObjectExpression(value) ? value.properties : null
        const parts: t.Expression[] = []
        const existing = attribute(opening.node, 'class')
        const existingValue = existing
          ? attributeExpression(existing.value)
          : null
        if (existingValue) parts.push(existingValue)
        let supported =
          Boolean(entries) && (!existing || Boolean(existingValue))
        for (const entry of entries ?? []) {
          const key =
            t.isObjectProperty(entry) && !entry.computed
              ? t.isIdentifier(entry.key)
                ? entry.key.name
                : t.isStringLiteral(entry.key)
                  ? entry.key.value
                  : null
              : null
          if (
            !key ||
            !t.isObjectProperty(entry) ||
            !t.isExpression(entry.value)
          ) {
            supported = false
            break
          }
          parts.push(
            t.logicalExpression('&&', entry.value, t.stringLiteral(key)),
          )
        }
        if (!supported) {
          log.add(
            path,
            'classList: build the class string, e.g. class={[a() && "a", b() && "b"].filter(Boolean).join(" ")}',
          )
          return
        }
        const joined = t.callExpression(
          t.memberExpression(
            t.callExpression(
              t.memberExpression(
                t.arrayExpression(parts),
                t.identifier('filter'),
              ),
              [t.identifier('Boolean')],
            ),
            t.identifier('join'),
          ),
          [t.stringLiteral(' ')],
        )
        if (existing)
          opening.node.attributes = opening.node.attributes.filter(
            (item) => item !== existing,
          )
        path.replaceWith(
          t.jsxAttribute(
            t.jsxIdentifier('class'),
            t.jsxExpressionContainer(joined),
          ),
        )
      } else if (name.name === 'innerHTML')
        log.add(
          path,
          'innerHTML is not supported; render the content as elements',
        )
      else if (name.name === 'ref' && intrinsic) {
        const value = attributeExpression(path.node.value)
        if (t.isIdentifier(value)) {
          const binding = path.scope.getBinding(value.name)
          if (binding && (binding.kind === 'let' || binding.kind === 'var')) {
            const parameter = path.scope
              .generateUid('element')
              .replace(/^_/, '')
            path.node.value = t.jsxExpressionContainer(
              t.arrowFunctionExpression(
                [t.identifier(parameter)],
                t.blockStatement([
                  t.expressionStatement(
                    t.assignmentExpression(
                      '=',
                      t.identifier(value.name),
                      t.identifier(parameter),
                    ),
                  ),
                ]),
              ),
            )
          }
        }
      } else if (/^on[A-Z]/.test(name.name)) {
        if (intrinsic) name.name = benosEventName(name.name) ?? name.name
        const value = attributeExpression(path.node.value)
        if (t.isArrayExpression(value)) {
          const [handler, data] = value.elements
          if (
            value.elements.length === 2 &&
            t.isExpression(handler) &&
            t.isExpression(data)
          ) {
            const event = path.scope.generateUid('event').replace(/^_/, '')
            path.node.value = t.jsxExpressionContainer(
              t.arrowFunctionExpression(
                [t.identifier(event)],
                t.callExpression(handler, [data, t.identifier(event)]),
              ),
            )
          } else
            log.add(
              path,
              'bound event handler [handler, data]: use (event) => handler(data, event)',
            )
        }
      }
    },
  })

  // Types
  root.traverse({
    TSTypeReference(path) {
      const typeName = path.node.typeName
      if (!t.isIdentifier(typeName)) {
        if (
          t.isTSQualifiedName(typeName) &&
          t.isIdentifier(typeName.left, { name: 'JSX' }) &&
          solid.named.get('JSX') === 'JSX'
        ) {
          path.node.typeName = t.tsQualifiedName(
            t.identifier(imports.needType(DOM, 'JSX')),
            typeName.right,
          )
        }
        return
      }
      const name = solid.named.get(typeName.name)
      if (!name || path.scope.getBinding(typeName.name)?.kind !== 'module')
        return
      const args = path.node.typeArguments?.params ?? []
      const childType = () =>
        t.tsTypeReference(t.identifier(imports.needType(DOM, 'Child')))
      if (name === 'Component' || name === 'VoidComponent')
        path.replaceWith(
          t.tsTypeReference(
            t.identifier(imports.needType(DOM, 'Component')),
            args.length ? t.tsTypeParameterInstantiation(args) : null,
          ),
        )
      else if (
        name === 'ParentComponent' ||
        name === 'FlowComponent' ||
        name === 'ParentProps'
      ) {
        const children = t.tsTypeLiteral([
          Object.assign(
            t.tsPropertySignature(
              t.identifier('children'),
              t.tsTypeAnnotation(childType()),
            ),
            { optional: true },
          ),
        ])
        const props = t.tsIntersectionType([
          args[0] ?? t.tsTypeLiteral([]),
          children,
        ])
        path.replaceWith(
          name === 'ParentProps'
            ? props
            : t.tsTypeReference(
                t.identifier(imports.needType(DOM, 'Component')),
                t.tsTypeParameterInstantiation([props]),
              ),
        )
      } else if (name === 'Accessor')
        path.replaceWith(
          t.tsTypeReference(
            t.identifier(imports.needType(CORE, 'ReadonlySignal')),
            args.length ? t.tsTypeParameterInstantiation(args) : null,
          ),
        )
      else if (name === 'Setter') {
        const parameter = t.identifier('value')
        parameter.typeAnnotation = t.tsTypeAnnotation(
          args[0] ?? t.tsUnknownKeyword(),
        )
        path.replaceWith(
          t.tsFunctionType(
            null,
            [parameter],
            t.tsTypeAnnotation(t.tsVoidKeyword()),
          ),
        )
      } else if (name === 'JSXElement')
        path.replaceWith(
          t.tsTypeReference(
            t.tsQualifiedName(
              t.identifier(imports.needType(DOM, 'JSX')),
              t.identifier('Element'),
            ),
          ),
        )
      else if (name === 'Context')
        path.replaceWith(
          t.tsTypeReference(
            t.identifier(imports.needType(CORE, 'Context')),
            args.length ? t.tsTypeParameterInstantiation(args) : null,
          ),
        )
      else log.add(path, `Solid type ${name} has no automatic Benos equivalent`)
    },
  })

  for (const tag of unbound) {
    const direct = DIRECT[tag.node.name]
    const element = tag.parentPath?.parentPath
    if (direct && direct[1] !== 'render') {
      const local = imports.need(direct[0], direct[1])
      tag.node.name = local
      if (
        element?.isJSXElement() &&
        element.node.closingElement &&
        t.isJSXIdentifier(element.node.closingElement.name)
      )
        element.node.closingElement.name.name = local
    } else
      log.add(
        tag,
        `<${tag.node.name}> is not imported (an auto-import?): import or port it`,
      )
  }

  // Rename the remaining direct imports and flag the rest.
  root.scope.crawl()
  for (const declaration of solid.declarations) {
    const keep: typeof declaration.node.specifiers = []
    for (const specifier of declaration.node.specifiers) {
      const binding = declaration.scope.getBinding(specifier.local.name)
      const references = binding?.referencePaths ?? []
      if (!references.length) continue
      const imported = t.isImportSpecifier(specifier)
        ? t.isIdentifier(specifier.imported)
          ? specifier.imported.name
          : specifier.imported.value
        : specifier.local.name
      const direct = DIRECT[imported]
      if (direct && t.isImportSpecifier(specifier)) {
        const local = imports.need(direct[0], direct[1])
        for (const reference of references) {
          if (reference.isJSXIdentifier()) {
            reference.node.name = local
            const element = reference.parentPath?.parentPath
            if (
              element?.isJSXElement() &&
              element.node.closingElement &&
              t.isJSXIdentifier(element.node.closingElement.name)
            )
              element.node.closingElement.name.name = local
          } else if (reference.isIdentifier()) reference.node.name = local
        }
        continue
      }
      keep.push(specifier)
      for (const reference of references)
        log.add(
          reference,
          HINTS[imported] ??
            `${imported} from ${declaration.node.source.value} has no automatic Benos equivalent`,
        )
    }
    if (keep.length) declaration.node.specifiers = keep
    else declaration.remove()
  }
  for (const declaration of solid.others) {
    for (const specifier of declaration.node.specifiers) {
      const binding = declaration.scope.getBinding(specifier.local.name)
      for (const reference of binding?.referencePaths ?? [])
        log.add(
          reference,
          `${specifier.local.name} from ${declaration.node.source.value} is Solid-only: port it (routing: @benosjs/router)`,
        )
    }
  }
  flagPackageComponents(
    root,
    log,
    'Solid',
    (source) => SOLID_MODULES.has(source) || /^@solidjs\/|^solid-/.test(source),
  )
  imports.apply(root)
  return finish(ast, source, components, log, true)
}

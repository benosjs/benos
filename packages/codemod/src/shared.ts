import { generate } from '@babel/generator'
import { parse } from '@babel/parser'
import type { ParserPlugin } from '@babel/parser'
import traverseModule from '@babel/traverse'
import type { NodePath, Scope } from '@babel/traverse'
import * as t from '@babel/types'

export const traverse = traverseModule

export interface TransformOptions {
  /** Used to pick the parser plugins (`.ts` has no JSX). */
  readonly filename?: string
}

export interface ComponentReport {
  readonly name: string
  readonly line: number
  /** No TODO was left in the component and no framework API remains in it. */
  readonly clean: boolean
  readonly todos: readonly string[]
}

export interface TransformResult {
  readonly code: string
  /** The source used the framework and was rewritten. */
  readonly changed: boolean
  readonly components: readonly ComponentReport[]
  /** Every TODO left in the file, with its line in the output. */
  readonly todos: readonly { readonly line: number; readonly message: string }[]
}

export const TODO = 'TODO(benos-codemod):'

export function parseSource(source: string, filename = 'input.tsx'): t.File {
  const plugins: ParserPlugin[] = []
  if (/\.[cm]?tsx?$/.test(filename)) plugins.push('typescript')
  if (!/\.[cm]?ts$/.test(filename)) plugins.push('jsx')
  return parse(source, {
    sourceType: 'module',
    plugins,
    errorRecovery: false,
  })
}

export function printFile(ast: t.File, source: string): string {
  return generate(ast, { jsescOption: { minimal: true } }, source).code
}

export const isCapitalized = (name: string): boolean => /^[A-Z]/.test(name)
export const isHookName = (name: string): boolean => /^use[A-Z0-9]/.test(name)

type FunctionNode =
  t.FunctionDeclaration | t.FunctionExpression | t.ArrowFunctionExpression

export interface ComponentInfo {
  readonly name: string
  readonly path: NodePath<FunctionNode>
  readonly line: number
  readonly kind: 'component' | 'hook'
  readonly todos: string[]
}

export interface ClassComponentInfo {
  readonly name: string
  readonly path: NodePath<t.ClassDeclaration | t.ClassExpression>
  readonly line: number
}

function containsJsx(path: NodePath): boolean {
  let found = false
  path.traverse({
    'JSXElement|JSXFragment'(inner) {
      found = true
      inner.stop()
    },
  })
  return found
}

function unwrapComponentInit(path: NodePath): NodePath<FunctionNode> | null {
  if (path.isArrowFunctionExpression() || path.isFunctionExpression())
    return path
  // memo(fn), forwardRef(fn), React.memo(fn), observer(fn)
  if (path.isCallExpression()) {
    const [first] = path.get('arguments')
    if (first) return unwrapComponentInit(first)
  }
  return null
}

/** Module-level function components and custom hooks. */
export function findComponents(program: NodePath<t.Program>): {
  components: ComponentInfo[]
  classes: ClassComponentInfo[]
} {
  const components: ComponentInfo[] = []
  const classes: ClassComponentInfo[] = []
  const add = (name: string, fn: NodePath<FunctionNode> | null) => {
    if (!fn) return
    const kind = isHookName(name) ? 'hook' : 'component'
    if (
      kind === 'component' &&
      ((!isCapitalized(name) && name !== 'default') || !containsJsx(fn))
    )
      return
    components.push({
      name,
      path: fn,
      line: fn.node.loc?.start.line ?? 0,
      kind,
      todos: [],
    })
  }
  const visitDeclaration = (statement: NodePath, fallbackName: string) => {
    if (statement.isFunctionDeclaration())
      add(statement.node.id?.name ?? fallbackName, statement)
    else if (statement.isVariableDeclaration())
      for (const declarator of statement.get('declarations')) {
        const id = declarator.node.id
        const init = declarator.get('init')
        if (t.isIdentifier(id) && init.node)
          add(id.name, unwrapComponentInit(init as NodePath))
      }
    else if (statement.isClassDeclaration() && isClassComponent(statement.node))
      classes.push({
        name: statement.node.id?.name ?? fallbackName,
        path: statement,
        line: statement.node.loc?.start.line ?? 0,
      })
    else if (
      statement.isArrowFunctionExpression() ||
      statement.isFunctionExpression()
    )
      add(fallbackName, statement)
    else if (statement.isCallExpression())
      add(fallbackName, unwrapComponentInit(statement))
    else if (statement.isClassExpression() && isClassComponent(statement.node))
      classes.push({
        name: fallbackName,
        path: statement,
        line: statement.node.loc?.start.line ?? 0,
      })
  }
  for (const statement of program.get('body')) {
    if (statement.isExportNamedDeclaration()) {
      const declaration = statement.get('declaration')
      if (declaration.node)
        visitDeclaration(declaration as NodePath, 'Anonymous')
    } else if (statement.isExportDefaultDeclaration())
      visitDeclaration(statement.get('declaration') as NodePath, 'default')
    else visitDeclaration(statement, 'Anonymous')
  }
  return { components, classes }
}

function isClassComponent(
  node: t.ClassDeclaration | t.ClassExpression,
): boolean {
  const superClass = node.superClass
  if (!superClass) return false
  const name = t.isIdentifier(superClass)
    ? superClass.name
    : t.isMemberExpression(superClass) && t.isIdentifier(superClass.property)
      ? superClass.property.name
      : ''
  return name === 'Component' || name === 'PureComponent'
}

/** Collects TODOs and attributes each to the component that contains it. */
export class TodoLog {
  readonly entries: {
    node: t.Node
    message: string
    owner: ComponentInfo | null
  }[] = []
  constructor(private readonly components: readonly ComponentInfo[]) {}

  ownerOf(path: NodePath): ComponentInfo | null {
    for (const component of this.components) {
      let current: NodePath | null = path
      while (current) {
        if (current.node === component.path.node) return component
        current = current.parentPath
      }
    }
    return null
  }

  add(path: NodePath, message: string): void {
    const statement =
      (path.isStatement() ? path : path.getStatementParent()) ?? path
    const owner = this.ownerOf(path)
    owner?.todos.push(message)
    const text = ` ${TODO} ${message}`
    const existing = statement.node.leadingComments ?? []
    if (!existing.some((comment) => comment.value === text))
      t.addComment(statement.node, 'leading', text, true)
    this.entries.push({ node: statement.node, message, owner })
  }
}

/** Tracks the Benos imports a transform needs. */
export class ImportSet {
  private readonly modules = new Map<string, Set<string>>()
  private readonly typeModules = new Map<string, Set<string>>()

  need(module: string, name: string): string {
    let names = this.modules.get(module)
    if (!names) this.modules.set(module, (names = new Set()))
    names.add(name)
    return name
  }

  needType(module: string, name: string): string {
    let names = this.typeModules.get(module)
    if (!names) this.typeModules.set(module, (names = new Set()))
    names.add(name)
    return name
  }

  get size(): number {
    return this.modules.size + this.typeModules.size
  }

  /** Inserts the imports after the file's existing imports. */
  apply(program: NodePath<t.Program>): void {
    const declarations: t.ImportDeclaration[] = []
    const modules = new Set([
      ...this.modules.keys(),
      ...this.typeModules.keys(),
    ])
    for (const module of [...modules].sort()) {
      const values = [...(this.modules.get(module) ?? [])].sort()
      const types = [...(this.typeModules.get(module) ?? [])]
        .filter((name) => !values.includes(name))
        .sort()
      const specifiers: t.ImportSpecifier[] = values.map((name) =>
        t.importSpecifier(t.identifier(name), t.identifier(name)),
      )
      for (const name of types) {
        const specifier = t.importSpecifier(
          t.identifier(name),
          t.identifier(name),
        )
        specifier.importKind = 'type'
        specifiers.push(specifier)
      }
      if (specifiers.length)
        declarations.push(
          t.importDeclaration(specifiers, t.stringLiteral(module)),
        )
    }
    if (!declarations.length) return
    const body = program.get('body')
    let last: NodePath | null = null
    for (const statement of body)
      if (statement.isImportDeclaration()) last = statement
    if (last) last.insertAfter(declarations)
    else program.unshiftContainer('body', declarations)
  }
}

/** Replaces an identifier read with a call: `x` → `x()`. */
export function callReference(reference: NodePath): void {
  const node = reference.node
  if (!t.isIdentifier(node) && !t.isJSXIdentifier(node)) return
  const call = t.callExpression(t.identifier(node.name), [])
  const parent = reference.parentPath
  if (
    parent?.isObjectProperty() &&
    parent.node.shorthand &&
    parent.node.value === node
  ) {
    parent.node.shorthand = false
    parent.node.value = call
    return
  }
  if (parent?.isJSXAttribute()) {
    reference.replaceWith(t.jsxExpressionContainer(call))
    return
  }
  if (reference.isJSXIdentifier()) return
  reference.replaceWith(call)
}

/** Replaces a setter reference: `set(v)` → `x.set(v)` / `x.update(fn)`, `set` → `x.set`. */
export function rewriteSetter(reference: NodePath, signalName: string): void {
  const parent = reference.parentPath
  if (parent?.isCallExpression() && parent.node.callee === reference.node) {
    const [argument] = parent.node.arguments
    const updater =
      t.isArrowFunctionExpression(argument) || t.isFunctionExpression(argument)
    parent
      .get('callee')
      .replaceWith(
        t.memberExpression(
          t.identifier(signalName),
          t.identifier(updater ? 'update' : 'set'),
        ),
      )
    if (!argument) parent.node.arguments = [t.identifier('undefined')]
    return
  }
  const replacement = t.memberExpression(
    t.identifier(signalName),
    t.identifier('set'),
  )
  if (
    parent?.isObjectProperty() &&
    parent.node.shorthand &&
    parent.node.value === reference.node
  ) {
    parent.node.shorthand = false
    parent.node.value = replacement
    return
  }
  reference.replaceWith(replacement)
}

export function bindingReferences(scope: Scope, name: string): NodePath[] {
  return scope.getBinding(name)?.referencePaths ?? []
}

export function jsxName(node: t.JSXOpeningElement['name']): string {
  if (t.isJSXIdentifier(node)) return node.name
  if (t.isJSXMemberExpression(node))
    return `${jsxName(node.object)}.${node.property.name}`
  return `${node.namespace.name}:${node.name.name}`
}

export function attribute(
  element: t.JSXOpeningElement,
  name: string,
): t.JSXAttribute | undefined {
  return element.attributes.find(
    (item): item is t.JSXAttribute =>
      t.isJSXAttribute(item) &&
      t.isJSXIdentifier(item.name) &&
      item.name.name === name,
  )
}

export function attributeExpression(
  value: t.JSXAttribute['value'],
): t.Expression | null {
  if (!value) return t.booleanLiteral(true)
  if (t.isStringLiteral(value)) return value
  if (
    t.isJSXExpressionContainer(value) &&
    !t.isJSXEmptyExpression(value.expression)
  )
    return value.expression
  return null
}

export function jsxAttribute(
  name: string,
  value: t.Expression,
): t.JSXAttribute {
  return t.jsxAttribute(t.jsxIdentifier(name), t.jsxExpressionContainer(value))
}

export function element(
  name: string,
  attributes: t.JSXAttribute[],
  children: t.JSXElement['children'],
): t.JSXElement {
  return t.jsxElement(
    t.jsxOpeningElement(t.jsxIdentifier(name), attributes, false),
    t.jsxClosingElement(t.jsxIdentifier(name)),
    children,
  )
}

export function asJsxChild(
  expression: t.Expression,
): t.JSXElement['children'][number] {
  if (t.isJSXElement(expression) || t.isJSXFragment(expression))
    return expression
  return t.jsxExpressionContainer(expression)
}

/**
 * Turns a list callback's item parameter into an accessor: `(item) => item.x`
 * → `(item) => item().x`, and `({ id, name }) => ...` → `(item) => item().id`.
 * Returns false when the parameter shape is not supported.
 */
export function accessorParameter(
  fn: NodePath<t.ArrowFunctionExpression | t.FunctionExpression>,
  index: number,
  fallbackName: string,
): boolean {
  const params = fn.get('params')
  const param = params[index]
  if (!param) return true
  if (param.isIdentifier()) {
    for (const reference of bindingReferences(fn.scope, param.node.name))
      callReference(reference)
    return true
  }
  if (param.isObjectPattern()) {
    const name = fn.scope.generateUid(fallbackName).replace(/^_/, '')
    const fields: Array<[string, string]> = []
    for (const property of param.node.properties) {
      if (
        !t.isObjectProperty(property) ||
        property.computed ||
        !t.isIdentifier(property.key) ||
        !t.isIdentifier(property.value)
      )
        return false
      fields.push([property.value.name, property.key.name])
    }
    const references = fields.map(
      ([local]) => [local, bindingReferences(fn.scope, local)] as const,
    )
    // A field used as a JSX tag needs <Dynamic component={item().field}>.
    if (
      references.some(([, paths]) =>
        paths.some((path) => path.isJSXIdentifier()),
      )
    )
      return false
    const field = new Map(fields)
    for (const [local, paths] of references)
      for (const reference of paths) {
        const access = t.memberExpression(
          t.callExpression(t.identifier(name), []),
          t.identifier(field.get(local) ?? local),
        )
        const parent = reference.parentPath
        if (parent?.isObjectProperty() && parent.node.shorthand) {
          parent.node.shorthand = false
          parent.node.value = access
        } else reference.replaceWith(access)
      }
    param.replaceWith(t.identifier(name))
    return true
  }
  return false
}

export function finish(
  ast: t.File,
  source: string,
  components: readonly ComponentInfo[],
  log: TodoLog,
  changed: boolean,
): TransformResult {
  const code = changed ? printFile(ast, source) : source
  let parses = true
  if (changed)
    try {
      parse(code, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript'],
      })
    } catch {
      parses = false
    }
  const lines = code.split('\n')
  const todos: { line: number; message: string }[] = []
  lines.forEach((line, index) => {
    const at = line.indexOf(TODO)
    if (at >= 0)
      todos.push({
        line: index + 1,
        message: line.slice(at + TODO.length).trim(),
      })
  })
  return {
    code,
    changed,
    todos,
    components: components
      .filter((component) => component.kind === 'component')
      .map((component) => ({
        name: component.name,
        line: component.line,
        clean: parses && component.todos.length === 0,
        todos: [...component.todos],
      })),
  }
}

/**
 * A capitalized JSX tag imported from a package is a framework component (a
 * UI kit, an icon set) unless the transform bridged it: flag it.
 */
export function flagPackageComponents(
  program: NodePath<t.Program>,
  log: TodoLog,
  framework: string,
  skip: (source: string) => boolean,
): void {
  program.scope.crawl()
  for (const statement of program.get('body')) {
    if (
      !statement.isImportDeclaration() ||
      statement.node.importKind === 'type'
    )
      continue
    const source = statement.node.source.value
    const local = /^(\.|\/|@\/|#)/.test(source) || source.startsWith('~/')
    if (local || source.startsWith('@benosjs/') || skip(source)) continue
    for (const specifier of statement.node.specifiers) {
      const binding = statement.scope.getBinding(specifier.local.name)
      for (const reference of binding?.referencePaths ?? []) {
        const tag =
          (reference.parentPath?.isJSXOpeningElement() ||
            (reference.parentPath?.isJSXMemberExpression() &&
              reference.parentPath.parentPath?.isJSXOpeningElement())) &&
          /^[A-Z]/.test(specifier.local.name)
        if (tag)
          log.add(
            reference,
            `<${specifier.local.name}> from ${source} is a ${framework} component: port it or replace it`,
          )
      }
    }
  }
}

/**
 * Benos's JSX types spell DOM events in lower case after `on` (`onKeydown`,
 * `onMouseenter`), except `onDblClick`; React and Solid use camel case.
 */
export function benosEventName(name: string): string | null {
  const match = /^on([A-Z][A-Za-z]*?)(Capture)?$/.exec(name)
  if (!match) return null
  const lower = (match[1] as string).toLowerCase()
  const base =
    lower === 'doubleclick' || lower === 'dblclick'
      ? 'DblClick'
      : `${lower[0]?.toUpperCase() ?? ''}${lower.slice(1)}`
  return `on${base}${match[2] ?? ''}`
}

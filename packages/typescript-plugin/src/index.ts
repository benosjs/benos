import type * as ts from 'typescript'

type TS = typeof ts

const codes = {
  propsDestructuring: 1001,
  untrackedRead: 1002,
  forWithoutBy: 1003,
} as const

const isComponentName = (name: string | undefined): boolean =>
  Boolean(name && /^[A-Z]/.test(name))

type ComponentFunction =
  ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction

/** A function whose name (or the const it initializes) starts uppercase. */
function componentName(t: TS, node: ts.Node): string | undefined {
  if (t.isFunctionDeclaration(node)) return node.name?.text
  if (t.isFunctionExpression(node) || t.isArrowFunction(node)) {
    if (t.isFunctionExpression(node) && node.name) return node.name.text
    const parent = node.parent
    if (
      parent &&
      t.isVariableDeclaration(parent) &&
      t.isIdentifier(parent.name)
    )
      return parent.name.text
  }
  return undefined
}

function isComponent(t: TS, node: ts.Node): node is ComponentFunction {
  return (
    (t.isFunctionDeclaration(node) ||
      t.isFunctionExpression(node) ||
      t.isArrowFunction(node)) &&
    isComponentName(componentName(t, node))
  )
}

/** Names bound in this component to `signal(...)` or `computed(...)`. */
function reactiveNames(t: TS, body: ts.Block): Set<string> {
  const names = new Set<string>()
  for (const statement of body.statements) {
    if (!t.isVariableStatement(statement)) continue
    for (const declaration of statement.declarationList.declarations) {
      const init = declaration.initializer
      if (
        t.isIdentifier(declaration.name) &&
        init &&
        t.isCallExpression(init) &&
        t.isIdentifier(init.expression) &&
        ['signal', 'computed'].includes(init.expression.text)
      )
        names.add(declaration.name.text)
    }
  }
  return names
}

export interface BenosDiagnostic {
  code: number
  start: number
  length: number
  message: string
  category: 'warning' | 'suggestion'
}

/** The plugin's checks for one file; exported for tests and other tools. */
function check(
  t: TS,
  source: ts.SourceFile,
  checker?: ts.TypeChecker,
): BenosDiagnostic[] {
  const found: BenosDiagnostic[] = []
  const report = (
    node: ts.Node,
    code: number,
    message: string,
    category: BenosDiagnostic['category'] = 'warning',
  ): void => {
    found.push({
      code,
      start: node.getStart(source),
      length: node.getWidth(source),
      message,
      category,
    })
  }
  const visitComponent = (fn: ComponentFunction): void => {
    const first = fn.parameters[0]
    if (first && t.isObjectBindingPattern(first.name))
      report(
        first.name,
        codes.propsDestructuring,
        'Destructured props are read once and stop updating; read them through props (props.name).',
      )
    const body = fn.body
    if (!body || !t.isBlock(body)) return
    const reactive = reactiveNames(t, body)
    if (!reactive.size) return
    // Reads in the body itself run once; JSX, nested functions, and class
    // members are where tracked reads belong.
    const scan = (node: ts.Node): void => {
      if (
        t.isFunctionLike(node) ||
        t.isJsxElement(node) ||
        t.isJsxSelfClosingElement(node) ||
        t.isJsxFragment(node)
      )
        return
      if (
        t.isCallExpression(node) &&
        node.arguments.length === 0 &&
        t.isIdentifier(node.expression) &&
        reactive.has(node.expression.text)
      )
        report(
          node,
          codes.untrackedRead,
          `${node.expression.text}() is read once here, when the component runs. Read it in JSX, a function, computed(), or effect() so it updates.`,
        )
      t.forEachChild(node, scan)
    }
    for (const statement of body.statements) {
      if (t.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          const init = declaration.initializer
          // `const x = signal(count())` reads once on purpose: an initial value.
          if (
            init &&
            t.isCallExpression(init) &&
            t.isIdentifier(init.expression) &&
            ['signal', 'computed', 'effect', 'resource'].includes(
              init.expression.text,
            )
          )
            continue
          if (init) scan(init)
        }
      } else scan(statement)
    }
  }
  const visit = (node: ts.Node): void => {
    if (isComponent(t, node)) visitComponent(node)
    if (
      checker &&
      (t.isJsxSelfClosingElement(node) || t.isJsxOpeningElement(node)) &&
      t.isIdentifier(node.tagName) &&
      node.tagName.text === 'For'
    ) {
      const attributes = node.attributes.properties.filter(t.isJsxAttribute)
      const named = (name: string) =>
        attributes.find(
          (attribute) =>
            t.isIdentifier(attribute.name) && attribute.name.text === name,
        )
      const each = named('each')
      const expression =
        each?.initializer && t.isJsxExpression(each.initializer)
          ? each.initializer.expression
          : undefined
      if (expression && !named('by')) {
        const type = checker.getTypeAtLocation(expression)
        const element = checker.getIndexTypeOfType(type, t.IndexKind.Number)
        if (
          element &&
          !(
            element.flags &
            (t.TypeFlags.StringLike |
              t.TypeFlags.NumberLike |
              t.TypeFlags.BooleanLike)
          ) &&
          element.flags & t.TypeFlags.Object
        )
          report(
            node.tagName,
            codes.forWithoutBy,
            'This <For> keeps rows by object identity. If the list is rebuilt from new objects (fetched data, for example), add by={(item) => item.id} to keep rows.',
            'suggestion',
          )
      }
    }
    t.forEachChild(node, visit)
  }
  visit(source)
  return found
}

/**
 * The quick fix for destructured props: `({ a, b: c })` becomes `(props)`,
 * and every use of a binding in the function reads `props.a`.
 */
function fixDestructuring(
  t: TS,
  source: ts.SourceFile,
  position: number,
): ts.TextChange[] | undefined {
  let target: ts.ObjectBindingPattern | undefined
  const find = (node: ts.Node): void => {
    if (
      t.isObjectBindingPattern(node) &&
      node.getStart(source) <= position &&
      position <= node.getEnd() &&
      t.isParameter(node.parent)
    )
      target = node
    t.forEachChild(node, find)
  }
  find(source)
  if (!target) return undefined
  const fn = target.parent.parent as ComponentFunction
  const renames = new Map<string, string>()
  for (const element of target.elements) {
    if (
      element.dotDotDotToken ||
      element.initializer ||
      !t.isIdentifier(element.name)
    )
      return undefined
    const key = element.propertyName
      ? t.isIdentifier(element.propertyName)
        ? element.propertyName.text
        : undefined
      : element.name.text
    if (!key) return undefined
    renames.set(element.name.text, key)
  }
  const changes: ts.TextChange[] = [
    {
      span: { start: target.getStart(source), length: target.getWidth(source) },
      newText: 'props',
    },
  ]
  const walk = (node: ts.Node): void => {
    if (
      t.isIdentifier(node) &&
      renames.has(node.text) &&
      !(
        t.isPropertyAccessExpression(node.parent) && node.parent.name === node
      ) &&
      !(t.isPropertyAssignment(node.parent) && node.parent.name === node) &&
      !t.isBindingElement(node.parent)
    ) {
      const key = renames.get(node.text) as string
      const shorthand = t.isShorthandPropertyAssignment(node.parent)
      changes.push({
        span: { start: node.getStart(source), length: node.getWidth(source) },
        newText: shorthand ? `${node.text}: props.${key}` : `props.${key}`,
      })
    }
    t.forEachChild(node, walk)
  }
  if (fn.body) walk(fn.body)
  return changes
}

const categoryOf = (t: TS, category: BenosDiagnostic['category']) =>
  category === 'warning'
    ? t.DiagnosticCategory.Warning
    : t.DiagnosticCategory.Suggestion

function init(modules: { typescript: TS }) {
  const t = modules.typescript
  return {
    create(info: ts.server.PluginCreateInfo): ts.LanguageService {
      const service = info.languageService
      const proxy = Object.create(null) as ts.LanguageService
      for (const key of Object.keys(service) as (keyof ts.LanguageService)[]) {
        const member = service[key]
        ;(proxy as unknown as Record<string, unknown>)[key] =
          typeof member === 'function'
            ? (...args: unknown[]) =>
                (member as (...a: unknown[]) => unknown).apply(service, args)
            : member
      }
      const benos = (
        fileName: string,
        category: BenosDiagnostic['category'],
      ): ts.DiagnosticWithLocation[] => {
        if (!/\.[jt]sx$/.test(fileName)) return []
        const program = service.getProgram()
        const source = program?.getSourceFile(fileName)
        if (!source) return []
        return check(t, source, program?.getTypeChecker())
          .filter((item) => item.category === category)
          .map((item) => ({
            file: source,
            start: item.start,
            length: item.length,
            messageText: item.message,
            category: categoryOf(t, item.category),
            code: item.code,
            source: 'benos',
          }))
      }
      proxy.getSemanticDiagnostics = (fileName) => [
        ...service.getSemanticDiagnostics(fileName),
        ...benos(fileName, 'warning'),
      ]
      proxy.getSuggestionDiagnostics = (fileName) => [
        ...service.getSuggestionDiagnostics(fileName),
        ...benos(fileName, 'suggestion'),
      ]
      proxy.getCodeFixesAtPosition = (
        fileName,
        start,
        end,
        errorCodes,
        format,
        preferences,
      ) => {
        const fixes = [
          ...service.getCodeFixesAtPosition(
            fileName,
            start,
            end,
            errorCodes,
            format,
            preferences,
          ),
        ]
        if (errorCodes.includes(codes.propsDestructuring)) {
          const source = service.getProgram()?.getSourceFile(fileName)
          const changes = source && fixDestructuring(t, source, start)
          if (changes)
            fixes.push({
              fixName: 'benos-props',
              description: 'Read props through the props object',
              changes: [{ fileName, textChanges: changes }],
            })
        }
        return fixes
      }
      return proxy
    },
  }
}

/**
 * tsserver calls the module itself: `require(name)({ typescript })`. The
 * checks hang off it for tests and other tools.
 */
export default Object.assign(init, { check, codes, fixDestructuring })

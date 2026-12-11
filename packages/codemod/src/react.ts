import type { NodePath, Binding } from '@babel/traverse'
import * as t from '@babel/types'
import {
  ImportSet,
  TodoLog,
  accessorParameter,
  asJsxChild,
  attribute,
  attributeExpression,
  bindingReferences,
  callReference,
  element,
  findComponents,
  finish,
  flagPackageComponents,
  isCapitalized,
  isHookName,
  jsxAttribute,
  jsxName,
  parseSource,
  rewriteSetter,
  traverse,
} from './shared.js'
import type {
  ComponentInfo,
  ComponentReport,
  TransformOptions,
  TransformResult,
} from './shared.js'

const CORE = '@benosjs/core'
const DOM = '@benosjs/dom'

const REACT_MODULES = new Set(['react', 'react-dom', 'react-dom/client'])
// Libraries whose components need a React context (a router, a store, a
// query client) or whose API is hooks: these are flagged, not bridged.
const CONTEXT_LIBRARIES =
  /^(react-router|react-router-dom|@tanstack\/react-query|react-query|react-redux|react-helmet|react-helmet-async|react-hook-form|react-i18next|@reduxjs\/toolkit\/query\/react|@react-oauth\/.*|react-intl|@apollo\/client|swr|formik|recoil|jotai|zustand|@remix-run\/react|next\/.*)$/
const REACT_LIBRARY = /(^|[/@-])react([/-]|$)/

const UNITLESS = new Set([
  'opacity',
  'z-index',
  'flex',
  'flex-grow',
  'flex-shrink',
  'font-weight',
  'line-height',
  'order',
  'zoom',
  'grid-row',
  'grid-column',
  'tab-size',
  'orphans',
  'widows',
  'column-count',
  'fill-opacity',
  'stroke-opacity',
  'stroke-width',
  'animation-iteration-count',
  'aspect-ratio',
])
const LENGTH_PROPERTY =
  /^(width|height|top|left|right|bottom|inset|gap|row-gap|column-gap|font-size|border-radius|(max|min)-(width|height)|(margin|padding)(-(top|right|bottom|left))?|border(-(top|right|bottom|left))?-width)$/

const EVENT_RENAMES: Record<string, string> = {
  onDoubleClick: 'onDblClick',
  onDoubleClickCapture: 'onDblClickCapture',
}

const TYPE_EVENTS: Record<string, string> = {
  MouseEvent: 'MouseEvent',
  KeyboardEvent: 'KeyboardEvent',
  FocusEvent: 'FocusEvent',
  ChangeEvent: 'Event',
  FormEvent: 'Event',
  SyntheticEvent: 'Event',
  DragEvent: 'DragEvent',
  PointerEvent: 'PointerEvent',
  TouchEvent: 'TouchEvent',
  WheelEvent: 'WheelEvent',
  ClipboardEvent: 'ClipboardEvent',
  AnimationEvent: 'AnimationEvent',
  TransitionEvent: 'TransitionEvent',
  UIEvent: 'UIEvent',
}

const kebab = (name: string): string =>
  name.startsWith('--')
    ? name
    : name
        .replace(
          /^(Webkit|Moz|ms)(?=[A-Z])/,
          (prefix) => `-${prefix.toLowerCase()}`,
        )
        .replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

interface ReactImports {
  /** local name → name exported by react / react-dom */
  readonly named: Map<string, string>
  /** `React` / `ReactDOM` default or namespace imports */
  readonly namespaces: Set<string>
  readonly declarations: NodePath<t.ImportDeclaration>[]
}

function collectImports(program: NodePath<t.Program>): ReactImports {
  const named = new Map<string, string>()
  const namespaces = new Set<string>()
  const declarations: NodePath<t.ImportDeclaration>[] = []
  for (const statement of program.get('body')) {
    if (!statement.isImportDeclaration()) continue
    if (!REACT_MODULES.has(statement.node.source.value)) continue
    declarations.push(statement)
    for (const specifier of statement.node.specifiers) {
      if (t.isImportSpecifier(specifier))
        named.set(
          specifier.local.name,
          t.isIdentifier(specifier.imported)
            ? specifier.imported.name
            : specifier.imported.value,
        )
      else namespaces.add(specifier.local.name)
    }
  }
  return { named, namespaces, declarations }
}

/** The react / react-dom export a callee or JSX name refers to, if any. */
function reactName(
  node: t.Node,
  imports: ReactImports,
  scope: NodePath['scope'],
): string | null {
  if (t.isIdentifier(node) || t.isJSXIdentifier(node)) {
    const imported = imports.named.get(node.name)
    if (!imported) return null
    const binding = scope.getBinding(node.name)
    return binding?.kind === 'module' ? imported : null
  }
  if (
    (t.isMemberExpression(node) || t.isJSXMemberExpression(node)) &&
    (t.isIdentifier(node.object) || t.isJSXIdentifier(node.object)) &&
    imports.namespaces.has(node.object.name) &&
    (t.isIdentifier(node.property) || t.isJSXIdentifier(node.property))
  )
    return node.property.name
  return null
}

interface Reactive {
  /** Bindings whose reads become calls (state, memos, derived values). */
  readonly accessors: Set<t.Node>
  /** The same bindings, for the pass that rewrites their reads. */
  readonly accessorBindings: Binding[]
  /** The props parameter's binding, whose member reads are already live. */
  readonly props: Set<t.Node>
  /** useRef results, for `ref={x}` attributes. */
  readonly refs: Set<t.Node>
}

function readsReactive(path: NodePath, reactive: Reactive): boolean {
  let found = false
  const check = (inner: NodePath<t.Identifier>) => {
    const binding = inner.scope.getBinding(inner.node.name)
    if (
      binding &&
      (reactive.accessors.has(binding.identifier) ||
        reactive.props.has(binding.identifier))
    ) {
      found = true
      inner.stop()
    }
  }
  if (path.isIdentifier()) {
    check(path)
    return found
  }
  path.traverse({
    Identifier(inner) {
      if (!inner.isReferencedIdentifier()) return
      check(inner)
    },
    Function(inner) {
      inner.skip()
    },
  })
  return found
}

function ensureBlockBody(
  fn: NodePath<ComponentInfo['path']['node']>,
): NodePath<t.BlockStatement> {
  const body = fn.get('body') as NodePath
  if (body.isBlockStatement()) return body
  body.replaceWith(
    t.blockStatement([t.returnStatement(body.node as t.Expression)]),
  )
  return fn.get('body') as NodePath<t.BlockStatement>
}

function convertProps(
  component: ComponentInfo,
  imports: ImportSet,
  log: TodoLog,
  reactive: Reactive,
): void {
  const fn = component.path
  const params = fn.get('params')
  const [first, second] = params
  if (!first) return
  // forwardRef((props, ref) => ...): Benos passes `ref` as an ordinary prop.
  const forwardRef = (propsName: string): void => {
    if (!second) return
    if (!second.isIdentifier()) {
      log.add(fn, 'forwardRef ref parameter: read props.ref instead')
      return
    }
    for (const reference of bindingReferences(fn.scope, second.node.name))
      reference.replaceWith(
        t.memberExpression(t.identifier(propsName), t.identifier('ref')),
      )
    second.remove()
  }
  let pattern: NodePath = first
  if (pattern.isAssignmentPattern()) pattern = pattern.get('left')
  if (pattern.isIdentifier()) {
    const binding = fn.scope.getBinding(pattern.node.name)
    if (binding) reactive.props.add(binding.identifier)
    forwardRef(pattern.node.name)
    return
  }
  if (!pattern.isObjectPattern()) {
    if (second) log.add(fn, 'forwardRef ref parameter: read props.ref instead')
    return
  }
  const fields: {
    local: string
    key: string
    fallback: t.Expression | null
  }[] = []
  let rest: string | null = null
  for (const property of pattern.node.properties) {
    if (t.isRestElement(property) && t.isIdentifier(property.argument)) {
      rest = property.argument.name
      continue
    }
    if (!t.isObjectProperty(property) || property.computed) {
      log.add(
        fn,
        'props destructuring snapshots values in Benos; read props.name where it is used',
      )
      return
    }
    const key = t.isIdentifier(property.key)
      ? property.key.name
      : t.isStringLiteral(property.key)
        ? property.key.value
        : null
    const value = property.value
    if (key && t.isIdentifier(value))
      fields.push({ local: value.name, key, fallback: null })
    else if (key && t.isAssignmentPattern(value) && t.isIdentifier(value.left))
      fields.push({ local: value.left.name, key, fallback: value.right })
    else {
      log.add(
        fn,
        'nested props destructuring snapshots values in Benos; read props.name where it is used',
      )
      return
    }
  }
  const name = fn.scope.hasBinding('props')
    ? fn.scope.generateUid('props')
    : 'props'
  const access = (key: string): t.MemberExpression =>
    t.isValidIdentifier(key)
      ? t.memberExpression(t.identifier(name), t.identifier(key))
      : t.memberExpression(t.identifier(name), t.stringLiteral(key), true)
  for (const field of fields) {
    const binding = fn.scope.getBinding(field.local)
    if (binding?.constantViolations.length) {
      log.add(fn, `prop ${field.key} is reassigned; copy it into a signal`)
      return
    }
  }
  for (const field of fields) {
    const references = bindingReferences(fn.scope, field.local)
    if (
      field.fallback &&
      references.some((reference) => reference.isJSXIdentifier())
    ) {
      log.add(
        fn,
        `prop ${field.key} with a default is used as a JSX tag; read it with <Dynamic component={...}>`,
      )
      return
    }
  }
  for (const field of fields) {
    for (const reference of bindingReferences(fn.scope, field.local)) {
      if (reference.isJSXIdentifier()) {
        reference.replaceWith(
          t.jsxMemberExpression(
            t.jsxIdentifier(name),
            t.jsxIdentifier(field.key),
          ),
        )
        continue
      }
      const replacement: t.Expression = field.fallback
        ? t.logicalExpression(
            '??',
            access(field.key),
            t.cloneNode(field.fallback),
          )
        : access(field.key)
      const parent = reference.parentPath
      if (parent?.isObjectProperty() && parent.node.shorthand) {
        parent.node.shorthand = false
        parent.node.value = replacement
      } else if (
        parent?.isJSXExpressionContainer() ||
        reference.isJSXIdentifier()
      )
        reference.replaceWith(replacement)
      else reference.replaceWith(replacement)
    }
  }
  const identifier = t.identifier(name)
  if (pattern.node.typeAnnotation)
    identifier.typeAnnotation = pattern.node.typeAnnotation
  first.replaceWith(identifier)
  forwardRef(name)
  fn.scope.crawl()
  const binding = fn.scope.getBinding(name)
  if (binding) reactive.props.add(binding.identifier)
  if (rest) {
    const body = ensureBlockBody(fn)
    imports.need(DOM, 'splitProps')
    body.unshiftContainer(
      'body',
      t.variableDeclaration('const', [
        t.variableDeclarator(
          t.arrayPattern([null, t.identifier(rest)]),
          t.callExpression(t.identifier('splitProps'), [
            t.identifier(name),
            t.arrayExpression(
              fields.map((field) => t.stringLiteral(field.key)),
            ),
          ]),
        ),
      ]),
    )
  }
}

interface StateHook {
  readonly declaration: NodePath<t.VariableDeclarator>
  readonly value: string
  readonly setter: string | null
  readonly init: t.Expression
}

function lazyInit(argument: t.Node | undefined): t.Expression {
  if (
    !argument ||
    t.isSpreadElement(argument) ||
    t.isArgumentPlaceholder(argument)
  )
    return t.identifier('undefined')
  if (t.isArrowFunctionExpression(argument) && argument.params.length === 0)
    return t.isExpression(argument.body)
      ? argument.body
      : t.callExpression(argument, [])
  return argument as t.Expression
}

function convertEffect(
  call: NodePath<t.CallExpression>,
  statement: NodePath,
  imports: ImportSet,
  log: TodoLog,
): void {
  const [callback, deps] = call.node.arguments
  if (
    !t.isArrowFunctionExpression(callback) &&
    !t.isFunctionExpression(callback)
  ) {
    log.add(
      statement,
      'effect callback is not an inline function; wrap it in effect(() => ...)',
    )
    return
  }
  if (callback.async) {
    log.add(statement, 'async effect callback')
    return
  }
  const once = t.isArrayExpression(deps) && deps.elements.length === 0
  let body: t.Statement[]
  if (t.isBlockStatement(callback.body)) body = callback.body.body
  else {
    // An expression body returns its value, which React treats as a cleanup.
    imports.need(CORE, 'onCleanup')
    const cleanup = t.identifier('cleanup')
    body = [
      t.variableDeclaration('const', [
        t.variableDeclarator(cleanup, callback.body),
      ]),
      t.ifStatement(
        t.binaryExpression(
          '===',
          t.unaryExpression('typeof', t.identifier('cleanup')),
          t.stringLiteral('function'),
        ),
        t.expressionStatement(
          t.callExpression(t.identifier('onCleanup'), [
            t.identifier('cleanup'),
          ]),
        ),
      ),
    ]
  }
  // A returned cleanup at the end of the body becomes onCleanup.
  const last = body[body.length - 1]
  let unsupported = false
  const scan = (node: t.Node, top: boolean): void => {
    t.traverseFast(node, (inner) => {
      if (
        t.isReturnStatement(inner) &&
        inner.argument &&
        !(top && inner === last)
      )
        unsupported = true
    })
  }
  for (const item of body) {
    if (item === last && t.isReturnStatement(item)) continue
    // Returns inside nested functions are theirs, not the effect's.
    let nested = false
    t.traverseFast(item, (inner) => {
      if (t.isFunction(inner)) nested = true
    })
    if (!nested) scan(item, true)
    else {
      const clone = t.cloneNode(item)
      t.traverseFast(clone, (inner) => {
        if (t.isFunction(inner)) {
          ;(inner as t.Function).body = t.blockStatement([])
        }
      })
      scan(clone, true)
    }
  }
  if (unsupported) {
    log.add(
      statement,
      'effect returns a cleanup from inside a branch; register it with onCleanup',
    )
    return
  }
  const statements = [...body]
  if (last && t.isReturnStatement(last)) {
    statements.pop()
    if (last.argument) {
      imports.need(CORE, 'onCleanup')
      statements.push(
        t.expressionStatement(
          t.callExpression(t.identifier('onCleanup'), [last.argument]),
        ),
      )
    }
  }
  const name = imports.need(CORE, once ? 'onMount' : 'effect')
  statement.replaceWith(
    t.expressionStatement(
      t.callExpression(t.identifier(name), [
        t.arrowFunctionExpression([], t.blockStatement(statements)),
      ]),
    ),
  )
}

function convertHooks(
  component: ComponentInfo,
  reactImports: ReactImports,
  imports: ImportSet,
  log: TodoLog,
  reactive: Reactive,
): void {
  const fn = component.path
  const body = fn.get('body')
  if (!body.isBlockStatement()) return
  const states: StateHook[] = []
  // Replacements that move nodes run after the reads and setters are rewritten.
  const late: (() => void)[] = []
  const memos: NodePath<t.VariableDeclarator>[] = []
  for (const statement of body.get('body')) {
    if (statement.isVariableDeclaration()) {
      for (const declarator of statement.get('declarations')) {
        const init = declarator.get('init')
        if (!init.isCallExpression()) continue
        const hook = reactName(init.node.callee, reactImports, init.scope)
        const id = declarator.node.id
        const [argument] = init.node.arguments
        if (hook === 'useState') {
          if (
            t.isArrayPattern(id) &&
            id.elements.length <= 2 &&
            t.isIdentifier(id.elements[0]) &&
            (id.elements[1] === undefined || t.isIdentifier(id.elements[1]))
          ) {
            const value = (id.elements[0] as t.Identifier).name
            const setter =
              (id.elements[1] as t.Identifier | undefined)?.name ?? null
            states.push({
              declaration: declarator,
              value,
              setter,
              init: lazyInit(argument),
            })
          } else
            log.add(
              statement,
              'useState result is not destructured as [value, setValue]',
            )
        } else if (hook === 'useMemo') {
          if (
            t.isIdentifier(id) &&
            (t.isArrowFunctionExpression(argument) ||
              t.isFunctionExpression(argument))
          )
            memos.push(declarator)
          else log.add(statement, 'useMemo: use computed(() => ...)')
        } else if (hook === 'useCallback') {
          if (argument && t.isExpression(argument))
            late.push(() => init.replaceWith(argument))
        } else if (hook === 'useRef') {
          let current: t.Expression =
            argument && t.isExpression(argument) ? argument : t.nullLiteral()
          const [type] = (init.node.typeArguments?.params ?? []) as t.TSType[]
          if (type)
            current = t.tsAsExpression(
              current,
              t.isNullLiteral(current)
                ? t.tsUnionType([type, t.tsNullKeyword()])
                : type,
            )
          late.push(() =>
            init.replaceWith(
              t.objectExpression([
                t.objectProperty(t.identifier('current'), current),
              ]),
            ),
          )
          if (t.isIdentifier(id)) {
            const binding = fn.scope.getBinding(id.name)
            if (binding) reactive.refs.add(binding.identifier)
          }
        } else if (hook === 'useContext') {
          init.node.callee = t.identifier(imports.need(CORE, 'getContext'))
        } else if (hook === 'useId') {
          late.push(() =>
            init.replaceWith(
              t.callExpression(
                t.identifier(imports.need(CORE, 'createUniqueId')),
                [],
              ),
            ),
          )
        } else if (hook === 'useReducer') {
          log.add(
            statement,
            'useReducer: keep the state in a signal and write a dispatch function that calls .update(state => reducer(state, action))',
          )
        } else if (hook && isHookName(hook)) {
          log.add(
            statement,
            `React hook ${hook} has no automatic Benos equivalent`,
          )
        } else if (
          !hook &&
          t.isIdentifier(init.node.callee) &&
          isHookName(init.node.callee.name)
        ) {
          log.add(
            statement,
            `custom hook ${init.node.callee.name}: port it, and call any value it now returns as a signal`,
          )
        } else if (
          !hook &&
          t.isMemberExpression(init.node.callee) &&
          t.isIdentifier(init.node.callee.property) &&
          isHookName(init.node.callee.property.name)
        ) {
          log.add(
            statement,
            `hook ${init.node.callee.property.name}: port it to Benos`,
          )
        }
      }
    } else if (statement.isExpressionStatement()) {
      const expression = statement.get('expression')
      if (!expression.isCallExpression()) continue
      const hook = reactName(
        expression.node.callee,
        reactImports,
        expression.scope,
      )
      if (
        hook === 'useEffect' ||
        hook === 'useLayoutEffect' ||
        hook === 'useInsertionEffect'
      )
        convertEffect(expression, statement, imports, log)
      else if (hook && isHookName(hook))
        log.add(
          statement,
          `React hook ${hook} has no automatic Benos equivalent`,
        )
      else if (
        !hook &&
        t.isIdentifier(expression.node.callee) &&
        isHookName(expression.node.callee.name)
      )
        log.add(
          statement,
          `custom hook ${expression.node.callee.name}: port it to Benos`,
        )
    }
  }
  // Reads first (they are leaves), then setter calls, then declarations.
  const stateBindings = states.map((state) => fn.scope.getBinding(state.value))
  const memoBindings = memos.map((memo) =>
    fn.scope.getBinding((memo.node.id as t.Identifier).name),
  )
  for (const binding of [...stateBindings, ...memoBindings])
    if (binding) {
      reactive.accessors.add(binding.identifier)
      reactive.accessorBindings.push(binding)
    }
  const derived = findDerived(fn.get('body'), reactive, log)
  for (const binding of reactive.accessorBindings)
    for (const reference of binding.referencePaths) callReference(reference)
  for (const declarator of derived) {
    const init = declarator.get('init')
    init.replaceWith(t.arrowFunctionExpression([], init.node as t.Expression))
  }
  for (const state of states) {
    if (!state.setter) continue
    for (const reference of bindingReferences(fn.scope, state.setter))
      rewriteSetter(reference, state.value)
  }
  for (const state of states) {
    state.declaration.get('id').replaceWith(t.identifier(state.value))
    state.declaration
      .get('init')
      .replaceWith(
        t.callExpression(t.identifier(imports.need(CORE, 'signal')), [
          state.init,
        ]),
      )
  }
  for (const run of late) run()
  for (const memo of memos) {
    const init = memo.get('init') as NodePath<t.CallExpression>
    init.replaceWith(
      t.callExpression(t.identifier(imports.need(CORE, 'computed')), [
        init.node.arguments[0] as t.Expression,
      ]),
    )
  }
}

/**
 * React recomputes body values on every render; a Benos component runs once.
 * A `const` computed from state or props becomes a function so it stays live.
 */
function findDerived(
  body: NodePath,
  reactive: Reactive,
  log: TodoLog,
): NodePath<t.VariableDeclarator>[] {
  const derived: NodePath<t.VariableDeclarator>[] = []
  if (!body.isBlockStatement()) return derived
  for (const statement of body.get('body')) {
    if (!statement.isVariableDeclaration()) continue
    for (const declarator of statement.get('declarations')) {
      const init = declarator.get('init')
      const id = declarator.node.id
      if (!init.node) continue
      if (
        init.isFunction() ||
        init.isJSXElement() ||
        init.isJSXFragment() ||
        init.isClass() ||
        (init.isCallExpression() &&
          ((t.isIdentifier(init.node.callee) &&
            isHookName(init.node.callee.name)) ||
            (t.isMemberExpression(init.node.callee) &&
              t.isIdentifier(init.node.callee.property) &&
              isHookName(init.node.callee.property.name)))) ||
        (init.isCallExpression() &&
          t.isIdentifier(init.node.callee) &&
          [
            'signal',
            'computed',
            'getContext',
            'createUniqueId',
            'splitProps',
            'mergeProps',
          ].includes(init.node.callee.name))
      )
        continue
      if (!readsReactive(init, reactive)) continue
      if (!t.isIdentifier(id)) {
        if (statement.node.kind === 'const')
          log.add(
            statement,
            'destructuring a value computed from state or props snapshots it; read it inside JSX or a function',
          )
        continue
      }
      const binding = body.scope.getBinding(id.name)
      if (!binding) continue
      if (
        statement.node.kind !== 'const' ||
        binding.constantViolations.length
      ) {
        log.add(
          statement,
          `${id.name} is computed from state or props once; make it a function or a computed`,
        )
        continue
      }
      derived.push(declarator)
      reactive.accessors.add(binding.identifier)
      reactive.accessorBindings.push(binding)
    }
  }
  return derived
}

/** `if (cond) return <A/>; ... return <B/>` → `<Show when={!cond} fallback={<A/>}><B/></Show>`. */
function convertEarlyReturns(
  component: ComponentInfo,
  imports: ImportSet,
  reactive: Reactive,
  log: TodoLog,
): void {
  const body = component.path.get('body')
  if (!body.isBlockStatement()) return
  let statements = body.get('body')
  const tail = statements[statements.length - 1]
  // A final `if (c) return A; else return B` becomes one return of <Show>.
  if (
    tail?.isIfStatement() &&
    tail.node.alternate &&
    readsReactive(tail.get('test'), reactive)
  ) {
    const single = (node: t.Statement): t.ReturnStatement | null => {
      if (t.isReturnStatement(node)) return node
      if (
        t.isBlockStatement(node) &&
        node.body.length === 1 &&
        t.isReturnStatement(node.body[0])
      )
        return node.body[0]
      return null
    }
    const yes = single(tail.node.consequent)
    const no = single(tail.node.alternate)
    if (yes && no) {
      const show = imports.need(DOM, 'Show')
      const attributes = [jsxAttribute('when', tail.node.test)]
      if (no.argument && !t.isNullLiteral(no.argument))
        attributes.push(jsxAttribute('fallback', no.argument))
      tail.replaceWith(
        t.returnStatement(
          element(
            show,
            attributes,
            yes.argument && !t.isNullLiteral(yes.argument)
              ? [asJsxChild(yes.argument)]
              : [],
          ),
        ),
      )
      statements = body.get('body')
    }
  }
  const last = statements[statements.length - 1]
  if (!last?.isReturnStatement()) return
  const guards: {
    path: NodePath<t.IfStatement>
    test: t.Expression
    value: t.Expression | null
  }[] = []
  for (const statement of statements.slice(0, -1)) {
    if (!statement.isIfStatement()) continue
    let consequent = statement.node.consequent
    if (t.isBlockStatement(consequent) && consequent.body.length > 1) {
      // Declarations before the return are setup; hoist them when no name clashes.
      const setup = consequent.body.slice(0, -1)
      const names = setup.flatMap((item) =>
        Object.keys(t.getBindingIdentifiers(item)),
      )
      const hoistable =
        t.isReturnStatement(consequent.body[consequent.body.length - 1]) &&
        setup.every(
          (item) =>
            t.isVariableDeclaration(item) || t.isFunctionDeclaration(item),
        ) &&
        names.every(
          (name) =>
            !body.scope.hasOwnBinding(name) &&
            !names.slice(names.indexOf(name) + 1).includes(name),
        )
      if (!hoistable) continue
      statement.insertBefore(setup)
      consequent.body = consequent.body.slice(-1)
    }
    if (t.isBlockStatement(consequent) && consequent.body.length === 1)
      consequent = consequent.body[0] as t.Statement
    if (!t.isReturnStatement(consequent)) continue
    if (statement.node.alternate) {
      log.add(
        statement,
        'a component runs once in Benos: render both branches with <Show>',
      )
      continue
    }
    if (!readsReactive(statement.get('test'), reactive)) continue
    guards.push({
      path: statement,
      test: statement.node.test,
      value: consequent.argument ?? null,
    })
  }
  if (!guards.length) return
  let result: t.Expression = last.node.argument ?? t.nullLiteral()
  const show = imports.need(DOM, 'Show')
  for (let index = guards.length - 1; index >= 0; index--) {
    const guard = guards[index] as (typeof guards)[number]
    const attributes = [
      jsxAttribute('when', t.unaryExpression('!', guard.test)),
    ]
    if (guard.value && !t.isNullLiteral(guard.value))
      attributes.push(jsxAttribute('fallback', guard.value))
    result = element(
      show,
      attributes,
      t.isNullLiteral(result) ? [] : [asJsxChild(result)],
    )
  }
  for (const guard of guards) guard.path.remove()
  last.get('argument').replaceWith(result)
}

const SETUP_CALLS = new Set(['effect', 'onMount', 'onCleanup'])

/** Flags component-body statements that read state or props: they run once in Benos. */
function flagSetupReads(
  component: ComponentInfo,
  reactive: Reactive,
  log: TodoLog,
): void {
  const body = component.path.get('body')
  if (!body.isBlockStatement()) return
  const statements = body.get('body')
  statements.forEach((statement, index) => {
    if (
      statement.isVariableDeclaration() ||
      statement.isFunctionDeclaration() ||
      statement.isClassDeclaration()
    )
      return
    if (statement.isReturnStatement() && index === statements.length - 1) return
    if (statement.isExpressionStatement()) {
      const expression = statement.node.expression
      if (
        t.isCallExpression(expression) &&
        t.isIdentifier(expression.callee) &&
        SETUP_CALLS.has(expression.callee.name)
      )
        return
    }
    let returns = false
    statement.traverse({
      ReturnStatement() {
        returns = true
      },
      Function(inner) {
        inner.skip()
      },
    })
    if (returns)
      log.add(
        statement,
        'conditional return: a Benos component runs once; render the branches with <Show>',
      )
    else if (readsReactive(statement, reactive))
      log.add(
        statement,
        'this statement reads state or props once; move it into effect(), computed() or JSX',
      )
  })
}

function convertStyle(path: NodePath<t.JSXAttribute>, log: TodoLog): void {
  const value = path.node.value
  if (
    !t.isJSXExpressionContainer(value) ||
    t.isJSXEmptyExpression(value.expression)
  )
    return
  const expression = value.expression
  if (t.isStringLiteral(expression) || t.isTemplateLiteral(expression)) return
  if (!t.isObjectExpression(expression)) {
    log.add(
      path,
      'style object: Benos takes CSS property names (font-size) and string values with units',
    )
    return
  }
  for (const property of expression.properties) {
    if (!t.isObjectProperty(property) || property.computed) {
      log.add(
        path,
        'style object: Benos takes CSS property names (font-size) and string values with units',
      )
      return
    }
    const key = t.isIdentifier(property.key)
      ? property.key.name
      : t.isStringLiteral(property.key)
        ? property.key.value
        : null
    if (!key) continue
    const css = kebab(key)
    property.key = t.stringLiteral(css)
    property.shorthand = false
    const item = property.value
    if (t.isNumericLiteral(item)) {
      if (!UNITLESS.has(css) && item.value !== 0)
        property.value = t.stringLiteral(`${item.value}px`)
      else property.value = t.stringLiteral(String(item.value))
    } else if (
      LENGTH_PROPERTY.test(css) &&
      t.isExpression(item) &&
      !t.isStringLiteral(item) &&
      !t.isTemplateLiteral(item) &&
      !(t.isBinaryExpression(item) && item.operator === '+') &&
      !t.isConditionalExpression(item)
    )
      log.add(
        path,
        `style ${css}: a number needs a unit in Benos (\`\${value}px\`)`,
      )
  }
}

function keyFunction(
  key: t.Expression,
  callback: NodePath<t.ArrowFunctionExpression | t.FunctionExpression>,
): t.ArrowFunctionExpression | null {
  const [item, index] = callback.node.params
  const itemName = 'item'
  const allowed = new Map<string, t.Expression>()
  if (t.isIdentifier(item)) allowed.set(item.name, t.identifier(itemName))
  else if (t.isObjectPattern(item))
    for (const property of item.properties)
      if (
        t.isObjectProperty(property) &&
        t.isIdentifier(property.key) &&
        t.isIdentifier(property.value)
      )
        allowed.set(
          property.value.name,
          t.memberExpression(
            t.identifier(itemName),
            t.identifier(property.key.name),
          ),
        )
  if (t.isIdentifier(index)) {
    let usesIndex = false
    t.traverseFast(key, (node) => {
      if (t.isIdentifier(node) && node.name === index.name) usesIndex = true
    })
    if (usesIndex) return null
  }
  const clone = t.cloneNode(key, true)
  let foreign = false
  const replace = (node: t.Node): t.Node => {
    if (t.isIdentifier(node)) {
      const mapped = allowed.get(node.name)
      if (mapped) return t.cloneNode(mapped)
      if (
        !callback.scope.hasBinding(node.name) ||
        callback.scope.getBinding(node.name)?.scope !== callback.scope
      )
        foreign = true
      return node
    }
    for (const field of t.VISITOR_KEYS[node.type] ?? []) {
      const record = node as unknown as Record<string, unknown>
      const child = record[field]
      if (field === 'property' && t.isMemberExpression(node) && !node.computed)
        continue
      if (field === 'key' && t.isObjectProperty(node) && !node.computed)
        continue
      if (Array.isArray(child))
        record[field] = child.map((entry) =>
          entry && typeof entry === 'object' && 'type' in entry
            ? replace(entry as t.Node)
            : entry,
        )
      else if (child && typeof child === 'object' && 'type' in child)
        record[field] = replace(child as t.Node)
    }
    return node
  }
  const body = replace(clone) as t.Expression
  if (foreign) return null
  return t.arrowFunctionExpression([t.identifier(itemName)], body)
}

function returnedJsx(
  callback: NodePath<t.ArrowFunctionExpression | t.FunctionExpression>,
): t.JSXElement | t.JSXFragment | null {
  const body = callback.node.body
  if (t.isJSXElement(body) || t.isJSXFragment(body)) return body
  if (t.isBlockStatement(body)) {
    const last = body.body[body.body.length - 1]
    if (
      t.isReturnStatement(last) &&
      (t.isJSXElement(last.argument) || t.isJSXFragment(last.argument))
    )
      return last.argument
  }
  return null
}

function convertJsx(
  program: NodePath<t.Program>,
  reactImports: ReactImports,
  imports: ImportSet,
  log: TodoLog,
  refs: Set<t.Node>,
  reactives: ReadonlyMap<ComponentInfo, Reactive>,
): void {
  program.traverse({
    JSXAttribute(path) {
      const name = path.node.name
      if (!t.isJSXIdentifier(name)) return
      const opening = path.parentPath as NodePath<t.JSXOpeningElement>
      const tag = jsxName(opening.node.name)
      const intrinsic = /^[a-z]/.test(tag)
      // Components keep their own prop names; only elements take DOM names.
      if (name.name === 'className' && intrinsic) name.name = 'class'
      else if (name.name === 'htmlFor' && intrinsic) name.name = 'for'
      else if (EVENT_RENAMES[name.name])
        name.name = EVENT_RENAMES[name.name] as string
      else if (
        name.name === 'onChange' &&
        intrinsic &&
        (tag === 'textarea' || tag === 'input')
      ) {
        const type = attribute(opening.node, 'type')
        const kind = t.isStringLiteral(type?.value) ? type.value.value : 'text'
        if (
          !['checkbox', 'radio', 'file', 'range', 'color', 'date'].includes(
            kind,
          )
        )
          name.name = 'onInput'
      } else if (name.name === 'style' && intrinsic) convertStyle(path, log)
      else if (name.name === 'dangerouslySetInnerHTML')
        log.add(
          path,
          'dangerouslySetInnerHTML is not supported; render the content as elements',
        )
      else if (name.name === 'defaultValue' && intrinsic) name.name = 'value'
      else if (name.name === 'defaultChecked' && intrinsic)
        name.name = 'checked'
      else if (name.name === 'ref') {
        const value = attributeExpression(path.node.value)
        if (
          !value ||
          t.isArrowFunctionExpression(value) ||
          t.isFunctionExpression(value)
        )
          return
        // A forwarded ref prop is the consumer's callback.
        if (
          t.isMemberExpression(value) &&
          t.isIdentifier(value.property, { name: 'ref' })
        )
          return
        const binding = t.isIdentifier(value)
          ? path.scope.getBinding(value.name)
          : undefined
        if (binding && refs.has(binding.identifier)) {
          const elementName = path.scope
            .generateUid('element')
            .replace(/^_/, '')
          path.node.value = t.jsxExpressionContainer(
            t.arrowFunctionExpression(
              [t.identifier(elementName)],
              t.blockStatement([
                t.expressionStatement(
                  t.assignmentExpression(
                    '=',
                    t.memberExpression(
                      t.identifier((value as t.Identifier).name),
                      t.identifier('current'),
                    ),
                    t.identifier(elementName),
                  ),
                ),
              ]),
            ),
          )
        } else
          log.add(
            path,
            'ref objects are not supported; pass a callback ref (element) => ...',
          )
      }
    },
    JSXElement: {
      exit(path) {
        const opening = path.node.openingElement
        const react = reactName(opening.name, reactImports, path.scope)
        if (
          react === 'Fragment' ||
          react === 'StrictMode' ||
          react === 'Profiler'
        ) {
          path.replaceWith(
            t.jsxFragment(
              t.jsxOpeningFragment(),
              t.jsxClosingFragment(),
              path.node.children,
            ),
          )
        } else if (react === 'Suspense') {
          const name = imports.need('@benosjs/async', 'Suspense')
          opening.name = t.jsxIdentifier(name)
          if (path.node.closingElement)
            path.node.closingElement.name = t.jsxIdentifier(name)
        }
      },
    },
    JSXExpressionContainer: {
      exit(path) {
        if (!path.parentPath.isJSXElement() && !path.parentPath.isJSXFragment())
          return
        const expression = path.get('expression')
        if (expression.isLogicalExpression({ operator: '&&' })) {
          const show = imports.need(DOM, 'Show')
          path.replaceWith(
            element(
              show,
              [jsxAttribute('when', expression.node.left)],
              [asJsxChild(expression.node.right)],
            ),
          )
          return
        }
        if (expression.isConditionalExpression()) {
          const { test, consequent, alternate } = expression.node
          const jsx = (node: t.Expression) =>
            t.isJSXElement(node) || t.isJSXFragment(node)
          if (!jsx(consequent) && !jsx(alternate)) return
          const show = imports.need(DOM, 'Show')
          const empty = (node: t.Expression) =>
            t.isNullLiteral(node) ||
            (t.isIdentifier(node) && node.name === 'undefined') ||
            (t.isBooleanLiteral(node) && !node.value)
          if (empty(consequent))
            path.replaceWith(
              element(
                show,
                [jsxAttribute('when', t.unaryExpression('!', test))],
                [asJsxChild(alternate)],
              ),
            )
          else {
            const attributes = [jsxAttribute('when', test)]
            if (!empty(alternate))
              attributes.push(jsxAttribute('fallback', alternate))
            path.replaceWith(
              element(show, attributes, [asJsxChild(consequent)]),
            )
          }
          return
        }
        if (
          expression.isCallExpression() &&
          t.isMemberExpression(expression.node.callee) &&
          t.isIdentifier(expression.node.callee.property, { name: 'map' }) &&
          expression.node.arguments.length === 1
        ) {
          const callback = expression.get('arguments')[0]
          if (
            !callback?.isArrowFunctionExpression() &&
            !callback?.isFunctionExpression()
          )
            return
          const root = returnedJsx(callback)
          if (!root) return
          let by: t.ArrowFunctionExpression | null = null
          if (t.isJSXElement(root)) {
            const key = attribute(root.openingElement, 'key')
            const keyValue = key ? attributeExpression(key.value) : null
            if (keyValue) by = keyFunction(keyValue, callback)
            if (key)
              root.openingElement.attributes =
                root.openingElement.attributes.filter((item) => item !== key)
          }
          if (!accessorParameter(callback, 0, 'item')) {
            log.add(
              path,
              'list item parameter shape: <For> passes an accessor, item()',
            )
            return
          }
          const index = callback.node.params[1]
          if (t.isIdentifier(index))
            for (const reference of bindingReferences(
              callback.scope,
              index.name,
            ))
              callReference(reference)
          // A list callback runs once per item: values computed from the item stay live as functions.
          callback.scope.crawl()
          const owner = log.ownerOf(path)
          const outer = owner ? reactives.get(owner) : undefined
          const itemReactive: Reactive = {
            accessors: new Set([
              ...(outer?.accessors ?? []),
              ...callback.node.params.filter((param) => t.isIdentifier(param)),
            ]),
            accessorBindings: [],
            props: outer?.props ?? new Set(),
            refs,
          }
          const derived = findDerived(callback.get('body'), itemReactive, log)
          for (const binding of itemReactive.accessorBindings)
            for (const reference of binding.referencePaths)
              callReference(reference)
          for (const declarator of derived) {
            const init = declarator.get('init')
            init.replaceWith(
              t.arrowFunctionExpression([], init.node as t.Expression),
            )
          }
          const forName = imports.need(DOM, 'For')
          const attributes = [
            jsxAttribute(
              'each',
              (expression.node.callee as t.MemberExpression)
                .object as t.Expression,
            ),
          ]
          if (by) attributes.push(jsxAttribute('by', by))
          path.replaceWith(
            element(forName, attributes, [
              t.jsxExpressionContainer(callback.node),
            ]),
          )
        }
      },
    },
  })
}

const TYPE_MAP: Record<
  string,
  (args: t.TSType[], imports: ImportSet) => t.TSType | null
> = {
  ReactNode: (_, imports) =>
    t.tsTypeReference(t.identifier(imports.needType(DOM, 'Child'))),
  ReactElement: (_, imports) =>
    t.tsTypeReference(
      t.tsQualifiedName(
        t.identifier(imports.needType(DOM, 'JSX')),
        t.identifier('Element'),
      ),
    ),
  JSXElementConstructor: (args, imports) =>
    t.tsTypeReference(
      t.identifier(imports.needType(DOM, 'Component')),
      args.length ? t.tsTypeParameterInstantiation(args) : null,
    ),
  ComponentType: (args, imports) =>
    t.tsTypeReference(
      t.identifier(imports.needType(DOM, 'Component')),
      args.length ? t.tsTypeParameterInstantiation(args) : null,
    ),
  FC: (args, imports) =>
    t.tsTypeReference(
      t.identifier(imports.needType(DOM, 'Component')),
      args.length ? t.tsTypeParameterInstantiation(args) : null,
    ),
  FunctionComponent: (args, imports) =>
    t.tsTypeReference(
      t.identifier(imports.needType(DOM, 'Component')),
      args.length ? t.tsTypeParameterInstantiation(args) : null,
    ),
  PropsWithChildren: (args, imports) =>
    t.tsIntersectionType([
      args[0] ?? t.tsTypeLiteral([]),
      t.tsTypeLiteral([
        Object.assign(
          t.tsPropertySignature(
            t.identifier('children'),
            t.tsTypeAnnotation(
              t.tsTypeReference(t.identifier(imports.needType(DOM, 'Child'))),
            ),
          ),
          { optional: true },
        ),
      ]),
    ]),
  CSSProperties: (_, imports) =>
    t.tsTypeReference(
      t.tsQualifiedName(
        t.identifier(imports.needType(DOM, 'JSX')),
        t.identifier('Style'),
      ),
    ),
  RefObject: (args) =>
    t.tsTypeLiteral([
      t.tsPropertySignature(
        t.identifier('current'),
        t.tsTypeAnnotation(
          t.tsUnionType([args[0] ?? t.tsUnknownKeyword(), t.tsNullKeyword()]),
        ),
      ),
    ]),
  MutableRefObject: (args) =>
    t.tsTypeLiteral([
      t.tsPropertySignature(
        t.identifier('current'),
        t.tsTypeAnnotation(args[0] ?? t.tsUnknownKeyword()),
      ),
    ]),
  SetStateAction: (args) => args[0] ?? t.tsUnknownKeyword(),
  Dispatch: (args) => {
    const value = args[0] ?? t.tsUnknownKeyword()
    const parameter = t.identifier('value')
    parameter.typeAnnotation = t.tsTypeAnnotation(value)
    return t.tsFunctionType(
      null,
      [parameter],
      t.tsTypeAnnotation(t.tsVoidKeyword()),
    )
  },
  HTMLAttributes: (args, imports) =>
    t.tsTypeReference(
      t.tsQualifiedName(
        t.identifier(imports.needType(DOM, 'JSX')),
        t.identifier('Html'),
      ),
      t.tsTypeParameterInstantiation([
        args[0] ?? t.tsTypeReference(t.identifier('HTMLElement')),
      ]),
    ),
  ComponentProps: (args, imports) => {
    const [target] = args
    if (
      target &&
      t.isTSLiteralType(target) &&
      t.isStringLiteral(target.literal)
    )
      return t.tsIndexedAccessType(
        t.tsTypeReference(
          t.tsQualifiedName(
            t.identifier(imports.needType(DOM, 'JSX')),
            t.identifier('IntrinsicElements'),
          ),
        ),
        target,
      )
    if (target && t.isTSTypeQuery(target))
      return t.tsIndexedAccessType(
        t.tsTypeReference(
          t.identifier('Parameters'),
          t.tsTypeParameterInstantiation([target]),
        ),
        t.tsLiteralType(t.numericLiteral(0)),
      )
    return null
  },
}
TYPE_MAP.ComponentPropsWithoutRef = TYPE_MAP.ComponentProps as NonNullable<
  (typeof TYPE_MAP)['ComponentProps']
>
TYPE_MAP.ComponentPropsWithRef = TYPE_MAP.ComponentProps as NonNullable<
  (typeof TYPE_MAP)['ComponentProps']
>
TYPE_MAP.VFC = TYPE_MAP.FC as NonNullable<(typeof TYPE_MAP)['FC']>
for (const [name, dom] of Object.entries(TYPE_EVENTS)) {
  TYPE_MAP[name] = () => t.tsTypeReference(t.identifier(dom))
  TYPE_MAP[name.replace(/Event$/, 'EventHandler')] = () => {
    const parameter = t.identifier('event')
    parameter.typeAnnotation = t.tsTypeAnnotation(
      t.tsTypeReference(t.identifier(dom)),
    )
    return t.tsFunctionType(
      null,
      [parameter],
      t.tsTypeAnnotation(t.tsVoidKeyword()),
    )
  }
}
for (const name of [
  'ButtonHTMLAttributes',
  'InputHTMLAttributes',
  'AnchorHTMLAttributes',
  'FormHTMLAttributes',
  'ImgHTMLAttributes',
  'LabelHTMLAttributes',
  'SelectHTMLAttributes',
  'TextareaHTMLAttributes',
  'AllHTMLAttributes',
  'DetailedHTMLProps',
  'SVGProps',
])
  TYPE_MAP[name] = TYPE_MAP.HTMLAttributes as NonNullable<
    (typeof TYPE_MAP)['HTMLAttributes']
  >

function convertTypes(
  program: NodePath<t.Program>,
  reactImports: ReactImports,
  imports: ImportSet,
  log: TodoLog,
): void {
  // Mapped types may reuse a React type's name for the DOM type (MouseEvent).
  const produced = new WeakSet<t.Node>()
  program.traverse({
    TSTypeReference: {
      exit(path) {
        if (produced.has(path.node)) return
        const typeName = path.node.typeName
        let name: string | null = null
        if (t.isIdentifier(typeName) && reactImports.named.has(typeName.name))
          name = reactImports.named.get(typeName.name) ?? null
        else if (
          t.isTSQualifiedName(typeName) &&
          t.isIdentifier(typeName.left) &&
          reactImports.namespaces.has(typeName.left.name)
        )
          name = typeName.right.name
        else if (
          t.isTSQualifiedName(typeName) &&
          t.isIdentifier(typeName.left, { name: 'JSX' }) &&
          !path.scope.hasBinding('JSX')
        ) {
          // The global JSX namespace is React's; Benos exports its own.
          imports.needType(DOM, 'JSX')
          return
        }
        if (!name) return
        const args = path.node.typeArguments?.params ?? []
        const mapped = TYPE_MAP[name]?.(args, imports)
        if (mapped) {
          t.traverseFast(mapped, (node) => {
            produced.add(node)
          })
          path.replaceWith(mapped)
        } else
          log.add(path, `React type ${name} has no automatic Benos equivalent`)
      },
    },
  })
}

/** `createRoot(el).render(<App />)` and `ReactDOM.render(<App />, el)` → `render(() => <App />, el)`. */
function convertEntry(
  program: NodePath<t.Program>,
  reactImports: ReactImports,
  imports: ImportSet,
  log: TodoLog,
): void {
  program.traverse({
    CallExpression(path) {
      const callee = path.node.callee
      const name = reactName(callee, reactImports, path.scope)
      if (name === 'render' && path.node.arguments.length >= 2) {
        const [app, host] = path.node.arguments as [t.Expression, t.Expression]
        path.replaceWith(
          t.callExpression(t.identifier(imports.need(DOM, 'render')), [
            t.arrowFunctionExpression([], app),
            host,
          ]),
        )
        return
      }
      if (name === 'createPortal') {
        const [children, target] = path.node.arguments as [
          t.Expression,
          t.Expression,
        ]
        const portal = imports.need(DOM, 'Portal')
        path.replaceWith(
          element(
            portal,
            [jsxAttribute('mount', target)],
            [asJsxChild(children)],
          ),
        )
        return
      }
      if (name === 'hydrateRoot' || name === 'hydrate') {
        log.add(
          path,
          'hydration: use hydrate from @benosjs/dom/hydrate with @benosjs/server output',
        )
        return
      }
      if (
        !t.isMemberExpression(callee) ||
        !t.isIdentifier(callee.property, { name: 'render' })
      )
        return
      const [app] = path.node.arguments
      if (!app || !t.isExpression(app)) return
      let host: t.Expression | null = null
      if (
        t.isCallExpression(callee.object) &&
        reactName(callee.object.callee, reactImports, path.scope) ===
          'createRoot'
      )
        host = callee.object.arguments[0] as t.Expression
      else if (t.isIdentifier(callee.object)) {
        const binding = path.scope.getBinding(callee.object.name)
        const init = binding?.path.isVariableDeclarator()
          ? binding.path.node.init
          : null
        if (
          init &&
          t.isCallExpression(init) &&
          reactName(
            init.callee,
            reactImports,
            binding?.path.scope ?? path.scope,
          ) === 'createRoot'
        ) {
          host = init.arguments[0] as t.Expression
          if (binding && binding.referencePaths.length === 1)
            binding.path.remove()
        }
      }
      if (!host) return
      path.replaceWith(
        t.callExpression(t.identifier(imports.need(DOM, 'render')), [
          t.arrowFunctionExpression([], app),
          host,
        ]),
      )
    },
  })
}

/** Components from React libraries become fromReact islands; hooks and context-bound libraries are flagged. */
function bridgeLibraries(
  program: NodePath<t.Program>,
  imports: ImportSet,
  log: TodoLog,
): number {
  let bridged = 0
  for (const statement of program.get('body')) {
    if (!statement.isImportDeclaration()) continue
    const source = statement.node.source.value
    if (
      REACT_MODULES.has(source) ||
      source.startsWith('react/') ||
      !REACT_LIBRARY.test(source) ||
      source.startsWith('@benosjs/') ||
      /^(\.|@\/|~\/|#)/.test(source)
    )
      continue
    const contextBound = CONTEXT_LIBRARIES.test(source)
    for (const specifier of statement.node.specifiers) {
      const local = specifier.local.name
      const binding = statement.scope.getBinding(local)
      if (!binding?.referenced) continue
      const jsxOnly = binding.referencePaths.every(
        (reference) =>
          reference.parentPath?.isJSXOpeningElement() ||
          reference.parentPath?.isJSXClosingElement(),
      )
      if (contextBound || !jsxOnly || !isCapitalized(local)) {
        for (const reference of binding.referencePaths)
          log.add(
            reference,
            `${local} from ${source} is React-only: port it, or wrap a component with fromReact from @benosjs/react`,
          )
        continue
      }
      const alias = `React${local}`
      specifier.local = t.identifier(alias)
      const bridge = t.variableDeclaration('const', [
        t.variableDeclarator(
          t.identifier(local),
          t.callExpression(
            t.identifier(imports.need('@benosjs/react', 'fromReact')),
            [t.identifier(alias)],
          ),
        ),
      ])
      let last: NodePath = statement
      for (const sibling of program.get('body'))
        if (sibling.isImportDeclaration()) last = sibling
      last.insertAfter(bridge)
      bridged++
    }
  }
  return bridged
}

function convertClassComponents(
  classes: ReturnType<typeof findComponents>['classes'],
  log: TodoLog,
): ComponentReport[] {
  return classes.map((item) => {
    const message =
      'class component: rewrite as a function component (state → signal, lifecycle → onMount/onCleanup)'
    log.add(item.path, message)
    return { name: item.name, line: item.line, clean: false, todos: [message] }
  })
}

function flagRemaining(
  program: NodePath<t.Program>,
  reactImports: ReactImports,
  log: TodoLog,
): void {
  program.scope.crawl()
  for (const declaration of reactImports.declarations) {
    if (declaration.removed) continue
    const keep: (
      t.ImportSpecifier | t.ImportDefaultSpecifier | t.ImportNamespaceSpecifier
    )[] = []
    for (const specifier of declaration.node.specifiers) {
      const binding = declaration.scope.getBinding(specifier.local.name)
      const references =
        binding?.referencePaths.filter(
          (reference) =>
            !reference.findParent((parent) => parent.isImportDeclaration()),
        ) ?? []
      if (!references.length) continue
      keep.push(specifier)
      for (const reference of references) {
        const property =
          reference.parentPath?.isMemberExpression() &&
          t.isIdentifier(reference.parentPath.node.property)
            ? `.${reference.parentPath.node.property.name}`
            : ''
        const imported = t.isImportSpecifier(specifier)
          ? t.isIdentifier(specifier.imported)
            ? specifier.imported.name
            : specifier.imported.value
          : specifier.local.name
        if (imported === 'createContext') continue
        log.add(
          reference,
          `${imported}${property} from ${declaration.node.source.value} has no automatic Benos equivalent`,
        )
      }
    }
    if (keep.length) declaration.node.specifiers = keep
    else declaration.remove()
  }
}

/** `Component.defaultProps = {...}` → `const props = mergeProps({...}, rawProps)` in the component. */
function convertDefaultProps(
  program: NodePath<t.Program>,
  components: readonly ComponentInfo[],
  imports: ImportSet,
  log: TodoLog,
): Map<ComponentInfo, string> {
  const merged = new Map<ComponentInfo, string>()
  for (const statement of program.get('body')) {
    if (!statement.isExpressionStatement()) continue
    const expression = statement.node.expression
    if (
      !t.isAssignmentExpression(expression, { operator: '=' }) ||
      !t.isMemberExpression(expression.left) ||
      !t.isIdentifier(expression.left.object) ||
      !t.isIdentifier(expression.left.property, { name: 'defaultProps' })
    )
      continue
    const name = expression.left.object.name
    const component = components.find(
      (item) => item.name === name && item.kind === 'component',
    )
    if (!component) continue
    const [param] = component.path.get('params')
    const defaults = expression.right
    if (param?.isObjectPattern() && t.isObjectExpression(defaults)) {
      // Move each default into the destructuring; convertProps turns it into `props.x ?? default`.
      const pattern = param.node
      const hasRest = pattern.properties.some((property) =>
        t.isRestElement(property),
      )
      let moved = true
      for (const entry of defaults.properties) {
        const key =
          t.isObjectProperty(entry) &&
          !entry.computed &&
          t.isIdentifier(entry.key)
            ? entry.key.name
            : null
        const target = key
          ? pattern.properties.find(
              (property): property is t.ObjectProperty =>
                t.isObjectProperty(property) &&
                t.isIdentifier(property.key, { name: key }),
            )
          : undefined
        if (
          target &&
          t.isIdentifier(target.value) &&
          t.isObjectProperty(entry)
        ) {
          target.value = t.assignmentPattern(
            target.value,
            entry.value as t.Expression,
          )
          target.shorthand = false
        } else if (!target && !hasRest && key) continue
        else moved = false
      }
      if (moved) statement.remove()
      else
        log.add(
          statement,
          'defaultProps: give each prop a default in the destructuring',
        )
      continue
    }
    if (!param?.isIdentifier()) {
      log.add(
        statement,
        'defaultProps: give each prop a default in the destructuring',
      )
      continue
    }
    const original = param.node.name
    const raw = component.path.scope
      .generateUid(`${original}Input`)
      .replace(/^_/, '')
    component.path.scope.rename(original, raw)
    const body = ensureBlockBody(component.path)
    body.unshiftContainer(
      'body',
      t.variableDeclaration('const', [
        t.variableDeclarator(
          t.identifier(original),
          t.callExpression(t.identifier(imports.need(DOM, 'mergeProps')), [
            expression.right as t.Expression,
            t.identifier(raw),
          ]),
        ),
      ]),
    )
    statement.remove()
    component.path.scope.crawl()
    merged.set(component, original)
  }
  return merged
}

export function transformReact(
  source: string,
  options: TransformOptions = {},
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
  const reactImports = collectImports(program)
  let hasJsx = false
  traverse(ast, {
    'JSXElement|JSXFragment'(path) {
      hasJsx = true
      path.stop()
    },
  })
  const { components, classes } = findComponents(program)
  const log = new TodoLog(components)
  if (!reactImports.declarations.length && !hasJsx)
    return finish(ast, source, components, log, false)

  const imports = new ImportSet()
  const refs = new Set<t.Node>()
  // createContext from react becomes Benos createContext.
  for (const [local, imported] of reactImports.named)
    if (imported === 'createContext')
      for (const reference of bindingReferences(program.scope, local)) {
        reference.replaceWith(t.identifier(imports.need(CORE, 'createContext')))
      }
  const defaults = convertDefaultProps(program, components, imports, log)
  const reactives = new Map<ComponentInfo, Reactive>()
  for (const component of components) {
    const reactive: Reactive = {
      accessors: new Set(),
      accessorBindings: [],
      props: new Set(),
      refs,
    }
    const merged = defaults.get(component)
    if (merged) {
      const binding = component.path.scope.getBinding(merged)
      if (binding) reactive.props.add(binding.identifier)
    }
    if (component.kind === 'component')
      convertProps(component, imports, log, reactive)
    convertHooks(component, reactImports, imports, log, reactive)
    program.scope.crawl()
    if (component.kind === 'component') {
      convertEarlyReturns(component, imports, reactive, log)
      program.scope.crawl()
      flagSetupReads(component, reactive, log)
    }
    reactives.set(component, reactive)
  }
  // memo(Component) → Component
  program.traverse({
    CallExpression(path) {
      const name = reactName(path.node.callee, reactImports, path.scope)
      const [argument] = path.node.arguments
      if (name === 'memo' && argument && t.isExpression(argument))
        path.replaceWith(argument)
      if (name === 'forwardRef' && argument && t.isExpression(argument))
        path.replaceWith(argument)
    },
  })
  program.scope.crawl()
  convertJsx(program, reactImports, imports, log, refs, reactives)
  convertEntry(program, reactImports, imports, log)
  convertTypes(program, reactImports, imports, log)
  bridgeLibraries(program, imports, log)
  // react-* libraries were bridged or flagged above; flag other packages' components.
  flagPackageComponents(
    program,
    log,
    'React',
    (source) => REACT_MODULES.has(source) || REACT_LIBRARY.test(source),
  )
  const classReports = convertClassComponents(classes, log)
  flagRemaining(program, reactImports, log)
  imports.apply(program)
  const result = finish(ast, source, components, log, true)
  return {
    ...result,
    components: [...result.components, ...classReports].sort(
      (a, b) => a.line - b.line,
    ),
  }
}

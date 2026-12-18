import { parse } from '@babel/parser'
import type * as t from '@babel/types'

/** Parses module source with the syntax its extension allows. */
export function parseModule(code: string, file: string): t.File {
  const clean = file.split('?', 1)[0] ?? file
  const plugins: ('typescript' | 'jsx')[] = /\.tsx$/.test(clean)
    ? ['typescript', 'jsx']
    : /\.(?:mts|cts|ts)$/.test(clean)
      ? ['typescript']
      : ['jsx']
  return parse(code, {
    sourceType: 'module',
    plugins,
    errorRecovery: false,
  }) as unknown as t.File
}

/** The value exports of a module (type-only exports excluded). */
export function exportNames(program: t.Program): string[] {
  const names: string[] = []
  for (const statement of program.body) {
    if (statement.type === 'ExportDefaultDeclaration') names.push('default')
    else if (statement.type === 'ExportNamedDeclaration') {
      if (statement.exportKind === 'type') continue
      const declaration = statement.declaration
      if (declaration) {
        if (
          (declaration.type === 'FunctionDeclaration' ||
            declaration.type === 'ClassDeclaration') &&
          declaration.id
        )
          names.push(declaration.id.name)
        else if (declaration.type === 'VariableDeclaration')
          for (const item of declaration.declarations)
            if (item.id.type === 'Identifier') names.push(item.id.name)
      }
      for (const specifier of statement.specifiers) {
        if (specifier.type !== 'ExportSpecifier') continue
        if (specifier.exportKind === 'type') continue
        names.push(
          specifier.exported.type === 'Identifier'
            ? specifier.exported.name
            : specifier.exported.value,
        )
      }
    }
  }
  return names
}

type AnyNode = t.Node & Record<string, unknown>

/** Calls `visit` for every node below `node`, with its parent. */
export function walk(
  node: t.Node,
  visit: (node: t.Node, parent: t.Node | null, key: string) => void,
  parent: t.Node | null = null,
  key = '',
): void {
  visit(node, parent, key)
  for (const field of Object.keys(node)) {
    if (
      field === 'loc' ||
      field === 'leadingComments' ||
      field === 'trailingComments' ||
      field === 'innerComments' ||
      field === 'extra'
    )
      continue
    const value = (node as AnyNode)[field]
    if (Array.isArray(value)) {
      for (const item of value)
        if (item && typeof item === 'object' && typeof item.type === 'string')
          walk(item as t.Node, visit, node, field)
    } else if (
      value &&
      typeof value === 'object' &&
      typeof (value as { type?: unknown }).type === 'string'
    )
      walk(value as t.Node, visit, node, field)
  }
}

/**
 * Names referenced inside `node`: identifiers in value or type position and
 * JSX tag names, but not declaration names, non-computed member properties,
 * or object keys. Shadowed names count too, which only ever keeps more code.
 */
export function referencedNames(node: t.Node): Map<string, number> {
  const counts = new Map<string, number>()
  const add = (name: string) => counts.set(name, (counts.get(name) ?? 0) + 1)
  walk(node, (child, parent, key) => {
    if (child.type === 'JSXIdentifier') {
      if (parent?.type === 'JSXAttribute' && key === 'name') return
      if (parent?.type === 'JSXMemberExpression' && key === 'property') return
      add(child.name)
      return
    }
    if (child.type !== 'Identifier') return
    if (!parent) return add(child.name)
    switch (parent.type) {
      case 'MemberExpression':
      case 'OptionalMemberExpression':
        if (key === 'property' && !parent.computed) return
        break
      case 'ObjectProperty':
      case 'ObjectMethod':
      case 'ClassProperty':
      case 'ClassMethod':
      case 'TSPropertySignature':
        if (key === 'key' && !parent.computed) return
        break
      case 'VariableDeclarator':
      case 'FunctionDeclaration':
      case 'ClassDeclaration':
        if (key === 'id') return
        break
      case 'ImportSpecifier':
      case 'ImportDefaultSpecifier':
      case 'ImportNamespaceSpecifier':
        return
      case 'ExportSpecifier':
        if (key === 'exported') return
        break
      case 'LabeledStatement':
      case 'BreakStatement':
      case 'ContinueStatement':
        return
    }
    add(child.name)
  })
  return counts
}

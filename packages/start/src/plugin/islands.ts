import type * as t from '@babel/types'
import { parseModule, walk } from './parse.js'
import { shortHash } from './scan.js'

export interface IslandCall {
  /** Where `, "<id>"` goes: just after the component argument. */
  insertAt: number
  id: string
}

/**
 * The `island(Component)` calls of a module, where `island` is imported
 * from `@benosjs/start`. Each gets an id from the file path and its order,
 * so the server and client builds agree without coordination.
 */
export function findIslandCalls(
  code: string,
  file: string,
  rel: string,
): IslandCall[] {
  if (!code.includes('island') || !code.includes('@benosjs/start')) return []
  let program: t.Program
  try {
    program = parseModule(code, file).program
  } catch {
    return []
  }
  const local = new Set<string>()
  for (const statement of program.body) {
    if (statement.type !== 'ImportDeclaration') continue
    if (statement.source.value !== '@benosjs/start') continue
    for (const specifier of statement.specifiers)
      if (
        specifier.type === 'ImportSpecifier' &&
        (specifier.imported.type === 'Identifier'
          ? specifier.imported.name
          : specifier.imported.value) === 'island'
      )
        local.add(specifier.local.name)
  }
  if (local.size === 0) return []
  const calls: IslandCall[] = []
  walk(program, (node) => {
    if (
      node.type !== 'CallExpression' ||
      node.callee.type !== 'Identifier' ||
      !local.has(node.callee.name) ||
      node.arguments.length !== 1
    )
      return
    const end = node.arguments[0]?.end
    if (typeof end === 'number') calls.push({ insertAt: end, id: '' })
  })
  calls.sort((a, b) => a.insertAt - b.insertAt)
  calls.forEach((call, index) => {
    call.id = `i${shortHash(`${rel}#${index}`)}`
  })
  return calls
}

/** The module with an id argument added to each `island()` call. */
export function addIslandIds(
  code: string,
  calls: readonly IslandCall[],
): string {
  let out = code
  for (const call of [...calls].sort((a, b) => b.insertAt - a.insertAt))
    out = `${out.slice(0, call.insertAt)}, ${JSON.stringify(call.id)}${out.slice(call.insertAt)}`
  return out
}

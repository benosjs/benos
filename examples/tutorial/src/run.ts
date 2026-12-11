import * as core from '@benosjs/core'
import * as dom from '@benosjs/dom'
import * as domInternal from '@benosjs/dom/internal'
import * as async from '@benosjs/async'
import { transformJsx } from '@benosjs/compiler'

const modules: Record<string, Record<string, unknown>> = {
  '@benosjs/core': core,
  '@benosjs/dom': dom,
  '@benosjs/dom/internal': domInternal,
  '@benosjs/async': async,
}

/**
 * Compiles the reader's code with the real compiler and turns its imports
 * and exports into plain bindings, so it runs without a module loader.
 */
let runs = 0

export function compile(source: string): () => dom.Child {
  // The DOM runtime caches templates by id, and an id is the file name plus
  // a source position: every compile needs its own file name.
  const { code, diagnostics } = transformJsx(source, {
    filename: `lesson-${++runs}.jsx`,
    development: true,
    typescript: 'preserve',
  })
  const warnings = diagnostics.filter((item) => item.severity === 'error')
  if (warnings.length)
    throw new Error(warnings.map((item) => item.message).join('\n'))
  let body = code.replace(
    /^import\s*\{([\s\S]*?)\}\s*from\s*["']([^"']+)["'];?$/gm,
    (_, names: string, from: string) => {
      if (!(from in modules))
        throw new Error(
          `The tutorial can import only ${Object.keys(modules).join(', ')}`,
        )
      const bindings = names
        .split(',')
        .map((name) => name.trim())
        .filter(Boolean)
        .map((name) => name.replace(/\s+as\s+/, ': '))
        .join(', ')
      return `const { ${bindings} } = __modules[${JSON.stringify(from)}];`
    },
  )
  if (/^\s*import\s/m.test(body))
    throw new Error('Use named imports: import { signal } from "@benosjs/core"')
  body = body
    .replace(
      /^export\s+default\s+function\s+(\w+)/m,
      'const __default = function $1',
    )
    .replace(/^export\s+default\s+/m, 'const __default = ')
    .replace(/^export\s+/gm, '')
  const factory = new Function(
    '__modules',
    `${body}\nreturn typeof App === 'function' ? App : typeof __default === 'function' ? __default : undefined`,
  ) as (modules: unknown) => (() => dom.Child) | undefined
  const app = factory(modules)
  if (!app) throw new Error('Export a component named App.')
  return () => dom.jsx(app, {})
}

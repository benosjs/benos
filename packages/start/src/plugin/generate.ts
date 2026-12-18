import type { DirectoryNode, PageFile, RouteFile, RouteTree } from './scan.js'

const str = (value: string): string => JSON.stringify(value)

/** A route's ref expression: `route(path)` with the generated loader when the module exports one. */
function refExpression(path: string, file: RouteFile): string {
  return file.exports.includes('loader')
    ? `__route(${str(path)}, { loader: __loader(${str(file.id)}) })`
    : `__route(${str(path)})`
}

interface Context {
  /** Route ids of the enclosing layouts. */
  layouts: string[]
  /** Import name of the nearest `_error.tsx`, if any. */
  error: string | undefined
}

/**
 * The routes module for one environment: route references, the router tree
 * built with `route()` and `mountRoute()` (pages and layouts lazy loaded),
 * the page table the handler matches against, and the typed `routes` object.
 */
export function generateRoutesModule(
  tree: RouteTree,
  environment: 'client' | 'server',
): string {
  const imports: string[] = [
    `import { jsx as __jsx } from '@benosjs/dom'`,
    `import { createRouter as __createRouter, mountRoute as __mount, route as __route } from '@benosjs/router'`,
    environment === 'server'
      ? `import { serverLoad as __load } from '@benosjs/start/server'`
      : `import { clientLoad as __load } from '@benosjs/start/client'`,
  ]
  const modules: string[] = []
  const refs: string[] = []
  const pages: string[] = []
  let errorCount = 0

  for (const file of tree.files.values()) {
    if (/\/_(?:error|404)\.[^/]+$/.test(file.rel)) continue
    modules.push(`  ${str(file.id)}: () => import(${str(file.file)}),`)
  }

  const errorImport = (file: RouteFile): string => {
    const name = `__error${errorCount++}`
    imports.push(`import ${name} from ${str(file.file)}`)
    return name
  }
  const errorOption = (name: string | undefined): string =>
    name ? `, error: (props) => __jsx(${name}, props)` : ''

  const pageNode = (
    page: PageFile,
    context: Context,
    isIndex: boolean,
  ): string => {
    refs.push(`  ${str(page.id)}: ${refExpression(page.path, page)},`)
    pages.push(
      `  { id: ${str(page.id)}, pattern: ${str(page.path)}, branch: ${JSON.stringify([...context.layouts, page.id])} },`,
    )
    return `__mount(refs[${str(page.id)}], { lazy: __modules[${str(page.id)}]${isIndex ? ', index: true' : ''}${errorOption(context.error)} })`
  }

  const directory = (node: DirectoryNode, context: Context): string[] => {
    const ownError = node.error ? errorImport(node.error) : undefined
    const nearest = ownError ?? context.error
    if (node.layout) {
      refs.push(
        `  ${str(node.layout.id)}: ${refExpression(node.path, node.layout)},`,
      )
      const inner: Context = {
        layouts: [...context.layouts, node.layout.id],
        error: nearest,
      }
      const children = [
        ...node.pages.map((page) => pageNode(page, inner, page.index)),
        ...node.children.flatMap((child) => directory(child, inner)),
      ]
      // A layout's own failure goes to the error view above it, or its own
      // when nothing is above (the root layout).
      return [
        `__mount(refs[${str(node.layout.id)}], { lazy: __modules[${str(node.layout.id)}]${errorOption(context.error ?? ownError)}, children: [\n    ${children.join(',\n    ')}\n  ] })`,
      ]
    }
    const inner: Context = { layouts: context.layouts, error: nearest }
    return [
      ...node.pages.map((page) => pageNode(page, inner, false)),
      ...node.children.flatMap((child) => directory(child, inner)),
    ]
  }

  const tree0 = directory(tree.root, { layouts: [], error: undefined })
  const notFound = tree.root.notFound
  if (notFound) imports.push(`import __notFound from ${str(notFound.file)}`)

  return `${imports.join('\n')}

const __modules = {
${modules.join('\n')}
}
const __loader = (id) => (context) => __load(id, __modules[id], context)

export const refs = {
${refs.join('\n')}
}

export const pages = [
${pages.join('\n')}
]

export const modules = __modules

const __tree = [
  ${tree0.join(',\n  ')}
]

export function createRouter(history, context) {
  return __createRouter({ history, routes: __tree, context${notFound ? ', notFound: () => __jsx(__notFound, {})' : ''} })
}

export const routes = ${routesObject(tree.root, '')}
`
}

/** The typed `routes` object: directories nest, pages are refs, a layout is `$layout`. */
function routesObject(node: DirectoryNode, indent: string): string {
  const lines: string[] = []
  const inner = `${indent}  `
  if (node.layout) lines.push(`${inner}$layout: refs[${str(node.layout.id)}],`)
  for (const page of node.pages)
    lines.push(`${inner}${page.key}: refs[${str(page.id)}],`)
  for (const child of node.children)
    lines.push(`${inner}${child.key}: ${routesObject(child, inner)},`)
  return `{\n${lines.join('\n')}\n${indent}}`
}

/** `src/routes/projects/[id].tsx` → `../src/routes/projects/[id]` from `.benos/`. */
const typeImport = (file: RouteFile): string =>
  `typeof import(${str(`../${file.rel.replace(/\.(?:tsx|ts|jsx|js)$/, '')}`)})`

function refType(path: string, file: RouteFile): string {
  return file.exports.includes('loader')
    ? `RouteRef<${str(path)}, never, LoaderData<${typeImport(file)}>>`
    : `RouteRef<${str(path)}>`
}

function routesType(node: DirectoryNode, indent: string): string {
  const lines: string[] = []
  const inner = `${indent}  `
  if (node.layout)
    lines.push(`${inner}$layout: ${refType(node.path, node.layout)}`)
  for (const page of node.pages)
    lines.push(`${inner}${page.key}: ${refType(page.path, page)}`)
  for (const child of node.children)
    lines.push(`${inner}${child.key}: ${routesType(child, inner)}`)
  return `{\n${lines.join('\n')}\n${indent}}`
}

/** `.benos/routes.d.ts`: augments `Register` with the routes and each page's actions. */
export function generateTypes(tree: RouteTree): string {
  const actions = tree.pages
    .filter((page) => page.exports.includes('actions'))
    .map((page) => `      ${str(page.path)}: ${typeImport(page)}['actions']`)
  return `// Generated by @benosjs/start from src/routes. Do not edit.
import type { RouteRef } from '@benosjs/router'
import type { LoaderData } from '@benosjs/start'

declare module '@benosjs/start' {
  interface Register {
    routes: ${routesType(tree.root, '    ')}
    actions: {
${actions.join('\n')}
    }
  }
}

export {}
`
}

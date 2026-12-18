import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { exportNames, parseModule } from './parse.js'

/** A short stable id: the first 8 hex digits of SHA-256 over `input`. */
export function shortHash(input: string): string {
  return createHash('sha256').update(input).digest('hex').slice(0, 8)
}

const MODULE = /\.(?:tsx|ts|jsx|js)$/
const IGNORED = /\.(?:test|spec)\.[^.]+$|\.server\.[^.]+$|\.d\.ts$/

export interface RouteFile {
  /** Absolute path. */
  file: string
  /** Path from the project root with forward slashes, such as `src/routes/about.tsx`. */
  rel: string
  /** Route id: `r` + hash of `rel`. */
  id: string
  /** Value exports of the module. */
  exports: readonly string[]
}

export interface PageFile extends RouteFile {
  /** Router path, such as `/projects/:id`. */
  path: string
  /** Key in the typed `routes` object: `index`, `about`, `id`, `rest`. */
  key: string
  /** `index.tsx` of its directory. */
  index: boolean
}

export interface DirectoryNode {
  /** Directory path below `src/routes`, `''` for the root. */
  dir: string
  /** Key of the directory in the typed `routes` object. */
  key: string
  /** Router path of the directory. */
  path: string
  layout?: RouteFile
  error?: RouteFile
  notFound?: RouteFile
  pages: PageFile[]
  children: DirectoryNode[]
}

export interface RouteTree {
  root: DirectoryNode
  /** Every page, depth first. */
  pages: PageFile[]
  /** Every route file by id. */
  files: Map<string, RouteFile>
}

/** `[id]` → `:id`, `[...rest]` → `*rest`, plain names unchanged. */
function segmentOf(
  name: string,
  location: string,
): { segment: string; key: string } {
  const splat = /^\[\.\.\.([A-Za-z_$][\w$]*)\]$/.exec(name)
  if (splat?.[1]) return { segment: `*${splat[1]}`, key: splat[1] }
  const param = /^\[([A-Za-z_$][\w$]*)\]$/.exec(name)
  if (param?.[1]) return { segment: `:${param[1]}`, key: param[1] }
  if (/[[\]:*]/.test(name) || !name)
    throw new Error(
      `Benos Start: invalid route segment "${name}" in ${location}`,
    )
  return { segment: name, key: keyOf(name) }
}

/** `about-us` → `aboutUs`; keys that are not identifiers are prefixed. */
function keyOf(name: string): string {
  const camel = name.replace(/[-_.]+([A-Za-z0-9])/g, (_, c: string) =>
    c.toUpperCase(),
  )
  return /^[A-Za-z_$][\w$]*$/.test(camel)
    ? camel
    : `_${camel.replace(/[^\w$]/g, '_')}`
}

const join2 = (base: string, segment: string): string =>
  base === '/' ? `/${segment}` : `${base}/${segment}`

/** Reads `src/routes` into a directory tree. Throws on conflicting or invalid files. */
export function scanRoutes(root: string, routesDir: string): RouteTree {
  const files = new Map<string, RouteFile>()
  const pages: PageFile[] = []
  const seenPaths = new Map<string, string>()

  const fileOf = (file: string): RouteFile => {
    const rel = relative(root, file).split(sep).join('/')
    const source = readFileSync(file, 'utf8')
    let names: string[]
    try {
      names = exportNames(parseModule(source, file).program)
    } catch (error) {
      throw new Error(
        `Benos Start could not parse ${rel}: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      )
    }
    const entry: RouteFile = {
      file,
      rel,
      id: `r${shortHash(rel)}`,
      exports: names,
    }
    files.set(entry.id, entry)
    return entry
  }

  const visit = (
    directory: string,
    dir: string,
    path: string,
    key: string,
  ): DirectoryNode => {
    const node: DirectoryNode = { dir, key, path, pages: [], children: [] }
    const names = existsSync(directory) ? readdirSync(directory).sort() : []
    for (const name of names) {
      const full = join(directory, name)
      if (statSync(full).isDirectory()) {
        if (name.startsWith('_') || name.startsWith('.')) continue
        const { segment, key: childKey } = segmentOf(name, `${dir}/${name}`)
        node.children.push(
          visit(
            full,
            dir ? `${dir}/${name}` : name,
            join2(path, segment),
            childKey,
          ),
        )
        continue
      }
      if (!MODULE.test(name) || IGNORED.test(name)) continue
      const base = name.replace(MODULE, '')
      if (base === '_layout') node.layout = fileOf(full)
      else if (base === '_error') node.error = fileOf(full)
      else if (base === '_404') {
        if (dir !== '')
          throw new Error(
            `Benos Start: _404 is only supported in src/routes itself, found ${dir}/${name}`,
          )
        node.notFound = fileOf(full)
      } else if (base.startsWith('_')) continue
      else {
        const index = base === 'index'
        const { segment, key: pageKey } = index
          ? { segment: '', key: 'index' }
          : segmentOf(base, `${dir}/${name}`)
        const pagePath = index ? path : join2(path, segment)
        const shape = pagePath
          .replace(/:[^/]+/g, ':')
          .replace(/\*[^/]+/g, '*')
          .toLowerCase()
        const previous = seenPaths.get(shape)
        const file = fileOf(full)
        if (previous)
          throw new Error(
            `Benos Start: ${file.rel} and ${previous} both map to ${pagePath}`,
          )
        seenPaths.set(shape, file.rel)
        if (!file.exports.includes('default'))
          throw new Error(
            `Benos Start: ${file.rel} has no default export (the page component)`,
          )
        const page: PageFile = { ...file, path: pagePath, key: pageKey, index }
        node.pages.push(page)
        pages.push(page)
      }
    }
    for (const child of node.children)
      if (node.pages.some((page) => page.key === child.key))
        throw new Error(
          `Benos Start: routes key "${child.key}" is both a page and a directory in ${dir || 'src/routes'}; rename one`,
        )
    return node
  }

  const rootNode = visit(routesDir, '', '/', '')
  return { root: rootNode, pages, files }
}

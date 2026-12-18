import { readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { transformReact } from './react.js'
import { transformSolid } from './solid.js'
import type { ComponentReport, TransformResult } from './shared.js'

const EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs'])
const SKIP = new Set([
  'node_modules',
  'dist',
  'build',
  '.git',
  'coverage',
  '.next',
  '.output',
  '.vinxi',
])

const USAGE = `Usage: benos-codemod <react|solid> <path...> [options]

Rewrites React or Solid components to Benos in place and reports, per
component, whether it converted without manual edits. Spots it could not
convert get a "TODO(benos-codemod):" comment. Run your formatter afterwards.

Options:
  --dry-run              Report only; do not write files
  --json <file>          Write the full report as JSON
  --solid-version <1|2>  Solid major version (default: from package.json)
  --quiet                Print only the summary
  --help                 Show this help
`

export interface FileReport {
  readonly file: string
  readonly changed: boolean
  readonly error?: string
  readonly components: readonly ComponentReport[]
  readonly todos: TransformResult['todos']
}

export interface Report {
  readonly mode: 'react' | 'solid'
  readonly files: readonly FileReport[]
  readonly components: number
  readonly clean: number
}

async function collectFiles(path: string, files: string[]): Promise<void> {
  const info = await stat(path)
  if (info.isFile()) {
    if (EXTENSIONS.has(extname(path)) && !path.endsWith('.d.ts'))
      files.push(path)
    return
  }
  for (const entry of await readdir(path, { withFileTypes: true })) {
    if (SKIP.has(entry.name) || entry.name.startsWith('.')) continue
    await collectFiles(join(path, entry.name), files)
  }
}

async function solidVersionFor(
  file: string,
  cache: Map<string, 1 | 2 | undefined>,
): Promise<1 | 2 | undefined> {
  let directory = dirname(resolve(file))
  const visited: string[] = []
  for (;;) {
    if (cache.has(directory)) {
      const value = cache.get(directory)
      for (const item of visited) cache.set(item, value)
      return value
    }
    visited.push(directory)
    try {
      const manifest = JSON.parse(
        await readFile(join(directory, 'package.json'), 'utf8'),
      ) as Record<string, Record<string, string> | undefined>
      const range =
        manifest.dependencies?.['solid-js'] ??
        manifest.devDependencies?.['solid-js'] ??
        manifest.peerDependencies?.['solid-js']
      if (range) {
        const value = /(^|[^\d])2\./.test(range) ? 2 : 1
        for (const item of visited) cache.set(item, value)
        return value
      }
    } catch {
      // no package.json here
    }
    const parent = dirname(directory)
    if (parent === directory) {
      for (const item of visited) cache.set(item, undefined)
      return undefined
    }
    directory = parent
  }
}

export async function run(
  mode: 'react' | 'solid',
  paths: readonly string[],
  options: { dryRun?: boolean; solidVersion?: 1 | 2 } = {},
): Promise<Report> {
  const files: string[] = []
  for (const path of paths) await collectFiles(resolve(path), files)
  files.sort()
  const versions = new Map<string, 1 | 2 | undefined>()
  const reports: FileReport[] = []
  for (const file of files) {
    const source = await readFile(file, 'utf8')
    let result: TransformResult
    try {
      if (mode === 'react') result = transformReact(source, { filename: file })
      else {
        const solidVersion =
          options.solidVersion ?? (await solidVersionFor(file, versions))
        result = transformSolid(
          source,
          solidVersion ? { filename: file, solidVersion } : { filename: file },
        )
      }
    } catch (error) {
      reports.push({
        file,
        changed: false,
        error: error instanceof Error ? error.message : String(error),
        components: [],
        todos: [],
      })
      continue
    }
    if (result.changed && !options.dryRun) await writeFile(file, result.code)
    reports.push({
      file,
      changed: result.changed,
      components: result.components,
      todos: result.todos,
    })
  }
  const changed = reports.filter((report) => report.changed)
  const components = changed.flatMap((report) => report.components)
  return {
    mode,
    files: reports,
    components: components.length,
    clean: components.filter((component) => component.clean).length,
  }
}

export async function main(
  argv: readonly string[],
  out: (line: string) => void = (line) => process.stdout.write(`${line}\n`),
): Promise<number> {
  const args = [...argv]
  if (!args.length || args.includes('--help') || args.includes('-h')) {
    out(USAGE)
    return args.length ? 0 : 1
  }
  const mode = args.shift()
  if (mode !== 'react' && mode !== 'solid') {
    out(`Unknown mode ${String(mode)}.\n\n${USAGE}`)
    return 1
  }
  const paths: string[] = []
  let dryRun = false
  let quiet = false
  let json: string | undefined
  let solidVersion: 1 | 2 | undefined
  while (args.length) {
    const arg = args.shift() as string
    if (arg === '--dry-run') dryRun = true
    else if (arg === '--quiet') quiet = true
    else if (arg === '--json') json = args.shift()
    else if (arg === '--solid-version') {
      const value = args.shift()
      if (value !== '1' && value !== '2') {
        out('--solid-version takes 1 or 2')
        return 1
      }
      solidVersion = value === '1' ? 1 : 2
    } else if (arg.startsWith('--')) {
      out(`Unknown option ${arg}.\n\n${USAGE}`)
      return 1
    } else paths.push(arg)
  }
  if (!paths.length) {
    out(USAGE)
    return 1
  }
  const report = await run(
    mode,
    paths,
    solidVersion ? { dryRun, solidVersion } : { dryRun },
  )
  const cwd = process.cwd()
  for (const file of report.files) {
    if (file.error) {
      out(`error      ${relative(cwd, file.file)}: ${file.error}`)
      continue
    }
    if (!file.changed || quiet) continue
    const clean = file.components.filter((component) => component.clean).length
    out(
      `${dryRun ? 'would edit' : 'edited    '} ${relative(cwd, file.file)} (${clean}/${file.components.length} components clean, ${file.todos.length} TODO)`,
    )
  }
  const changed = report.files.filter((file) => file.changed).length
  const errors = report.files.filter((file) => file.error).length
  const share = report.components
    ? ((report.clean / report.components) * 100).toFixed(1)
    : '0.0'
  out(
    `\n${changed} files ${dryRun ? 'to edit' : 'edited'}, ${errors} could not be parsed.`,
  )
  out(
    `${report.clean} of ${report.components} components (${share}%) converted without manual edits.`,
  )
  const outside = report.files.reduce(
    (sum, file) =>
      sum +
      file.todos.length -
      file.components.reduce(
        (count, component) => count + component.todos.length,
        0,
      ),
    0,
  )
  if (outside > 0)
    out(`${outside} TODOs are outside components (stores, hooks, entry files).`)
  if (json) await writeFile(json, `${JSON.stringify(report, null, 2)}\n`)
  return errors ? 2 : 0
}

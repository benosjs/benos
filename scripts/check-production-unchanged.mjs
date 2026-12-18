/* global URL */
// Proves that the runtime packages' production bundles are byte-for-byte the
// same as a base commit's (docs/architecture/devtools.md, section 1.6). It
// builds this checkout and the base in a temporary git worktree and compares
// the SHA-256 of every runtime package's `dist/js/*.production.js`.
//
//   node scripts/check-production-unchanged.mjs [base-ref] [--base-dir <path>] [--no-build]
//
// The base defaults to the merge base with `main`. `--base-dir` keeps the base
// checkout (built) at that path for reuse, for example by the development-cost
// benchmarks. Build tools (compiler, Vite plugin, ESLint plugin) are not
// compared: their own code may change; their production output is covered by
// the compiler's fixtures.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('../', import.meta.url)))
const runtimePackages = [
  'core',
  'dom',
  'async',
  'query',
  'forms',
  'router',
  'server',
  'primitives',
  'pixel',
  'start',
]

const args = process.argv.slice(2)
const flag = (name) => {
  const index = args.indexOf(name)
  if (index === -1) return undefined
  const [, value] = args.splice(index, 2)
  return value
}
const keptBase = flag('--base-dir')
const noBuild = args.includes('--no-build')
const positional = args.filter((arg) => !arg.startsWith('--'))

function run(command, commandArgs, cwd) {
  return execFileSync(command, commandArgs, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim()
}

function hashes(checkout) {
  const result = new Map()
  for (const name of runtimePackages) {
    const directory = join(checkout, 'packages', name, 'dist', 'js')
    if (!existsSync(directory))
      throw new Error(`${directory} is missing; build that checkout first`)
    for (const file of readdirSync(directory).sort()) {
      if (!file.endsWith('.production.js')) continue
      const bytes = readFileSync(join(directory, file))
      result.set(
        `${name}/${file}`,
        createHash('sha256').update(bytes).digest('hex'),
      )
    }
  }
  return result
}

const base =
  positional[0] ?? run('git', ['merge-base', 'HEAD', 'main'], root).trim()
const baseCommit = run('git', ['rev-parse', '--short', base], root)
const baseDirectory =
  keptBase ?? mkdtempSync(join(tmpdir(), 'benos-production-base-'))
const created = !existsSync(join(baseDirectory, '.git'))

try {
  if (created) {
    process.stdout.write(`Checking out ${baseCommit} in ${baseDirectory}\n`)
    run('git', ['worktree', 'add', '--detach', baseDirectory, base], root)
    run(
      'pnpm',
      ['install', '--frozen-lockfile', '--prefer-offline'],
      baseDirectory,
    )
  } else {
    const current = run('git', ['rev-parse', '--short', 'HEAD'], baseDirectory)
    if (current !== baseCommit)
      throw new Error(
        `${baseDirectory} is at ${current}, not the base ${baseCommit}`,
      )
  }
  if (created || !noBuild) {
    process.stdout.write(`Building ${baseCommit}\n`)
    run('node', ['scripts/build.mjs'], baseDirectory)
  }
  if (!noBuild) {
    process.stdout.write('Building this checkout\n')
    run('node', ['scripts/build.mjs'], root)
  }

  const before = hashes(baseDirectory)
  const after = hashes(root)
  let failed = false
  for (const file of new Set([...before.keys(), ...after.keys()])) {
    const same = before.get(file) === after.get(file)
    failed ||= !same
    if (!same)
      process.stdout.write(
        `DIFFERENT ${file}: ${before.get(file) ?? 'missing'} → ${after.get(file) ?? 'missing'}\n`,
      )
  }
  process.stdout.write(
    failed
      ? `Production bundles differ from ${baseCommit}\n`
      : `All ${after.size} runtime production bundles are byte-identical to ${baseCommit}\n`,
  )
  if (failed) process.exitCode = 1
} finally {
  if (!keptBase && created)
    run('git', ['worktree', 'remove', '--force', baseDirectory], root)
}

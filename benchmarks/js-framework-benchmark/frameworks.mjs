// Shared by run.mjs and run-table.mjs: where each adapter is built, and the
// metadata every result file records (versions, commit, machine load).
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const benchmarkRoot = fileURLToPath(new URL('.', import.meta.url))
const solid2Root = resolve(benchmarkRoot, 'solid2')

// Solid 2 adapters have their own install (solid2/package.json) so Solid 1
// and Solid 2 can be built and measured in the same rounds.
export function buildLocation(framework) {
  return framework.endsWith('solid2')
    ? { cwd: solid2Root, config: resolve(solid2Root, 'vite.config.mjs') }
    : { cwd: benchmarkRoot, config: resolve(benchmarkRoot, 'vite.config.mjs') }
}

export function buildFramework(framework, { quiet = false } = {}) {
  // A tagged variant (`benos@main`) is a saved build: never rebuilt here.
  if (framework.includes('@')) {
    if (!existsSync(resolve(benchmarkRoot, 'dist', framework)))
      throw new Error(`No saved build at dist/${framework}`)
    return
  }
  const { cwd, config } = buildLocation(framework)
  const result = spawnSync(
    'pnpm',
    ['exec', 'vite', 'build', '--config', config],
    {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, JFB_FRAMEWORK: framework },
    },
  )
  if (result.status !== 0) {
    process.stderr.write(result.stdout ?? '')
    process.stderr.write(result.stderr ?? '')
    throw new Error(`Building ${framework} failed`)
  }
  if (!quiet) process.stdout.write(result.stdout ?? '')
}

function installedVersion(root, name) {
  try {
    return JSON.parse(
      readFileSync(resolve(root, 'node_modules', name, 'package.json'), 'utf8'),
    ).version
  } catch {
    return undefined
  }
}

export function versions() {
  const main = (name) => installedVersion(benchmarkRoot, name)
  const two = (name) => installedVersion(solid2Root, name)
  return {
    benos: JSON.parse(
      readFileSync(
        resolve(benchmarkRoot, '../../packages/core/package.json'),
        'utf8',
      ),
    ).version,
    'solid-js (Solid 1)': main('solid-js'),
    'vite-plugin-solid': main('vite-plugin-solid'),
    'solid-js (Solid 2)': two('solid-js'),
    '@solidjs/web': two('@solidjs/web'),
    '@solidjs/vite-plugin': two('@solidjs/vite-plugin'),
    svelte: main('svelte'),
    '@sveltejs/vite-plugin-svelte': main('@sveltejs/vite-plugin-svelte'),
    vue: main('vue'),
    '@vitejs/plugin-vue': main('@vitejs/plugin-vue'),
    react: main('react'),
    'react-dom': main('react-dom'),
    vite: main('vite'),
  }
}

export function commit() {
  try {
    const head = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: benchmarkRoot,
      encoding: 'utf8',
    }).trim()
    const dirty = execFileSync('git', ['status', '--porcelain'], {
      cwd: benchmarkRoot,
      encoding: 'utf8',
    }).trim()
    return dirty ? `${head} (uncommitted changes)` : head
  } catch {
    return undefined
  }
}

export function load() {
  return loadavg().map((value) => Number(value.toFixed(2)))
}

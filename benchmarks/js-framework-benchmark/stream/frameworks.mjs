// Where each framework's streaming page is built, and how to build it.
// Benos, React, Vue and Svelte build with ./vite.config.mjs and the Vite in
// ../node_modules; Solid 2 builds with ../solid2/stream/vite.config.mjs and
// the Vite in ../solid2/node_modules.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const streamRoot = fileURLToPath(new URL('.', import.meta.url))
const benchmarkRoot = resolve(streamRoot, '..')
const solid2Root = resolve(benchmarkRoot, 'solid2')

export const frameworks = ['benos', 'solid2', 'react', 'vue', 'svelte']

export const labels = {
  benos: 'Benos renderToStream + Suspense + resource(ssr codec) + hydrate',
  solid2: 'Solid 2 renderToStream + Loading + async memo + hydrate',
  react: 'React 19 renderToPipeableStream + Suspense + use() + hydrateRoot',
  vue: 'Vue 3 renderToNodeStream (in-order) + Suspense + async setup + createSSRApp().mount',
  svelte:
    'Svelte 5 NOT STREAMED: data awaited, then render() in one piece + hydrate',
}

export function location(framework) {
  if (!frameworks.includes(framework))
    throw new Error(`Unknown framework ${framework}`)
  return framework === 'solid2'
    ? {
        cwd: solid2Root,
        vite: resolve(solid2Root, 'node_modules/vite/bin/vite.js'),
        config: resolve(solid2Root, 'stream/vite.config.mjs'),
        dist: resolve(solid2Root, 'stream/dist'),
      }
    : {
        cwd: benchmarkRoot,
        vite: resolve(benchmarkRoot, 'node_modules/vite/bin/vite.js'),
        config: resolve(streamRoot, 'vite.config.mjs'),
        dist: resolve(streamRoot, 'dist', framework),
      }
}

export function build(framework) {
  const { cwd, vite, config } = location(framework)
  for (const target of ['client', 'server']) {
    const result = spawnSync(
      process.execPath,
      [vite, 'build', '--config', config],
      {
        cwd,
        encoding: 'utf8',
        env: {
          ...process.env,
          NODE_ENV: 'production',
          STREAM_FRAMEWORK: framework,
          STREAM_TARGET: target,
        },
      },
    )
    if (result.status !== 0) {
      process.stderr.write(result.stdout ?? '')
      process.stderr.write(result.stderr ?? '')
      throw new Error(`Building the ${framework} ${target} failed`)
    }
  }
}

/** The client entry and every chunk it imports, as URLs, from the manifest. */
export function clientAssets(framework) {
  const { dist } = location(framework)
  const manifest = JSON.parse(
    readFileSync(resolve(dist, 'client/.vite/manifest.json'), 'utf8'),
  )
  const entry = Object.values(manifest).find((chunk) => chunk.isEntry)
  if (!entry) throw new Error(`No client entry in the ${framework} manifest`)
  const files = []
  const visit = (chunk) => {
    if (files.includes(chunk.file)) return
    files.push(chunk.file)
    for (const key of chunk.imports ?? []) visit(manifest[key])
  }
  visit(entry)
  return {
    entry: `/${entry.file}`,
    preloads: files.map((file) => `/${file}`),
  }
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
    '@benosjs/server': JSON.parse(
      readFileSync(
        resolve(benchmarkRoot, '../../packages/server/package.json'),
        'utf8',
      ),
    ).version,
    'solid-js (Solid 2)': two('solid-js'),
    '@solidjs/web': two('@solidjs/web'),
    '@solidjs/vite-plugin': two('@solidjs/vite-plugin'),
    react: main('react'),
    'react-dom': main('react-dom'),
    vue: main('vue'),
    '@vitejs/plugin-vue': main('@vitejs/plugin-vue'),
    svelte: main('svelte'),
    '@sveltejs/vite-plugin-svelte': main('@sveltejs/vite-plugin-svelte'),
    vite: main('vite'),
    'vite (Solid 2 install)': two('vite'),
  }
}

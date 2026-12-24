import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import solid from 'vite-plugin-solid'
import benos from '../../packages/vite/dist/js/index.production.js'

// `<adapter>@<tag>` names a saved build of an adapter (for example
// `benos@main`, built from another commit and copied to dist/benos@main):
// the entry is the adapter's, the output directory the tagged name's.
const variant = process.env.JFB_FRAMEWORK ?? 'benos'
const framework = variant.split('@')[0]
const root = fileURLToPath(new URL('.', import.meta.url))
const repoRoot = fileURLToPath(new URL('../../', import.meta.url))
// Row apps are src/main-<framework>.*; every other app (table-*, hello-*)
// is src/<framework>.*, with whichever extension exists.
const entry =
  framework === 'benos'
    ? '/src/main-benos.tsx'
    : (() => {
        const base = /^(table|hello)-/.test(framework)
          ? framework
          : `main-${framework}`
        const extension = ['tsx', 'ts', 'jsx', 'js'].find((candidate) =>
          existsSync(`${root}src/${base}.${candidate}`),
        )
        if (!extension) throw new Error(`No entry for ${framework} in src/`)
        return `/src/${base}.${extension}`
      })()
// The framework an app is written in decides its compiler plugin.
const family = framework.includes('benos')
  ? 'benos'
  : framework.includes('svelte')
    ? 'svelte'
    : framework.includes('vue')
      ? 'vue'
      : framework.includes('solid')
        ? 'solid'
        : 'react'

const plugins = [
  {
    name: 'select-benchmark-entry',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace('/src/main-benos.js', entry),
    },
  },
]

if (family === 'vue') plugins.push(vue())
if (family === 'svelte') plugins.push(svelte())
if (family === 'solid') plugins.push(solid())
if (family === 'benos') plugins.push(benos({ optimization: 'safe' }))

export default defineConfig({
  root,
  plugins,
  resolve: {
    // JFB_SOURCE=1 (profiling only): Benos from its TypeScript sources, so
    // function names survive in an unminified build.
    alias: process.env.JFB_SOURCE
      ? [
          ['core/internal', 'core/src/internal.ts'],
          ['core', 'core/src/index.ts'],
          ['dom/internal', 'dom/src/internal.ts'],
          ['dom', 'dom/src/index.ts'],
        ].map(([id, file]) => ({
          find: `@benosjs/${id}`,
          replacement: `${repoRoot}/packages/${file}`,
        }))
      : [
          {
            find: '@benosjs/core/internal',
            replacement: `${repoRoot}/packages/core/dist/js/internal.production.js`,
          },
          {
            find: '@benosjs/core',
            replacement: `${repoRoot}/packages/core/dist/js/index.production.js`,
          },
          {
            find: '@benosjs/dom/internal',
            replacement: `${repoRoot}/packages/dom/dist/js/internal.production.js`,
          },
          {
            find: '@benosjs/dom',
            replacement: `${repoRoot}/packages/dom/dist/js/index.production.js`,
          },
        ],
  },
  build: {
    outDir: `${root}dist/${variant}`,
    emptyOutDir: true,
    target: 'es2022',
    minify: 'esbuild',
  },
  server: {
    strictPort: true,
  },
  preview: {
    strictPort: true,
  },
})

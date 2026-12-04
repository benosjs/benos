import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// Server builds of the `bench:ssr` page (benchmarks/ssr.mjs) for Svelte, Vue,
// and React, one framework per build:
//
//   SSR_FRAMEWORK=svelte vite build --config ssr/vite.ssr.config.mjs
//
// Each page is compiled by its framework's own compiler in SSR mode: Svelte's
// server output, Vue's ssrRender templates, and React's automatic JSX runtime
// (Vite's own transform; React has no separate server compiler). The output is
// dist/<framework>/page.js in this directory, with the framework packages left
// external so they resolve to js-framework-benchmark/node_modules.
const framework = process.env.SSR_FRAMEWORK
const entries = {
  svelte: 'svelte/page.js',
  vue: 'vue/page.js',
  react: 'react/page.jsx',
}
if (!entries[framework])
  throw new Error(
    `Set SSR_FRAMEWORK to one of ${Object.keys(entries).join(', ')}`,
  )
const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  root,
  configFile: false,
  plugins:
    framework === 'svelte' ? [svelte()] : framework === 'vue' ? [vue()] : [],
  oxc:
    framework === 'react'
      ? { jsx: { runtime: 'automatic', development: false } }
      : undefined,
  build: {
    ssr: entries[framework],
    outDir: `dist/${framework}`,
    emptyOutDir: true,
    target: 'node22',
    minify: false,
  },
})

import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import benos from '../../../packages/vite/dist/js/index.production.js'

// Production builds of the streaming page for Benos, React, Vue and Svelte,
// one framework and one side per run (Solid 2 builds from
// ../solid2/stream/vite.config.mjs with its own install):
//
//   STREAM_FRAMEWORK=react STREAM_TARGET=client vite build --config stream/vite.config.mjs
//
// The client build writes a manifest so the server knows the hashed entry;
// the server build keeps the framework packages external (resolved from
// ../node_modules at run time) except Benos, whose built packages are aliased
// in and bundled.
const framework = process.env.STREAM_FRAMEWORK ?? 'benos'
const target = process.env.STREAM_TARGET ?? 'client'
const root = fileURLToPath(new URL('.', import.meta.url))
const repoRoot = fileURLToPath(new URL('../../../', import.meta.url))
const extension = framework === 'vue' || framework === 'svelte' ? 'js' : 'jsx'
const server = target === 'server'

const benosPackage = (name, file) => ({
  find: new RegExp(`^@benosjs/${name.replace('/', '\\/')}$`),
  replacement: `${repoRoot}packages/${name.split('/')[0]}/dist/js/${file}.production.js`,
})

const plugins = {
  benos: () => [benos({ optimization: 'safe' })],
  react: () => [],
  vue: () => [vue()],
  svelte: () => [svelte()],
}[framework]
if (!plugins) throw new Error(`Unknown STREAM_FRAMEWORK ${framework}`)

export default defineConfig({
  root,
  mode: 'production',
  logLevel: 'warn',
  plugins: plugins(),
  // React has no compiler plugin here: Vite's own JSX transform with the
  // automatic runtime is what @vitejs/plugin-react configures.
  ...(framework === 'react'
    ? { oxc: { jsx: { runtime: 'automatic', importSource: 'react' } } }
    : {}),
  resolve: {
    alias:
      framework === 'benos'
        ? [
            benosPackage('core/internal', 'internal'),
            benosPackage('core', 'index'),
            benosPackage('dom/internal', 'internal'),
            benosPackage('dom/hydrate', 'hydrate'),
            benosPackage('dom', 'index'),
            benosPackage('async', 'index'),
            benosPackage('server', 'index'),
          ]
        : [],
  },
  ssr: framework === 'benos' ? { noExternal: [/^@benosjs\//] } : undefined,
  build: server
    ? {
        ssr: `${framework}/server.${extension}`,
        outDir: `${root}dist/${framework}/server`,
        emptyOutDir: true,
        target: 'node22',
        minify: false,
      }
    : {
        manifest: true,
        outDir: `${root}dist/${framework}/client`,
        emptyOutDir: true,
        target: 'es2022',
        minify: 'esbuild',
        rollupOptions: { input: `${root}${framework}/client.${extension}` },
      },
})

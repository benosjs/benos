/* global URL, process */
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import benos from '../../packages/vite/dist/js/index.production.js'

const root = fileURLToPath(new URL('.', import.meta.url))
const repoRoot = fileURLToPath(new URL('../../', import.meta.url))

export default defineConfig({
  root,
  // Only .tsx/.jsx files go through the Benos compiler; the TanStack grid is
  // plain JavaScript.
  plugins: [benos({ optimization: 'safe' })],
  resolve: {
    alias: [
      {
        find: '@benosjs/core/internal',
        replacement: `${repoRoot}packages/core/dist/js/internal.production.js`,
      },
      {
        find: '@benosjs/core',
        replacement: `${repoRoot}packages/core/dist/js/index.production.js`,
      },
      {
        find: '@benosjs/dom/internal',
        replacement: `${repoRoot}packages/dom/dist/js/internal.production.js`,
      },
      {
        find: '@benosjs/dom',
        replacement: `${repoRoot}packages/dom/dist/js/index.production.js`,
      },
    ],
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: `${root}dist`,
    emptyOutDir: true,
    target: 'es2022',
    minify: process.env.DG_MINIFY === '0' ? false : 'esbuild',
    rollupOptions: {
      input: {
        benos: `${root}benos.html`,
        tanstack: `${root}tanstack.html`,
      },
    },
  },
  preview: {
    strictPort: true,
  },
})

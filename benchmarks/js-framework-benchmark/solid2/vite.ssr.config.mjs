import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import solid from '@solidjs/vite-plugin'

// Server build of ssr/page.jsx for benchmarks/ssr.mjs. The output stays in
// this directory's dist/ so its `solid-js` and `@solidjs/web` imports resolve to
// Solid 2 rather than the Solid 1 install one level up.
const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  root,
  plugins: [solid({ ssr: true })],
  build: {
    ssr: 'ssr/page.jsx',
    outDir: 'dist/ssr',
    emptyOutDir: true,
    target: 'node22',
    minify: false,
  },
})

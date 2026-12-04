import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import solid from '@solidjs/vite-plugin'

// Production builds of the streaming page for Solid 2 (see
// ../../stream/run-stream.mjs). `ssr: true` compiles hydratable client code
// and the SSR server output. Both outputs stay under solid2/ so the server
// bundle's `solid-js` and `@solidjs/web` imports resolve to Solid 2 rather
// than the Solid 1 install one level up.
//
//   STREAM_TARGET=client vite build --config stream/vite.config.mjs
const target = process.env.STREAM_TARGET ?? 'client'
const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  root,
  mode: 'production',
  logLevel: 'warn',
  plugins: [solid({ ssr: true })],
  build:
    target === 'server'
      ? {
          ssr: 'server.jsx',
          outDir: `${root}dist/server`,
          emptyOutDir: true,
          target: 'node22',
          minify: false,
        }
      : {
          manifest: true,
          outDir: `${root}dist/client`,
          emptyOutDir: true,
          target: 'es2022',
          minify: 'esbuild',
          rollupOptions: { input: `${root}client.jsx` },
        },
})

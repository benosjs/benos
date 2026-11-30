import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import solid from '@solidjs/vite-plugin'

// Solid 2 builds use their own Vite and plugin (installed in this directory)
// so Solid 1 and Solid 2 can be measured in the same rounds.
const framework = process.env.JFB_FRAMEWORK ?? 'solid2'
const root = fileURLToPath(new URL('.', import.meta.url))
const entry =
  framework === 'table-solid2'
    ? '/src/table-solid2.tsx'
    : framework === 'hello-solid2'
      ? '/src/hello-solid2.jsx'
      : '/src/main-solid2.jsx'

export default defineConfig({
  root,
  plugins: [
    {
      name: 'select-benchmark-entry',
      transformIndexHtml: {
        order: 'pre',
        handler: (html) => html.replace('/src/main-solid2.jsx', entry),
      },
    },
    solid(),
  ],
  build: {
    outDir: `${root}../dist/${framework}`,
    emptyOutDir: true,
    target: 'es2022',
    minify: 'esbuild',
  },
  server: { strictPort: true },
  preview: { strictPort: true },
})

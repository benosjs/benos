import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import benos from '@benosjs/vite'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  root,
  // The compiler runs in the browser: Babel reads process.env.
  define: { 'process.env': '{}' },
  plugins: [benos({ optimization: 'safe', include: /\/src\// })],
  build: { outDir: `${root}dist`, emptyOutDir: true, target: 'es2022' },
})

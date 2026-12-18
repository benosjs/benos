import { defineConfig } from 'vitest/config'
import { start } from '@benosjs/start/vite'
import node from '@benosjs/start/adapters/node'

// Swap the adapter to deploy elsewhere: bun, deno, cloudflare, vercel,
// netlify, or static, all from @benosjs/start/adapters/<name>.
export default defineConfig({
  plugins: [start({ adapter: node() })],
  test: { environment: 'node' },
})

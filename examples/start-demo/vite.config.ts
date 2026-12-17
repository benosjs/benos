import { defineConfig } from 'vite'
import { start } from '@benosjs/start/vite'
import node from '@benosjs/start/adapters/node'

export default defineConfig({
  plugins: [start({ adapter: node() })],
})

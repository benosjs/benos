import { defineConfig } from 'vite'
import benos from '@benosjs/vite'

export default defineConfig({
  base: '/frameworks/keyed/benos/dist/',
  plugins: [benos()],
})

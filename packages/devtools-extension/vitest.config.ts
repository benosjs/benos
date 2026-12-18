import { defineConfig } from 'vitest/config'
import benos from '@benosjs/vite'

// The panel and the Elements sidebar are Benos applications, so their tests
// compile with the Benos plugin and render into happy-dom.
export default defineConfig({
  plugins: [benos({ optimization: 'safe' })],
  test: {
    name: 'devtools-extension',
    include: ['tests/**/*.test.tsx'],
    environment: 'happy-dom',
  },
})

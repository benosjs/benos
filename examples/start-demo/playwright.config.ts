import { defineConfig } from '@playwright/test'

const port = Number(process.env.START_DEMO_PORT) || 4210

// The built app on the Node adapter. Ports 4200–4299 belong to Benos Start,
// apart from the root suites' 4173–4175.
export default defineConfig({
  testDir: './tests',
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'line' : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', channel: 'chromium' } },
  ],
  webServer: {
    command: `pnpm build && node dist/server/index.js`,
    env: { PORT: String(port), HOST: '127.0.0.1' },
    url: `http://127.0.0.1:${port}/about`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})

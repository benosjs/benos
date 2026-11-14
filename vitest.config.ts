import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'packages',
          include: [
            'packages/**/tests/**/*.test.ts',
            'tests/**/*.test.ts',
            'benchmarks/**/*.test.js',
          ],
          exclude: [
            ...configDefaults.exclude,
            'packages/devtools/tests/**/*.gc.test.ts',
          ],
          environment: 'node',
        },
      },
      // The core and DOM suites again, with the devtools hook installed and an
      // agent connected that pulls the graph after every flush.
      {
        extends: true,
        test: {
          name: 'devtools-attached',
          include: [
            'packages/core/tests/**/*.test.ts',
            'packages/dom/tests/**/*.test.ts',
          ],
          environment: 'node',
          setupFiles: ['packages/devtools/tests/attached-setup.ts'],
        },
      },
      // Retention tests drive the garbage collector.
      {
        extends: true,
        test: {
          name: 'devtools-gc',
          include: ['packages/devtools/tests/**/*.gc.test.ts'],
          environment: 'node',
          pool: 'forks',
          execArgv: ['--expose-gc'],
        },
      },
      // The flagship slice is compiled with the Benos plugin.
      'examples/flagship/vitest.config.ts',
      'examples/flagship/vitest.ssr.config.ts',
      // The devtools panel and sidebar are Benos apps, compiled with the plugin.
      'packages/devtools-extension/vitest.config.ts',
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/core/src/**/*.ts'],
      exclude: ['packages/core/src/index.ts'],
      thresholds: { lines: 95 },
    },
  },
})

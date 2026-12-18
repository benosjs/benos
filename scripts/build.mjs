import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'

const packages = [
  'core',
  'dom',
  'async',
  'query',
  'forms',
  'router',
  'server',
  'compiler',
  'vite',
  'eslint-plugin',
  'primitives',
  'pixel',
  'react',
  'elements',
  'codemod',
  'testing',
  'typescript-plugin',
  'start',
]

for (const name of packages) {
  const root = resolve('packages', name)
  const entries =
    name === 'core'
      ? ['index', 'internal']
      : name === 'dom'
        ? ['index', 'internal', 'hydrate', 'jsx-runtime', 'jsx-dev-runtime']
        : name === 'primitives'
          ? [
              'accordion',
              'checkbox',
              'dialog',
              'menu',
              'popover',
              'radio-group',
              'select',
              'switch',
              'tabs',
              'toast',
              'tooltip',
            ]
          : name === 'pixel'
            ? ['index', 'png']
            : name === 'codemod'
              ? ['index', 'cli']
              : name === 'vite'
                ? ['index', 'hmr']
                : name === 'start'
                  ? [
                      'index',
                      'vite',
                      'server',
                      'client',
                      'islands',
                      'routes',
                      'node',
                      'adapters/node',
                      'adapters/bun',
                      'adapters/deno',
                      'adapters/cloudflare',
                      'adapters/vercel',
                      'adapters/netlify',
                      'adapters/static',
                    ]
                  : ['index']

  // The devtools adapter reports its package version (development builds only).
  const { version } = JSON.parse(
    readFileSync(resolve(root, 'package.json'), 'utf8'),
  )

  for (const mode of ['development', 'production']) {
    for (const entry of entries) {
      await build({
        configFile: false,
        root,
        mode,
        define: {
          'process.env.NODE_ENV': JSON.stringify(mode),
          'process.env.BENOS_VERSION': JSON.stringify(version),
        },
        build: {
          target: 'es2022',
          outDir: 'dist/js',
          emptyOutDir: mode === 'development' && entry === entries[0],
          minify: mode === 'production' ? 'esbuild' : false,
          sourcemap: mode === 'development',
          lib: {
            entry: resolve(root, `src/${entry}.ts`),
            // tsserver loads plugins with require().
            formats: name === 'typescript-plugin' ? ['cjs'] : ['es'],
            fileName: () =>
              name === 'typescript-plugin'
                ? `${entry}.cjs`
                : `${entry}.${mode}.js`,
          },
          rollupOptions: {
            output:
              name === 'typescript-plugin' ? { exports: 'default' } : undefined,
            external: (id) =>
              id.startsWith('@benosjs/') ||
              id.startsWith('@zag-js/') ||
              id.startsWith('@babel/') ||
              id === 'react' ||
              id.startsWith('react/') ||
              id === 'react-dom' ||
              id.startsWith('react-dom/') ||
              id.startsWith('node:') ||
              id === 'typescript' ||
              id === 'vite',
          },
        },
      })
    }
  }
}

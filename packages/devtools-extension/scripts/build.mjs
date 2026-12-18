// Builds the Benos devtools extension into dist/chrome and dist/firefox
// (unpacked, loadable for testing) and, unless --no-zip, a store-ready zip of
// each. Code is bundled but not minified, so store reviewers can read it.
//
//   node packages/devtools-extension/scripts/build.mjs [--no-zip]
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { build as esbuild } from 'esbuild'
import { build as vite } from 'vite'
import benos from '@benosjs/vite'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'src')
const dist = join(root, 'dist')
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const hosts = JSON.parse(readFileSync(join(src, 'hosts.json'), 'utf8'))
const zip = !process.argv.includes('--no-zip')

function manifest(browser) {
  const icons = Object.fromEntries(
    [16, 32, 48, 128].map((size) => [size, `icons/icon-${size}.png`]),
  )
  return {
    manifest_version: 3,
    name: 'Benos Devtools',
    version,
    description:
      'Inspect Benos apps in development: owner tree, live signals and bindings, why the DOM updated, and router, query, and form state.',
    icons,
    action: {
      default_title: 'Benos Devtools',
      default_icon: { 16: icons[16], 32: icons[32] },
    },
    devtools_page: 'devtools.html',
    permissions: ['scripting'],
    host_permissions: hosts,
    optional_host_permissions: ['<all_urls>'],
    content_scripts: [
      {
        matches: hosts,
        js: ['hook.js'],
        run_at: 'document_start',
        world: 'MAIN',
        all_frames: true,
      },
      {
        matches: hosts,
        js: ['bridge.js'],
        run_at: 'document_start',
        all_frames: true,
      },
    ],
    ...(browser === 'chrome'
      ? {
          background: { service_worker: 'background.js' },
          minimum_chrome_version: '121',
        }
      : {
          background: { scripts: ['background.js'] },
          browser_specific_settings: {
            gecko: {
              id: 'devtools@benosjs.dev',
              strict_min_version: '128.0',
              // The extension collects and transmits nothing.
              data_collection_permissions: { required: ['none'] },
            },
          },
        }),
  }
}

const chrome = join(dist, 'chrome')
rmSync(dist, { recursive: true, force: true })
mkdirSync(chrome, { recursive: true })

// The page, bridge, agent, background, and DevTools scripts: classic scripts.
await esbuild({
  entryPoints: {
    hook: join(src, 'hook-script.ts'),
    bridge: join(src, 'bridge.ts'),
    agent: join(src, 'agent-script.ts'),
    background: join(src, 'background.ts'),
    devtools: join(src, 'devtools.ts'),
  },
  outdir: chrome,
  bundle: true,
  format: 'iife',
  target: ['chrome121', 'firefox128'],
  legalComments: 'none',
  logLevel: 'warning',
})

// The panel and the Elements sidebar: a Benos app, compiled for production.
await vite({
  configFile: false,
  root: src,
  base: './',
  logLevel: 'warn',
  plugins: [benos()],
  build: {
    outDir: chrome,
    emptyOutDir: false,
    target: 'es2022',
    minify: false,
    modulePreload: false,
    rollupOptions: {
      input: {
        panel: join(src, 'panel.html'),
        sidebar: join(src, 'sidebar.html'),
      },
    },
  },
})

cpSync(join(src, 'devtools.html'), join(chrome, 'devtools.html'))
cpSync(join(root, 'icons'), join(chrome, 'icons'), { recursive: true })
const firefox = join(dist, 'firefox')
cpSync(chrome, firefox, { recursive: true })
for (const [browser, directory] of [
  ['chrome', chrome],
  ['firefox', firefox],
]) {
  writeFileSync(
    join(directory, 'manifest.json'),
    `${JSON.stringify(manifest(browser), null, 2)}\n`,
  )
  if (zip)
    execFileSync(
      'zip',
      ['-qr', join(dist, `benos-devtools-${browser}-${version}.zip`), '.'],
      { cwd: directory },
    )
}
process.stdout.write(
  `Built ${chrome} and ${firefox}${zip ? ' with store zips' : ''}\n`,
)

// Bundle sizes of the hello-world apps (src/hello-*, solid2/src/hello-solid2)
// and the row-benchmark apps: the main JS chunk's minified bytes, gzip -9 and
// brotli (quality 11), compressed with node:zlib.
//
//   node sizes.mjs               # build every app, then measure
//   node sizes.mjs --no-build    # measure what is in dist/
//
// Environment: JFB_FRAMEWORKS (comma list of row frameworks),
// JFB_SIZES_OUTPUT (default results/sizes-latest.json).

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import {
  benchmarkRoot,
  buildFramework,
  commit,
  load,
  versions,
} from './frameworks.mjs'

const frameworks = process.env.JFB_FRAMEWORKS?.split(',') ?? [
  'benos',
  'solid2',
  'solid',
  'svelte',
  'vue',
  'react',
]
const outputPath = process.env.JFB_SIZES_OUTPUT ?? 'results/sizes-latest.json'
const apps = [
  ...frameworks.map((framework) => ({
    app: `hello-${framework}`,
    kind: 'hello',
    framework,
  })),
  ...frameworks.map((framework) => ({
    app: framework,
    kind: 'rows',
    framework,
  })),
]

// The chunk index.html loads as its module entry; any other JS chunks are
// reported alongside it.
function mainChunk(app) {
  const root = resolve(benchmarkRoot, `dist/${app}`)
  const html = readFileSync(resolve(root, 'index.html'), 'utf8')
  const source = html.match(
    /<script\b[^>]*type="module"[^>]*\bsrc="\/?([^"]+\.js)"/,
  )?.[1]
  if (!source) throw new Error(`No module script in dist/${app}/index.html`)
  const others = readdirSync(resolve(root, 'assets')).filter(
    (file) => file.endsWith('.js') && `assets/${file}` !== source,
  )
  return { file: source, bytes: readFileSync(resolve(root, source)), others }
}

function sizes(bytes) {
  return {
    minified: bytes.length,
    gzip: gzipSync(bytes, { level: 9 }).length,
    brotli: brotliCompressSync(bytes, {
      params: {
        [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
        [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT,
        [constants.BROTLI_PARAM_SIZE_HINT]: bytes.length,
      },
    }).length,
  }
}

if (!process.argv.includes('--no-build'))
  for (const { app } of apps) buildFramework(app, { quiet: true })

const report = {
  protocol:
    'Main JS chunk of each production build (vite build, esbuild minify, target es2022): minified bytes, gzip level 9 and brotli quality 11 (node:zlib)',
  node: process.version,
  platform: `${process.platform} ${process.arch}`,
  commit: commit(),
  versions: versions(),
  loadAverage: load(),
  apps: {},
}
for (const { app, kind, framework } of apps) {
  const chunk = mainChunk(app)
  report.apps[app] = {
    kind,
    framework,
    file: `dist/${app}/${chunk.file}`,
    ...sizes(chunk.bytes),
    otherJsChunks: chunk.others,
  }
}

writeFileSync(
  resolve(benchmarkRoot, outputPath),
  `${JSON.stringify(report, null, 2)}\n`,
)

const number = (value) => value.toLocaleString('en-US')
const header = ['App', 'Minified (B)', 'Gzip -9 (B)', 'Brotli (B)']
process.stdout.write(`| ${header.join(' | ')} |\n`)
process.stdout.write(
  `| ${header.map((cell, index) => (index ? '---:' : '---')).join(' | ')} |\n`,
)
for (const [app, result] of Object.entries(report.apps)) {
  const extra = result.otherJsChunks.length
    ? ` (+${result.otherJsChunks.length} chunk(s))`
    : ''
  process.stdout.write(
    `| ${app}${extra} | ${number(result.minified)} | ${number(result.gzip)} | ${number(result.brotli)} |\n`,
  )
}
process.stdout.write(`\nSaved ${resolve(benchmarkRoot, outputPath)}\n`)

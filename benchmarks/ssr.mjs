/* global process, URL */
// Server render time for the same page in Benos, Solid 2, Solid 1, Svelte 5,
// Vue 3, and React 19: a 1,000-row sortable table under a header and a filter
// form. The Benos component is compiled with the real compiler (the client
// build's `safe` output, which the server renders from the direct skeleton).
// The Solid 2 page (js-framework-benchmark/solid2/ssr/page.jsx) is compiled by
// Solid's own Vite plugin in server mode, with hydration keys. The Solid 1
// component is the hand-lowered equivalent of babel-preset-solid's `ssr`
// output without hydration keys, kept for comparison with earlier records.
// The Svelte, Vue, and React pages (js-framework-benchmark/ssr/) are built by
// their own compilers in SSR mode and render the default, hydratable output.
// React is timed twice: renderToString, and renderToPipeableStream consumed to
// a string. The pages render in interleaved rounds. Run after `pnpm build` and
// installing js-framework-benchmark/ and solid2/:
//
//   node benchmarks/ssr.mjs [rows]
//
// SSR_ROUNDS, SSR_WARMUPS, and SSR_OUTPUT (a JSON path) are optional.

import { performance } from 'node:perf_hooks'
import { Buffer } from 'node:buffer'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { writeFile, mkdtemp, rm } from 'node:fs/promises'
import { loadavg } from 'node:os'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { transformJsx } from '../packages/compiler/dist/js/index.production.js'
import { renderToString as benosRenderToString } from '../packages/server/dist/js/index.production.js'
import { For as SolidFor, createSignal, createMemo } from 'solid-js'
import {
  renderToString as solidRenderToString,
  ssr,
  escape,
  ssrAttribute,
} from 'solid-js/web'

const rowCount = Number(process.argv[2] ?? 1000)
const samples = Number(process.env.SSR_ROUNDS ?? 7)
const warmups = Number(process.env.SSR_WARMUPS ?? 1)
const labels = {
  benos: 'Benos renderToString (compiled, hydration markers)',
  solid2:
    'Solid 2 renderToString (compiled by @solidjs/vite-plugin, hydration keys)',
  solid1:
    'Solid 1 renderToString (hand-lowered babel-preset-solid ssr output, no hydration keys)',
  svelte:
    'Svelte 5 render from svelte/server (compiled by @sveltejs/vite-plugin-svelte for the server, hydration comments)',
  vue: 'Vue 3 renderToString of createSSRApp (SFC compiled by @vitejs/plugin-vue in SSR mode, fragment comments)',
  react:
    'React 19 renderToString (JSX automatic runtime, text separator comments)',
  'react-stream':
    'React 19 renderToPipeableStream, piped after onAllReady and collected to a string',
}
const installedVersion = (directory) => (name) =>
  JSON.parse(
    readFileSync(
      new URL(
        `./js-framework-benchmark/${directory}node_modules/${name}/package.json`,
        import.meta.url,
      ),
      'utf8',
    ),
  ).version
const solid2Version = installedVersion('solid2/')
const benchmarkVersion = installedVersion('')

// React and Vue pick their production or development builds from NODE_ENV when
// first imported (below, through the built pages). Svelte's server runtime is
// bundled into its page by vite-plugin-svelte under the production condition,
// and Benos and Solid render the same either way.
process.env.NODE_ENV = 'production'

function makeRows(count) {
  const teams = ['Core', 'DOM', 'Compiler', 'Tooling', 'Examples']
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: `Record ${String(index + 1).padStart(5, '0')}`,
    team: teams[index % teams.length],
    value: ((index * 37) % 997) + 3,
  }))
}

const benosSource = `
import { computed, signal } from '@benosjs/core'
import { For, Show } from '@benosjs/dom'
export function App(props) {
  const rows = signal(props.rows)
  const filter = signal('')
  const sort = signal('id')
  const descending = signal(false)
  const visible = computed(() => {
    const query = filter().trim().toLowerCase()
    const key = sort()
    const direction = descending() ? -1 : 1
    return rows()
      .filter((row) => !query || row.name.toLowerCase().includes(query))
      .slice()
      .sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * direction)
  })
  return (
    <main class="records">
      <h1>Records</h1>
      <form class="filters" onSubmit={(event) => event.preventDefault()}>
        <label for="filter">Filter</label>
        <input id="filter" value={filter()} onInput={(event) => filter.set(event.currentTarget.value)} />
        <Show when={filter()} fallback={<p class="hint">Showing all {visible().length} rows</p>}>
          <p class="hint">{visible().length} rows match</p>
        </Show>
      </form>
      <table class="records-table">
        <thead>
          <tr>
            <th aria-sort={sort() === 'id' ? 'ascending' : 'none'}><button type="button" onClick={() => sort.set('id')}>ID</button></th>
            <th aria-sort={sort() === 'name' ? 'ascending' : 'none'}><button type="button" onClick={() => sort.set('name')}>Name</button></th>
            <th>Team</th>
            <th aria-sort={sort() === 'value' ? 'ascending' : 'none'}><button type="button" onClick={() => sort.set('value')}>Value</button></th>
          </tr>
        </thead>
        <tbody>
          <For each={visible()}>
            {(row) => (
              <tr class={row().value > 500 ? 'high' : 'low'}>
                <td>{row().id}</td>
                <td>{row().name}</td>
                <td>{row().team}</td>
                <td>{row().value}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </main>
  )
}
`

// What babel-preset-solid (generate: 'ssr') produces for the same JSX.
function SolidApp(props) {
  const [rows] = createSignal(props.rows)
  const [filter] = createSignal('')
  const [sort] = createSignal('id')
  const [descending] = createSignal(false)
  const visible = createMemo(() => {
    const query = filter().trim().toLowerCase()
    const key = sort()
    const direction = descending() ? -1 : 1
    return rows()
      .filter((row) => !query || row.name.toLowerCase().includes(query))
      .slice()
      .sort(
        (a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * direction,
      )
  })
  return ssr(
    [
      '<main class="records"><h1>Records</h1><form class="filters"><label for="filter">Filter</label><input id="filter"',
      '>',
      '</form><table class="records-table"><thead><tr><th',
      '><button type="button">ID</button></th><th',
      '><button type="button">Name</button></th><th>Team</th><th',
      '><button type="button">Value</button></th></tr></thead><tbody>',
      '</tbody></table></main>',
    ],
    ssrAttribute('value', escape(filter(), true), false),
    filter()
      ? ssr(['<p class="hint">', ' rows match</p>'], escape(visible().length))
      : ssr(
          ['<p class="hint">Showing all ', ' rows</p>'],
          escape(visible().length),
        ),
    ssrAttribute('aria-sort', sort() === 'id' ? 'ascending' : 'none', false),
    ssrAttribute('aria-sort', sort() === 'name' ? 'ascending' : 'none', false),
    ssrAttribute('aria-sort', sort() === 'value' ? 'ascending' : 'none', false),
    SolidFor({
      get each() {
        return visible()
      },
      children: (row) =>
        ssr(
          ['<tr', '><td>', '</td><td>', '</td><td>', '</td><td>', '</td></tr>'],
          ssrAttribute('class', row.value > 500 ? 'high' : 'low', false),
          escape(row.id),
          escape(row.name),
          escape(row.team),
          escape(row.value),
        ),
    }),
  )
}

const directory = await mkdtemp(join(tmpdir(), 'benos-ssr-bench-'))
const compiled = transformJsx(benosSource, {
  filename: 'app.tsx',
  development: false,
  optimization: 'safe',
})
const file = join(directory, 'app.mjs')
const dist = (name) =>
  new URL(`../packages/${name}.production.js`, import.meta.url).href
await writeFile(
  file,
  compiled.code
    .replace(
      /["']@benosjs\/dom\/internal["']/g,
      JSON.stringify(dist('dom/dist/js/internal')),
    )
    .replace(
      /["']@benosjs\/dom["']/g,
      JSON.stringify(dist('dom/dist/js/index')),
    )
    .replace(
      /["']@benosjs\/core["']/g,
      JSON.stringify(dist('core/dist/js/index')),
    ),
)
const { App: BenosApp } = await import(pathToFileURL(file).href)
const { jsx } = await import('../packages/dom/dist/js/index.production.js')

function viteBuild(cwd, config, env, failure) {
  const build = spawnSync(
    'pnpm',
    ['exec', 'vite', 'build', '--config', config],
    {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, ...env },
    },
  )
  if (build.status !== 0) {
    process.stderr.write(build.stdout + build.stderr)
    throw new Error(failure)
  }
}

const solid2Directory = fileURLToPath(
  new URL('./js-framework-benchmark/solid2/', import.meta.url),
)
viteBuild(
  solid2Directory,
  'vite.ssr.config.mjs',
  {},
  'Building the Solid 2 page failed; run `pnpm --dir benchmarks/js-framework-benchmark/solid2 install --ignore-workspace` first',
)
const solid2Page = await import(
  pathToFileURL(join(solid2Directory, 'dist/ssr/page.js')).href
)

// Svelte, Vue, and React: one server build each, into
// js-framework-benchmark/ssr/dist/<framework>/page.js.
const benchmarkDirectory = fileURLToPath(
  new URL('./js-framework-benchmark/', import.meta.url),
)
const ssrPages = {}
for (const framework of ['svelte', 'vue', 'react']) {
  viteBuild(
    benchmarkDirectory,
    'ssr/vite.ssr.config.mjs',
    { SSR_FRAMEWORK: framework },
    `Building the ${framework} page failed; run \`pnpm --dir benchmarks/js-framework-benchmark install --ignore-workspace\` first`,
  )
  ssrPages[framework] = await import(
    pathToFileURL(join(benchmarkDirectory, `ssr/dist/${framework}/page.js`))
      .href
  )
}

const rows = makeRows(rowCount)
const pages = {
  benos: async () =>
    (await benosRenderToString(() => jsx(BenosApp, { rows }))).html,
  solid2: async () => solid2Page.render(rows),
  solid1: async () => solidRenderToString(() => SolidApp({ rows })),
  svelte: async () => ssrPages.svelte.render(rows),
  vue: async () => ssrPages.vue.render(rows),
  react: async () => ssrPages.react.render(rows),
  'react-stream': async () => ssrPages.react.renderStream(rows),
}
const names = Object.keys(pages)
const html = {}
for (const name of names) html[name] = await pages[name]()
const rowsIn = (page) => (page.match(/<tr/g) ?? []).length - 1
for (const name of names)
  if (rowsIn(html[name]) !== rowCount)
    throw new Error(
      `${name} rendered ${rowsIn(html[name])} of ${rowCount} rows`,
    )

// Interleaved: every round renders each page once, in a rotated order, so a
// framework does not always run on a warmer or cooler process.
const times = Object.fromEntries(names.map((name) => [name, []]))
const loadAtStart = loadavg().map((value) => Number(value.toFixed(2)))
for (let round = 0; round < warmups + samples; round++) {
  const order = names.map((_, index) => names[(index + round) % names.length])
  for (const name of order) {
    const start = performance.now()
    await pages[name]()
    const elapsed = performance.now() - start
    if (round >= warmups) times[name].push(elapsed)
  }
}

const summary = {}
for (const name of names) {
  const sorted = [...times[name]].sort((a, b) => a - b)
  summary[name] = {
    medianMs: sorted[Math.floor(sorted.length / 2)],
    minMs: sorted[0],
    maxMs: sorted.at(-1),
    samplesMs: times[name],
    htmlBytes: Buffer.byteLength(html[name]),
    // Comments (<!--...-->) in the output, which is where every framework
    // here but Solid puts its hydration markers; Solid 2 marks elements with
    // `_hk` attributes, which only the byte count shows.
    htmlComments: (html[name].match(/<!--/g) ?? []).length,
  }
}

process.stdout.write(
  `Server render, ${rowCount} rows, ${process.release?.name ?? 'node'} ${process.version}, ${warmups} warmups, ${samples} interleaved rounds\n`,
)
for (const name of names) {
  const { medianMs, minMs, maxMs, htmlBytes } = summary[name]
  process.stdout.write(
    `${labels[name]}: ${medianMs.toFixed(2)} ms [${minMs.toFixed(2)}–${maxMs.toFixed(2)}], HTML ${htmlBytes} bytes, ${(medianMs / summary.solid2.medianMs).toFixed(2)}× Solid 2\n`,
  )
}

if (process.env.SSR_OUTPUT) {
  await writeFile(
    process.env.SSR_OUTPUT,
    `${JSON.stringify(
      {
        protocol: `server render of the bench:ssr page (renderToString, or Svelte's render; React also through renderToPipeableStream), ${rowCount} rows, ${warmups} warmups, ${samples} interleaved rounds with rotated order`,
        node: process.version,
        platform: `${process.platform} ${process.arch}`,
        versions: {
          benos: JSON.parse(
            readFileSync(
              new URL('../packages/server/package.json', import.meta.url),
              'utf8',
            ),
          ).version,
          'solid-js (Solid 2)': solid2Version('solid-js'),
          '@solidjs/web': solid2Version('@solidjs/web'),
          'solid-js (Solid 1)': JSON.parse(
            readFileSync(
              new URL('../node_modules/solid-js/package.json', import.meta.url),
              'utf8',
            ),
          ).version,
          svelte: benchmarkVersion('svelte'),
          '@sveltejs/vite-plugin-svelte': benchmarkVersion(
            '@sveltejs/vite-plugin-svelte',
          ),
          vue: benchmarkVersion('vue'),
          '@vitejs/plugin-vue': benchmarkVersion('@vitejs/plugin-vue'),
          react: benchmarkVersion('react'),
          'react-dom': benchmarkVersion('react-dom'),
          vite: benchmarkVersion('vite'),
        },
        nodeEnv: process.env.NODE_ENV,
        variants: labels,
        loadAverage: {
          start: loadAtStart,
          end: loadavg().map((value) => Number(value.toFixed(2))),
        },
        summary,
      },
      null,
      2,
    )}\n`,
  )
}
await rm(directory, { recursive: true, force: true })

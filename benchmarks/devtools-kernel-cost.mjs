/* global URL */
// The development-build cost of the devtools hook on kernel workloads
// (docs/architecture/devtools.md, section 1.7). Each sample is its own Node
// process, and the variants are interleaved in every round:
//
//   base       the base commit's development build (BENOS_BASE_DIR)
//   detached   this checkout's development build, no hook on the page
//   installed  the real hook installed, no agent (extension present, panel closed)
//   connected  the hook and a connected agent (panel open)
//
//   BENOS_BASE_DIR=<built base checkout> node benchmarks/devtools-kernel-cost.mjs [rounds]
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(fileURLToPath(new URL('../', import.meta.url)))

async function child(corePath, level, devtoolsPath) {
  if (level !== 'none') {
    const { installHook, Agent } = await import(
      pathToFileURL(devtoolsPath).href
    )
    const hook = installHook()
    if (level === 'connected') new Agent({ hook, send() {} }).connect()
  }
  const { computed, createRoot, effect, signal } = await import(
    pathToFileURL(corePath).href
  )
  const samples = 7
  let checksum = 0
  const results = {}
  const measure = (label, iterations, setup) => {
    const times = []
    for (let round = 0; round < samples + 1; round++) {
      const { run, dispose = () => {} } = setup()
      const start = performance.now()
      run(iterations)
      const elapsed = performance.now() - start
      dispose()
      if (round > 0) times.push(elapsed)
    }
    times.sort((a, b) => a - b)
    results[label] = times[Math.floor(times.length / 2)]
  }
  measure('Signal read (1,000,000)', 1_000_000, () => {
    const value = signal(7)
    return {
      run(n) {
        for (let i = 0; i < n; i++) checksum += value()
      },
    }
  })
  measure('Computed chain write + read (100,000)', 100_000, () => {
    const input = signal(0)
    let derived
    const dispose = createRoot((d) => {
      const first = computed(() => input() + 1)
      const second = computed(() => first() * 2)
      derived = computed(() => second() - 1)
      return d
    })
    return {
      run(n) {
        for (let i = 0; i < n; i++) {
          input.set(i)
          checksum += derived()
        }
      },
      dispose,
    }
  })
  measure('1,000-effect fanout write (100)', 100, () => {
    const input = signal(0)
    const dispose = createRoot((d) => {
      for (let i = 0; i < 1_000; i++)
        effect(() => {
          checksum += input()
        })
      return d
    })
    return {
      run(n) {
        for (let i = 1; i <= n; i++) input.set(i)
      },
      dispose,
    }
  })
  measure('Dynamic dependency switch (100,000)', 100_000, () => {
    const choose = signal(true)
    const left = signal(1)
    const right = signal(2)
    const dispose = createRoot((d) => {
      const selected = computed(() => (choose() ? left() : right()))
      effect(() => {
        checksum += selected()
      })
      return d
    })
    return {
      run(n) {
        for (let i = 0; i < n; i++) choose.set(!choose())
      },
      dispose,
    }
  })
  measure('Create and dispose 1,000 signal/effect pairs (50)', 50, () => ({
    run(n) {
      for (let r = 0; r < n; r++)
        createRoot((d) => {
          for (let i = 0; i < 1_000; i++) {
            const s = signal(i)
            effect(() => {
              checksum += s()
            })
          }
          d()
        })
    },
  }))
  process.stdout.write(`${JSON.stringify({ results, checksum })}\n`)
  process.exit(0)
}

if (process.argv[2] === '--child') {
  await child(process.argv[3], process.argv[4], process.argv[5])
}

const base = process.env.BENOS_BASE_DIR
if (!base) throw new Error('Set BENOS_BASE_DIR to a built checkout of the base')
const rounds = Number(process.argv[2] ?? 15)

const { build } = await import('esbuild')
const scratch = mkdtempSync(join(tmpdir(), 'benos-devtools-cost-'))
const devtoolsPath = join(scratch, 'devtools.mjs')
const bundled = await build({
  entryPoints: [join(root, 'packages/devtools/src/index.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
})
writeFileSync(devtoolsPath, bundled.outputFiles[0].contents)

const core = (checkout) =>
  join(checkout, 'packages/core/dist/js/index.development.js')
const variants = [
  ['base', core(base), 'none'],
  ['detached', core(root), 'none'],
  ['installed', core(root), 'installed'],
  ['connected', core(root), 'connected'],
]
const all = {}
for (let round = 0; round < rounds; round++) {
  const order = variants.map(
    (_, index) => variants[(index + round) % variants.length],
  )
  for (const [name, path, level] of order) {
    const output = execFileSync(
      process.execPath,
      [fileURLToPath(import.meta.url), '--child', path, level, devtoolsPath],
      { encoding: 'utf8' },
    )
    const { results } = JSON.parse(output.trim().split('\n').at(-1))
    for (const [label, ms] of Object.entries(results))
      ((all[label] ??= {})[name] ??= []).push(ms)
  }
}

const median = (values) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const cell = (values, baseline) => {
  const value = median(values)
  const ratio =
    baseline === undefined ? '' : ` ${(value / baseline).toFixed(3)}×`
  return `${value.toFixed(2)} [${Math.min(...values).toFixed(2)}–${Math.max(...values).toFixed(2)}]${ratio}`
}
process.stdout.write(
  `| Workload | ${variants.map(([name]) => name).join(' | ')} |\n| --- |${variants.map(() => ' --- |').join('')}\n`,
)
for (const [label, byVariant] of Object.entries(all)) {
  const baseline = median(byVariant.base)
  process.stdout.write(
    `| ${label} | ${variants
      .map(([name]) =>
        cell(byVariant[name], name === 'base' ? undefined : baseline),
      )
      .join(' | ')} |\n`,
  )
}
process.stdout.write(
  `${JSON.stringify({ node: process.version, platform: `${process.platform} ${process.arch}`, rounds, samples: all })}\n`,
)

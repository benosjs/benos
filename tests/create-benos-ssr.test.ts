// `create-benos --ssr` from packed archives: the Benos Start starter
// installs, type-checks, builds (client, server, prerendering), passes its
// tests and lint, and the built server answers.
import { execFile, spawn } from 'node:child_process'
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative as relativePath, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'

/** The value, or a thrown error when it is missing. */
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('Expected a value')
  return value
}

const run = promisify(execFile)
const root = resolve(fileURLToPath(new URL('../', import.meta.url)))
const pnpmCli =
  process.platform === 'win32' && process.env.PNPM_HOME
    ? resolve(process.env.PNPM_HOME, '..', 'pnpm', 'bin', 'pnpm.cjs')
    : undefined

function runPnpm(args: string[], options: Parameters<typeof run>[1]) {
  if (pnpmCli) return run(process.execPath, [pnpmCli, ...args], options)
  return run('pnpm', args, options)
}

function fileDependency(from: string, archive: string): string {
  return `file:${relativePath(from, archive).replaceAll('\\', '/')}`
}

const packages = [
  'core',
  'dom',
  'async',
  'router',
  'server',
  'compiler',
  'vite',
  'eslint-plugin',
  'start',
] as const

async function pack(directory: string, destination: string): Promise<string> {
  const before = new Set(await readdir(destination))
  await runPnpm(['pack', '--pack-destination', destination, '--silent'], {
    cwd: join(root, 'packages', directory),
  })
  const file = (await readdir(destination)).find((entry) => !before.has(entry))
  if (!file) throw new Error(`Packed ${directory} archive was not created`)
  return join(destination, file)
}

describe('create-benos --ssr packed scaffold', () => {
  it('scaffolds a Benos Start app that type-checks, builds, tests, lints, and serves', async () => {
    const temporaryRoot = process.env.RUNNER_TEMP ?? (await realpath(tmpdir()))
    const temporary = await mkdtemp(join(temporaryRoot, 'create-benos-ssr-'))
    const archives = join(temporary, 'archives')
    await mkdir(archives)
    try {
      const packed: Record<string, string> = {}
      for (const name of packages) packed[name] = await pack(name, archives)
      const app = join(temporary, 'app')
      await run('node', [
        join(root, 'packages/create-benos/src/index.mjs'),
        app,
        '--ssr',
        '--no-install',
        '--no-start',
      ])
      const manifest = JSON.parse(
        await readFile(join(app, 'package.json'), 'utf8'),
      ) as {
        pnpm?: { overrides?: Record<string, string> }
      }
      manifest.pnpm = {
        overrides: Object.fromEntries(
          packages.map((name) => [
            `@benosjs/${name}`,
            fileDependency(app, must(packed[name])),
          ]),
        ),
      }
      await writeFile(
        join(app, 'package.json'),
        `${JSON.stringify(manifest, null, 2)}\n`,
      )
      await runPnpm(['install', '--ignore-scripts'], { cwd: app })
      // The build writes .benos/routes.d.ts, which the type-check reads.
      for (const script of ['build', 'typecheck', 'test', 'lint']) {
        try {
          await runPnpm(['run', script], { cwd: app })
        } catch (error) {
          const failure = error as { stdout?: string; stderr?: string }
          throw new Error(
            `${script} failed\n${failure.stdout ?? ''}\n${failure.stderr ?? ''}`,
            {
              cause: error,
            },
          )
        }
      }
      const server = spawn(process.execPath, ['dist/server/index.js'], {
        cwd: app,
        env: { ...process.env, PORT: '0', HOST: '127.0.0.1' },
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      try {
        const base = await new Promise<string>((done, fail) => {
          let output = ''
          const read = (chunk: Buffer) => {
            output += chunk.toString()
            const port = /port (\d+)/.exec(output)?.[1]
            if (port) done(`http://127.0.0.1:${port}`)
          }
          server.stdout.on('data', read)
          server.stderr.on('data', read)
          server.on('exit', (code) =>
            fail(new Error(`server exited ${code}: ${output}`)),
          )
        })
        const home = await fetch(`${base}/`)
        expect(home.status).toBe(200)
        expect(await home.text()).toContain(
          'Edit src/routes/index.tsx to get started',
        )
        const about = await fetch(`${base}/about`)
        expect(await about.text()).toContain('This page is prerendered.')
        const posted = await fetch(`${base}/?_action=add`, {
          method: 'POST',
          headers: { origin: base },
          body: new URLSearchParams({ text: 'From the test' }),
          redirect: 'manual',
        })
        expect(posted.status).toBe(303)
        expect(await (await fetch(`${base}/`)).text()).toContain(
          'From the test',
        )
      } finally {
        server.kill()
      }
    } finally {
      await rm(temporary, { recursive: true, force: true })
    }
  }, 300_000)
})

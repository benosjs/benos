// Builds the Benos Start demo with every adapter and runs what each one
// produces: the Node server and Deno (when installed) as processes on an
// ephemeral port, and the Cloudflare, Vercel, and Netlify entries through
// their platform calling conventions. Needs `pnpm build` first.
import { spawn, spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createBuilder } from 'vite'
import { afterAll, describe, expect, it } from 'vitest'
import { start } from '../packages/start/src/vite.js'
import {
  bunAdapter,
  cloudflareAdapter,
  denoAdapter,
  netlifyAdapter,
  nodeAdapter,
  staticAdapter,
  vercelAdapter,
  type Adapter,
} from '../packages/start/src/adapters/shared.js'

const demo = fileURLToPath(new URL('../examples/start-demo/', import.meta.url))
const work = join(demo, '.adapters')

afterAll(() => rmSync(work, { recursive: true, force: true }))

function project(name: string, files?: Record<string, string>): string {
  const root = join(work, name)
  rmSync(root, { recursive: true, force: true })
  mkdirSync(root, { recursive: true })
  if (files)
    for (const [path, source] of Object.entries(files)) {
      const file = join(root, path)
      mkdirSync(resolve(file, '..'), { recursive: true })
      writeFileSync(file, source)
    }
  else cpSync(join(demo, 'src'), join(root, 'src'), { recursive: true })
  return root
}

async function buildWith(root: string, adapter: Adapter): Promise<void> {
  const builder = await createBuilder(
    {
      root,
      configFile: false,
      logLevel: 'silent',
      plugins: [start({ adapter })],
    },
    null,
  )
  await builder.buildApp()
}

/** Starts a server process and resolves with its base URL once it prints its port. */
function launch(command: string, args: string[], cwd: string) {
  const child = spawn(command, args, {
    cwd,
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1', NO_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  const ready = new Promise<string>((done, fail) => {
    const onData = (chunk: Buffer) => {
      output += chunk.toString()
      const port = /(?:port |:)(\d{2,5})\b/.exec(output)?.[1]
      if (port) done(`http://127.0.0.1:${port}`)
    }
    child.stdout.on('data', onData)
    child.stderr.on('data', onData)
    child.on('exit', (code) =>
      fail(new Error(`${command} exited ${code}: ${output}`)),
    )
    setTimeout(
      () => fail(new Error(`${command} did not start: ${output}`)),
      20_000,
    )
  })
  return { child, ready }
}

async function checkServer(base: string): Promise<void> {
  const home = await fetch(`${base}/`)
  expect(home.status).toBe(200)
  const html = await home.text()
  expect(html).toContain('Good morning')
  expect(html).toContain('<!--benos:0:2-->')
  const about = await fetch(`${base}/about`)
  expect(await about.text()).toContain('prerendered at build time')
  const asset = /src="(\/assets\/client-[^"]+\.js)"/.exec(html)?.[1]
  expect(asset).toBeDefined()
  const script = await fetch(base + asset)
  expect(script.status).toBe(200)
  expect(script.headers.get('content-type')).toMatch(/javascript/)
  expect((await fetch(`${base}/nowhere`)).status).toBe(404)
  const data = await fetch(`${base}/_benos/data/projects/start/_.json`)
  expect((await data.json()).entries).toBeDefined()
}

describe('Benos Start adapters', () => {
  it('node: a self-contained server that serves files and pages', async () => {
    const root = project('node')
    await buildWith(root, nodeAdapter())
    expect(existsSync(join(root, 'dist/server/index.js'))).toBe(true)
    expect(existsSync(join(root, 'dist/client/about/index.html'))).toBe(true)
    expect(
      existsSync(join(root, 'dist/client/_benos/data/projects/start/_.json')),
    ).toBe(true)
    // No @benosjs import is left: the bundle runs without node_modules.
    const bundle = readFileSync(join(root, 'dist/server/handler.js'), 'utf8')
    expect(bundle).not.toMatch(/from ['"]@benosjs\//)
    const { child, ready } = launch(
      process.execPath,
      ['dist/server/index.js'],
      root,
    )
    try {
      await checkServer(await ready)
    } finally {
      child.kill()
    }
  }, 60_000)

  it.skipIf(spawnSync('deno', ['--version']).status !== 0)(
    'deno: Deno.serve with the client files',
    async () => {
      const root = project('deno')
      await buildWith(root, denoAdapter())
      const { child, ready } = launch(
        'deno',
        [
          'run',
          '--allow-net',
          '--allow-read',
          '--allow-env',
          '--allow-sys',
          'dist/server/index.js',
        ],
        root,
      )
      try {
        await checkServer(await ready)
      } finally {
        child.kill()
      }
    },
    60_000,
  )

  it.skipIf(spawnSync('bun', ['--version']).status !== 0)(
    'bun: Bun.serve with the client files',
    async () => {
      const root = project('bun')
      await buildWith(root, bunAdapter())
      const { child, ready } = launch('bun', ['dist/server/index.js'], root)
      try {
        await checkServer(await ready)
      } finally {
        child.kill()
      }
    },
    60_000,
  )

  it('cloudflare: a fetch module and wrangler.json with static assets', async () => {
    const root = project('cloudflare')
    await buildWith(
      root,
      cloudflareAdapter({ name: 'demo', compatibilityDate: '2026-12-01' }),
    )
    const wrangler = JSON.parse(
      readFileSync(join(root, 'dist/wrangler.json'), 'utf8'),
    )
    expect(wrangler).toMatchObject({
      name: 'demo',
      main: 'server/index.js',
      compatibility_date: '2026-12-01',
      compatibility_flags: ['nodejs_compat'],
      assets: { directory: 'client', binding: 'ASSETS' },
    })
    const worker = (await import(
      pathToFileURL(join(root, 'dist/server/index.js')).href
    )) as {
      default: {
        fetch(
          request: Request,
          env: unknown,
          context: unknown,
        ): Promise<Response>
      }
    }
    const waits: Promise<unknown>[] = []
    const response = await worker.default.fetch(
      new Request('https://demo.workers.dev/projects/start'),
      { SECRET: 'x' },
      { waitUntil: (promise: Promise<unknown>) => waits.push(promise) },
    )
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('Benos Start')
  }, 60_000)

  it('vercel: Build Output API v3 with a streaming Node function', async () => {
    const root = project('vercel')
    await buildWith(root, vercelAdapter())
    const output = join(root, '.vercel/output')
    const config = JSON.parse(readFileSync(join(output, 'config.json'), 'utf8'))
    expect(config.version).toBe(3)
    expect(config.routes).toContainEqual({ handle: 'filesystem' })
    expect(existsSync(join(output, 'static/about/index.html'))).toBe(true)
    const vc = JSON.parse(
      readFileSync(
        join(output, 'functions/index.func/.vc-config.json'),
        'utf8',
      ),
    )
    expect(vc).toMatchObject({
      handler: 'index.js',
      launcherType: 'Nodejs',
      supportsResponseStreaming: true,
    })
    const fn = (await import(
      pathToFileURL(join(output, 'functions/index.func/index.js')).href
    )) as {
      default: Parameters<typeof createServer>[1]
    }
    const server = createServer(fn.default)
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    try {
      const { port } = server.address() as AddressInfo
      const response = await fetch(`http://127.0.0.1:${port}/projects/start`)
      expect(response.status).toBe(200)
      expect(await response.text()).toContain('Benos Start')
    } finally {
      server.close()
    }
  }, 60_000)

  it('netlify: a Frameworks API function for every non-static path', async () => {
    const root = project('netlify')
    await buildWith(root, netlifyAdapter())
    const entry = join(
      root,
      '.netlify/v1/functions/benos-start/benos-start.mjs',
    )
    expect(readFileSync(entry, 'utf8')).toContain(
      `export const config = { path: '/*', preferStatic: true }`,
    )
    const fn = (await import(pathToFileURL(entry).href)) as {
      default: (request: Request, context: unknown) => Promise<Response>
    }
    const response = await fn.default(
      new Request('https://demo.netlify.app/projects/router'),
      {},
    )
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('Typed router')
  }, 60_000)

  it('static: every page prerendered, with 404.html, and no server', async () => {
    const page = (text: string) =>
      `export default function Page() { return <p>${text}</p> }\n`
    const root = project('static', {
      'src/routes/index.tsx': page('Home page'),
      'src/routes/docs/[slug].tsx': `${page('Doc')}export const entries = () => [{ slug: 'a' }, { slug: 'b' }]\n`,
      'src/routes/_404.tsx': page('Missing page'),
    })
    await buildWith(root, staticAdapter())
    expect(
      readFileSync(join(root, 'dist/client/index.html'), 'utf8'),
    ).toContain('Home page')
    expect(existsSync(join(root, 'dist/client/docs/a/index.html'))).toBe(true)
    expect(existsSync(join(root, 'dist/client/docs/b/index.html'))).toBe(true)
    expect(readFileSync(join(root, 'dist/client/404.html'), 'utf8')).toContain(
      'Missing page',
    )
    expect(existsSync(join(root, 'dist/server'))).toBe(false)
  }, 60_000)

  it('static: refuses apps with actions or server functions', async () => {
    const root = project('static-refused')
    await expect(buildWith(root, staticAdapter())).rejects.toThrow(
      /static export cannot run actions or server functions/,
    )
  }, 60_000)
})

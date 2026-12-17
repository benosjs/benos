/**
 * Deployment adapters. An adapter supplies the server bundle's entry (it
 * imports the app's handler from `virtual:benos-start/server`) and an
 * `adapt` step that lays out the build for its platform. The server bundle
 * includes every dependency, so the output needs no `node_modules`.
 */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export interface AdaptContext {
  /** The project root. */
  root: string
  /** The build output directory (`dist`). */
  outDir: string
  /** The client build (`dist/client`), prerendered pages included. */
  clientDir: string
  /** The server build (`dist/server`): `index.js` (the adapter entry) and `handler.js`. */
  serverDir: string
  /** The prerendered paths. */
  prerendered: readonly string[]
  log(message: string): void
}

export interface Adapter {
  name: string
  /** Source of the server bundle's entry module; omitted for a static export. */
  entry?: string
  /** Prerender every page (a static export). */
  prerenderAll?: boolean
  adapt?(context: AdaptContext): void | Promise<void>
}

const HANDLER = `import handler from 'virtual:benos-start/server'`

export interface NodeAdapterOptions {
  /** Trust `X-Forwarded-Proto` and `X-Forwarded-Host` (behind your own proxy). */
  trustProxy?: boolean
}

/**
 * Node: `node dist/server/index.js` listens on `PORT` (default 3000) and
 * `HOST`, serves `dist/client` (with prerendered pages), and hands the rest
 * to the handler. `BENOS_START_NO_LISTEN=1` imports it without listening.
 */
export function nodeAdapter(options: NodeAdapterOptions = {}): Adapter {
  return {
    name: 'node',
    entry: `${HANDLER}
import { serve } from '@benosjs/start/node'
import { fileURLToPath } from 'node:url'

export { handler }
export const client = fileURLToPath(new URL('../client', import.meta.url))
if (!process.env.BENOS_START_NO_LISTEN)
  serve(handler, { client, trustProxy: ${options.trustProxy === true} }).then((server) => {
    const address = server.address()
    const port = typeof address === 'object' && address ? address.port : address
    console.log('Benos Start listening on port ' + port)
  })
`,
    adapt({ log }) {
      log('Benos Start (node): run `node dist/server/index.js`')
    },
  }
}

/** Bun: `bun dist/server/index.js` serves through `Bun.serve`. */
export function bunAdapter(): Adapter {
  return {
    name: 'bun',
    entry: `${HANDLER}
import { join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export { handler }
const client = fileURLToPath(new URL('../client', import.meta.url))

async function file(pathname) {
  let path
  try { path = decodeURIComponent(pathname) } catch { return null }
  for (const candidate of path.endsWith('/') ? [join(client, path, 'index.html')] : [join(client, path), join(client, path, 'index.html')]) {
    const full = normalize(candidate)
    if (!full.startsWith(client + sep)) continue
    const found = Bun.file(full)
    if ((await found.exists()) && !(await found.stat()).isDirectory()) return found
  }
  return null
}

export const server = Bun.serve({
  port: process.env.PORT ? Number(process.env.PORT) : 3000,
  hostname: process.env.HOST || '0.0.0.0',
  async fetch(request) {
    if (request.method === 'GET' || request.method === 'HEAD') {
      const found = await file(new URL(request.url).pathname)
      if (found) return new Response(request.method === 'HEAD' ? null : found)
    }
    return handler(request, {})
  },
})
console.log('Benos Start listening on port ' + server.port)
`,
    adapt({ log }) {
      log('Benos Start (bun): run `bun dist/server/index.js`')
    },
  }
}

/** Deno: `deno run --allow-net --allow-read --allow-env dist/server/index.js`. */
export function denoAdapter(): Adapter {
  return {
    name: 'deno',
    entry: `${HANDLER}
import { contentType } from '@benosjs/start/node'
import { join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export { handler }
const client = fileURLToPath(new URL('../client', import.meta.url))

async function file(pathname) {
  let path
  try { path = decodeURIComponent(pathname) } catch { return null }
  for (const candidate of path.endsWith('/') ? [join(client, path, 'index.html')] : [join(client, path), join(client, path, 'index.html')]) {
    const full = normalize(candidate)
    if (!full.startsWith(client + sep)) continue
    try {
      const info = await Deno.stat(full)
      if (info.isFile) return full
    } catch {}
  }
  return null
}

Deno.serve({ port: Deno.env.get('PORT') ? Number(Deno.env.get('PORT')) : 3000, hostname: Deno.env.get('HOST') || '0.0.0.0' }, async (request) => {
  if (request.method === 'GET' || request.method === 'HEAD') {
    const found = await file(new URL(request.url).pathname)
    if (found) {
      const body = request.method === 'HEAD' ? null : (await Deno.open(found)).readable
      return new Response(body, { headers: { 'content-type': contentType(found) } })
    }
  }
  return handler(request, { env: Deno.env.toObject() })
})
`,
    adapt({ log }) {
      log(
        'Benos Start (deno): run `deno run --allow-net --allow-read --allow-env dist/server/index.js`',
      )
    },
  }
}

export interface CloudflareAdapterOptions {
  /** The Worker's name in `wrangler.json`; default `benos-start`. */
  name?: string
  /** Default today's date at build time. */
  compatibilityDate?: string
}

/**
 * Cloudflare Workers: `dist/server/index.js` is a fetch module and
 * `dist/wrangler.json` serves `dist/client` as static assets (they win over
 * the Worker) with `nodejs_compat` for `AsyncLocalStorage`. Deploy with
 * `wrangler deploy -c dist/wrangler.json`. Bindings arrive as
 * `event.platform.env` and through `env()`.
 */
export function cloudflareAdapter(
  options: CloudflareAdapterOptions = {},
): Adapter {
  return {
    name: 'cloudflare',
    entry: `${HANDLER}

export default {
  fetch(request, env, context) {
    return handler(request, { env, waitUntil: (promise) => context.waitUntil(promise), context })
  },
}
`,
    adapt({ outDir, log }) {
      const wrangler = {
        name: options.name ?? 'benos-start',
        main: 'server/index.js',
        compatibility_date:
          options.compatibilityDate ?? new Date().toISOString().slice(0, 10),
        compatibility_flags: ['nodejs_compat'],
        assets: { directory: 'client', binding: 'ASSETS' },
        no_bundle: true,
        rules: [{ type: 'ESModule', globs: ['**/*.js'] }],
      }
      writeFileSync(
        join(outDir, 'wrangler.json'),
        JSON.stringify(wrangler, null, 2) + '\n',
      )
      log(
        'Benos Start (cloudflare): deploy with `wrangler deploy -c dist/wrangler.json`',
      )
    },
  }
}

export interface VercelAdapterOptions {
  /** The Node runtime; default `nodejs22.x`. */
  runtime?: string
  /** Seconds; Vercel's default when omitted. */
  maxDuration?: number
}

/**
 * Vercel (Build Output API v3): `.vercel/output` with the client files as
 * static output and one streaming Node function for everything else.
 * Deploy with `vercel deploy --prebuilt`.
 */
export function vercelAdapter(options: VercelAdapterOptions = {}): Adapter {
  return {
    name: 'vercel',
    entry: `${HANDLER}
import { nodeListener } from '@benosjs/start/node'

export default nodeListener(handler, { trustProxy: true })
`,
    adapt({ root, clientDir, serverDir, log }) {
      const output = join(root, '.vercel', 'output')
      rmSync(output, { recursive: true, force: true })
      mkdirSync(output, { recursive: true })
      cpSync(clientDir, join(output, 'static'), { recursive: true })
      const fn = join(output, 'functions', 'index.func')
      cpSync(serverDir, fn, { recursive: true })
      writeFileSync(
        join(fn, 'package.json'),
        JSON.stringify({ type: 'module' }) + '\n',
      )
      writeFileSync(
        join(fn, '.vc-config.json'),
        JSON.stringify(
          {
            runtime: options.runtime ?? 'nodejs22.x',
            handler: 'index.js',
            launcherType: 'Nodejs',
            supportsResponseStreaming: true,
            ...(options.maxDuration
              ? { maxDuration: options.maxDuration }
              : {}),
          },
          null,
          2,
        ) + '\n',
      )
      writeFileSync(
        join(output, 'config.json'),
        JSON.stringify(
          {
            version: 3,
            routes: [
              {
                src: '^/assets/(.*)$',
                headers: {
                  'cache-control': 'public, max-age=31536000, immutable',
                },
                continue: true,
              },
              { handle: 'filesystem' },
              { src: '/(.*)', dest: '/index' },
            ],
          },
          null,
          2,
        ) + '\n',
      )
      log('Benos Start (vercel): deploy with `vercel deploy --prebuilt`')
    },
  }
}

/**
 * Netlify (Frameworks API): `.netlify/v1/functions/benos-start` handles
 * every path that is not a static file (`config.path = '/*'` with
 * `preferStatic`). Publish `dist/client` (`publish = "dist/client"` in
 * `netlify.toml`).
 */
export function netlifyAdapter(): Adapter {
  return {
    name: 'netlify',
    entry: `${HANDLER}

export default (request, context) =>
  handler(request, { context, waitUntil: context.waitUntil ? (promise) => context.waitUntil(promise) : undefined })
`,
    adapt({ root, serverDir, log }) {
      const output = join(root, '.netlify', 'v1', 'functions', 'benos-start')
      rmSync(output, { recursive: true, force: true })
      mkdirSync(output, { recursive: true })
      cpSync(serverDir, join(output, 'server'), { recursive: true })
      writeFileSync(
        join(output, 'server', 'package.json'),
        JSON.stringify({ type: 'module' }) + '\n',
      )
      writeFileSync(
        join(output, 'benos-start.mjs'),
        `export { default } from './server/index.js'

export const config = { path: '/*', preferStatic: true }
`,
      )
      log(
        'Benos Start (netlify): publish dist/client; the function is in .netlify/v1/functions',
      )
    },
  }
}

/**
 * A static export: every page is prerendered into `dist/client` (dynamic
 * pages through their `entries`), with `404.html`. The build fails if the
 * app has actions or server functions, which need a server.
 */
export function staticAdapter(): Adapter {
  return {
    name: 'static',
    prerenderAll: true,
    adapt({ serverDir, clientDir, log }) {
      rmSync(serverDir, { recursive: true, force: true })
      log(`Benos Start (static): upload ${clientDir}`)
    },
  }
}

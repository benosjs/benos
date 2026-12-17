/**
 * `@benosjs/start/vite`: the Benos Start Vite plugin. It includes
 * `@benosjs/vite`, turns `src/routes/` into the typed route module behind
 * `@benosjs/start/routes`, writes `.benos/routes.d.ts`, replaces
 * `*.server.ts` modules with fetch stubs in the browser build, gives islands
 * their ids, serves pages through the handler in development, and on
 * `vite build` builds the client and the server, prerenders, and runs the
 * adapter.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import benos, { type BenosViteOptions } from '@benosjs/vite'
import {
  isRunnableDevEnvironment,
  type Plugin,
  type ResolvedConfig,
  type ViteDevServer,
} from 'vite'
import type { Adapter } from './adapters/shared.js'
import { nodeAdapter } from './adapters/shared.js'
import { sendResponse, toRequest } from './node.js'
import { generateRoutesModule, generateTypes } from './plugin/generate.js'
import { addIslandIds, findIslandCalls } from './plugin/islands.js'
import { exportNames, parseModule } from './plugin/parse.js'
import { scanRoutes, shortHash, type RouteTree } from './plugin/scan.js'
import { dataPath, PRERENDER_HEADER, prerenderPaths } from './paths.js'
import type {
  Assets,
  AssetList,
  CsrfOptions,
  Handler,
  StartApp,
} from './server.js'

export type { Adapter, AdaptContext } from './adapters/shared.js'

export interface StartOptions {
  /** The routes folder; default `src/routes`. */
  routes?: string
  /** The source folder scanned for server functions and islands; default `src`. */
  src?: string
  /** Deployment target; default the Node adapter. */
  adapter?: Adapter
  /** The document's `lang`; default `en`. */
  lang?: string
  /** CSRF protection; `false` turns it off (only behind your own protection). */
  csrf?: CsrfOptions | false
  /** Options for the Benos JSX compiler. */
  benos?: BenosViteOptions
}

const ROUTES_ID = '@benosjs/start/routes'
const RESOLVED_ROUTES = '\0benos-start:routes'
const SERVER_ID = 'virtual:benos-start/server'
const RESOLVED_SERVER = '\0benos-start:server'
const ENTRY_ID = 'virtual:benos-start/entry'
const RESOLVED_ENTRY = '\0benos-start:entry'
const ASSETS_ID = 'virtual:benos-start/assets'
const RESOLVED_ASSETS = '\0benos-start:assets'
const SERVER_ONLY = /\.server\.(?:tsx|ts|jsx|js|mts|mjs)$/
const SOURCE = /\.(?:tsx|ts|jsx|js|mts|mjs)$/
const SERVER_ONLY_IMPORTS = new Set([
  '@benosjs/start/server',
  '@benosjs/start/node',
])

interface ServerFunctionFile {
  file: string
  rel: string
  names: string[]
}
interface IslandFile {
  file: string
  rel: string
  ids: string[]
}

const toPosix = (path: string): string => path.split(sep).join('/')

/** Every source file under `directory`, skipping dot folders and node_modules. */
function walkSources(directory: string, out: string[] = []): string[] {
  if (!existsSync(directory)) return out
  for (const name of readdirSync(directory).sort()) {
    if (name.startsWith('.') || name === 'node_modules') continue
    const full = join(directory, name)
    if (statSync(full).isDirectory()) walkSources(full, out)
    else if (SOURCE.test(name) && !name.endsWith('.d.ts')) out.push(full)
  }
  return out
}

/** A server function's id: stable across builds, distinct per export. */
export function functionId(rel: string, name: string): string {
  return `f${shortHash(`${rel}#${name}`)}`
}

interface ManifestChunk {
  file: string
  imports?: string[]
  dynamicImports?: string[]
  css?: string[]
  isEntry?: boolean
}
type Manifest = Record<string, ManifestChunk>

/** A chunk's file and its static imports' files, with every stylesheet. */
function collect(manifest: Manifest, key: string, base: string): AssetList {
  const js: string[] = []
  const css: string[] = []
  const seen = new Set<string>()
  const visit = (name: string): void => {
    if (seen.has(name)) return
    seen.add(name)
    const chunk = manifest[name]
    if (!chunk) return
    js.push(base + chunk.file)
    for (const file of chunk.css ?? []) css.push(base + file)
    for (const child of chunk.imports ?? []) visit(child)
  }
  visit(key)
  return { js, css }
}

/** The Benos Start plugin (it includes `@benosjs/vite`). */
export function start(options: StartOptions = {}): Plugin[] {
  const adapter = options.adapter ?? nodeAdapter()
  let config: ResolvedConfig
  let root = process.cwd()
  let routesDir = ''
  let srcDir = ''
  let benosDir = ''
  let tree: RouteTree | undefined
  let functions: ServerFunctionFile[] = []
  let islands: IslandFile[] = []
  let build = false

  const rel = (file: string): string => toPosix(relative(root, file))
  const importPath = (file: string): string => JSON.stringify(toPosix(file))

  const scan = (): void => {
    tree = scanRoutes(root, routesDir)
    functions = []
    islands = []
    for (const file of walkSources(srcDir)) {
      const code = readFileSync(file, 'utf8')
      if (SERVER_ONLY.test(file)) {
        let names: string[]
        try {
          names = exportNames(parseModule(code, file).program)
        } catch (error) {
          throw new Error(
            `Benos Start could not parse ${rel(file)}: ${error instanceof Error ? error.message : String(error)}`,
            { cause: error },
          )
        }
        functions.push({ file, rel: rel(file), names })
        continue
      }
      const calls = findIslandCalls(code, file, rel(file))
      if (calls.length)
        islands.push({
          file,
          rel: rel(file),
          ids: calls.map((call) => call.id),
        })
    }
    writeGenerated()
  }

  const writeIfChanged = (file: string, content: string): void => {
    if (existsSync(file) && readFileSync(file, 'utf8') === content) return
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
  }

  const writeGenerated = (): void => {
    if (!tree) return
    writeIfChanged(join(benosDir, 'routes.d.ts'), generateTypes(tree))
    writeIfChanged(
      join(benosDir, 'entry-client.js'),
      `// Generated by @benosjs/start. Do not edit.
import { startClient } from '@benosjs/start/client'
import * as app from '@benosjs/start/routes'

startClient(app)
`,
    )
    const islandModules = islands.flatMap((entry) =>
      entry.ids.map(
        (id) =>
          `  ${JSON.stringify(id)}: () => import(${JSON.stringify(toPosix(relative(benosDir, entry.file)))}),`,
      ),
    )
    writeIfChanged(
      join(benosDir, 'entry-islands.js'),
      `// Generated by @benosjs/start. Do not edit.
import { startIslands } from '@benosjs/start/islands'

startIslands({
${islandModules.join('\n')}
})
`,
    )
    writeIfChanged(join(benosDir, '.gitignore'), '*\n')
  }

  const serverModule = (): string => {
    const middleware = ['ts', 'js', 'mts', 'mjs']
      .map((extension) => join(srcDir, `middleware.${extension}`))
      .find((file) => existsSync(file))
    const entries = functions.flatMap((entry) =>
      entry.names.map(
        (name) =>
          `  ${JSON.stringify(functionId(entry.rel, name))}: () => import(${importPath(entry.file)}).then((m) => m[${JSON.stringify(name)}]),`,
      ),
    )
    return `import { createHandler } from '@benosjs/start/server'
import { pages, modules, createRouter } from ${JSON.stringify(ROUTES_ID)}
import assets from ${JSON.stringify(ASSETS_ID)}
${middleware ? `import middleware from ${importPath(middleware)}` : 'const middleware = undefined'}

export const app = {
  pages,
  modules,
  createRouter,
  middleware,
  functions: {
${entries.join('\n')}
  },
  assets,
  dev: ${!build},
  lang: ${JSON.stringify(options.lang ?? 'en')},
  csrf: ${JSON.stringify(options.csrf ?? {})},
}

export const handler = createHandler(app)
export default handler
`
  }

  const assetsModule = (): string => {
    const base = config.base
    if (!build) {
      const assets: Assets = {
        entry: `${base}.benos/entry-client.js`,
        preload: [],
        css: [],
        routes: {},
        islandsEntry: `${base}.benos/entry-islands.js`,
        headExtra: `<script type="module" src="${base}@vite/client"></script>`,
      }
      return `export default ${JSON.stringify(assets)}`
    }
    const clientOut = resolve(
      root,
      config.environments.client?.build.outDir ?? 'dist/client',
    )
    const manifestFile = join(clientOut, '.vite', 'manifest.json')
    if (!existsSync(manifestFile))
      throw new Error(
        'Benos Start: the client build has no manifest; build the client first',
      )
    const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as Manifest
    const entryKey = '.benos/entry-client.js'
    const entry = collect(manifest, entryKey, base)
    const islandsKey = '.benos/entry-islands.js'
    const islandsEntry = manifest[islandsKey]
      ? collect(manifest, islandsKey, base)
      : undefined
    const routes: Record<string, AssetList> = {}
    for (const file of tree?.files.values() ?? []) {
      if (manifest[file.rel])
        routes[file.id] = collect(manifest, file.rel, base)
    }
    const islandAssets: Record<string, AssetList> = {}
    for (const entryFile of islands)
      if (manifest[entryFile.rel]) {
        const list = collect(manifest, entryFile.rel, base)
        for (const id of entryFile.ids) islandAssets[id] = list
      }
    const assets: Assets = {
      entry: entry.js[0] ?? `${base}${manifest[entryKey]?.file ?? ''}`,
      preload: entry.js.slice(1),
      css: entry.css,
      routes,
      ...(islandsEntry?.js[0]
        ? {
            islandsEntry: islandsEntry.js[0],
            islandsPreload: islandsEntry.js.slice(1),
          }
        : {}),
      islands: islandAssets,
    }
    return `export default ${JSON.stringify(assets)}`
  }

  const invalidate = (server: ViteDevServer): void => {
    for (const environment of Object.values(server.environments)) {
      for (const id of [RESOLVED_ROUTES, RESOLVED_SERVER, RESOLVED_ASSETS]) {
        const module = environment.moduleGraph.getModuleById(id)
        if (module) environment.moduleGraph.invalidateModule(module)
      }
    }
  }

  const plugin: Plugin = {
    name: '@benosjs/start',
    enforce: 'pre',
    config(user, env) {
      const prefixes = user.envPrefix
        ? Array.isArray(user.envPrefix)
          ? user.envPrefix
          : [user.envPrefix]
        : ['VITE_']
      const projectRoot = resolve(user.root ?? process.cwd())
      const clientOut =
        user.environments?.client?.build?.outDir ?? 'dist/client'
      const serverOut = user.environments?.ssr?.build?.outDir ?? 'dist/server'
      return {
        appType: 'custom',
        envPrefix: [...new Set([...prefixes, 'BENOS_PUBLIC_'])],
        builder: {},
        optimizeDeps: {
          exclude: [
            '@benosjs/start',
            '@benosjs/start/routes',
            '@benosjs/start/client',
            '@benosjs/start/islands',
          ],
        },
        environments: {
          client: {
            build: {
              outDir: clientOut,
              manifest: true,
              emptyOutDir: true,
              rollupOptions: {
                input: {
                  client: resolve(projectRoot, '.benos/entry-client.js'),
                  islands: resolve(projectRoot, '.benos/entry-islands.js'),
                },
              },
            },
          },
          ssr: {
            ...(env.command === 'build'
              ? { resolve: { noExternal: true } }
              : {}),
            build: {
              outDir: serverOut,
              ssr: true,
              emptyOutDir: true,
              copyPublicDir: false,
              rollupOptions: {
                input: { handler: SERVER_ID, index: ENTRY_ID },
                output: { format: 'es', entryFileNames: '[name].js' },
              },
            },
          },
        },
      }
    },
    configResolved(resolved) {
      config = resolved
      root = resolved.root
      build = resolved.command === 'build'
      routesDir = resolve(root, options.routes ?? 'src/routes')
      srcDir = resolve(root, options.src ?? 'src')
      benosDir = resolve(root, '.benos')
      scan()
    },
    resolveId(id, importer) {
      if (id === ROUTES_ID) return RESOLVED_ROUTES
      if (id === SERVER_ID) return RESOLVED_SERVER
      if (id === ENTRY_ID) return RESOLVED_ENTRY
      if (id === ASSETS_ID) return RESOLVED_ASSETS
      if (
        SERVER_ONLY_IMPORTS.has(id) &&
        this.environment.config.consumer === 'client' &&
        importer !== RESOLVED_ROUTES
      )
        this.error(
          `${id} is server-only, but ${importer ? rel(importer) : 'a module'} imports it in the browser build. Move the code to a *.server.ts module or a loader.`,
        )
      return null
    },
    load(id) {
      if (id === RESOLVED_ROUTES) {
        const routes = tree ?? (scan(), tree)
        if (!routes) throw new Error('Benos Start could not scan the routes')
        return generateRoutesModule(
          routes,
          this.environment.config.consumer === 'client' ? 'client' : 'server',
        )
      }
      if (id === RESOLVED_SERVER) return serverModule()
      if (id === RESOLVED_ASSETS) return assetsModule()
      if (id === RESOLVED_ENTRY)
        return (
          adapter.entry ??
          `export { default } from ${JSON.stringify(SERVER_ID)}`
        )
      return null
    },
    transform(code, id) {
      const clean = id.split('?', 1)[0] ?? id
      if (clean.includes('/node_modules/') || clean.startsWith('\0'))
        return null
      if (
        SERVER_ONLY.test(clean) &&
        this.environment.config.consumer === 'client'
      ) {
        const file = rel(clean)
        const names = exportNames(parseModule(code, clean).program)
        const lines = [
          `import { serverFunction as __fn } from '@benosjs/start'`,
        ]
        for (const name of names) {
          const stub = `__fn(${JSON.stringify(functionId(file, name))})`
          lines.push(
            name === 'default'
              ? `export default ${stub}`
              : `export const ${name} = ${stub}`,
          )
        }
        return { code: lines.join('\n') + '\n', map: null }
      }
      if (!SOURCE.test(clean)) return null
      const calls = findIslandCalls(code, clean, rel(clean))
      if (calls.length === 0) return null
      return { code: addIslandIds(code, calls), map: null }
    },
    configureServer(server) {
      const routes = routesDir + sep
      const onChange = (file: string): void => {
        if (!file.startsWith(srcDir + sep)) return
        try {
          scan()
        } catch (error) {
          server.config.logger.error(
            error instanceof Error ? error.message : String(error),
          )
          return
        }
        if (
          file.startsWith(routes) ||
          SERVER_ONLY.test(file) ||
          /[/\\]middleware\.[^/\\]+$/.test(file)
        ) {
          invalidate(server)
          server.ws.send({ type: 'full-reload' })
        }
      }
      server.watcher.on('add', onChange)
      server.watcher.on('unlink', onChange)
      server.watcher.on('change', (file) => {
        if (file.startsWith(routes)) onChange(file)
      })
      return () => {
        server.middlewares.use((incoming, outgoing, next) => {
          void (async () => {
            const environment = server.environments.ssr
            if (!environment || !isRunnableDevEnvironment(environment)) {
              next(new Error('Benos Start needs a runnable ssr environment'))
              return
            }
            try {
              const module = (await environment.runner.import(SERVER_ID)) as {
                handler: Handler
              }
              const controller = new AbortController()
              outgoing.on('close', () => {
                if (!outgoing.writableFinished) controller.abort()
              })
              const response = await module.handler(
                toRequest(incoming, {}, controller.signal),
              )
              await sendResponse(outgoing, response)
            } catch (error) {
              if (error instanceof Error) server.ssrFixStacktrace(error)
              next(error)
            }
          })()
        })
      }
    },
    buildApp: {
      order: 'pre',
      async handler(builder) {
        const client = builder.environments.client
        const ssr = builder.environments.ssr
        if (!client || !ssr)
          throw new Error('Benos Start needs the client and ssr environments')
        await builder.build(client)
        await builder.build(ssr)
        const clientDir = resolve(root, client.config.build.outDir)
        const serverDir = resolve(root, ssr.config.build.outDir)
        const prerendered = await prerender(
          join(serverDir, 'handler.js'),
          clientDir,
          adapter.prerenderAll === true,
          (message) => builder.config.logger.info(message),
        )
        await adapter.adapt?.({
          root,
          outDir: dirname(clientDir),
          clientDir,
          serverDir,
          prerendered,
          log: (message) => builder.config.logger.info(message),
        })
      },
    },
  }

  return [plugin, benos(options.benos ?? {})]
}

/**
 * Renders the prerendered routes with the built handler into the client
 * directory: `<path>/index.html` and the page's data file for client
 * navigation. Returns the paths.
 */
async function prerender(
  handlerFile: string,
  clientDir: string,
  all: boolean,
  log: (message: string) => void,
): Promise<string[]> {
  const module = (await import(pathToFileURL(handlerFile).href)) as {
    app: StartApp
    handler: Handler
  }
  if (all) {
    const actions: string[] = []
    for (const page of module.app.pages) {
      const route = await module.app.modules[page.id]?.()
      if (route?.actions) actions.push(page.pattern)
    }
    if (actions.length || Object.keys(module.app.functions ?? {}).length)
      throw new Error(
        `Benos Start: a static export cannot run actions or server functions (${[...actions, ...(Object.keys(module.app.functions ?? {}).length ? ['*.server.ts'] : [])].join(', ')})`,
      )
  }
  const { paths, skipped } = await prerenderPaths(module.app, all)
  for (const pattern of skipped)
    log(
      `Benos Start: ${pattern} is dynamic and has no entries(); not prerendered`,
    )
  const origin = 'http://localhost'
  const write = (path: string, body: string): void => {
    const file = join(clientDir, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, body)
  }
  for (const path of paths) {
    const page = await module.handler(
      new Request(origin + path, { headers: { [PRERENDER_HEADER]: '1' } }),
    )
    if (page.status !== 200) {
      throw new Error(
        `Benos Start: prerendering ${path} answered ${page.status}`,
      )
    }
    write(
      path === '/' ? 'index.html' : `${path.slice(1)}/index.html`,
      await page.text(),
    )
    const data = await module.handler(new Request(origin + dataPath(path)))
    write(dataPath(path).slice(1), await data.text())
  }
  if (all) {
    const missing = await module.handler(
      new Request(`${origin}/__benos_404__`, {
        headers: { [PRERENDER_HEADER]: '1' },
      }),
    )
    write('404.html', await missing.text())
  }
  if (paths.length) log(`Benos Start: prerendered ${paths.length} page(s)`)
  return paths
}

export default start

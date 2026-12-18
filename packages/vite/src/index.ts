import {
  transformJsx,
  type Optimization,
  type TransformResult,
} from '@benosjs/compiler'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Plugin, ResolvedConfig } from 'vite'

const HMR_RUNTIME = '@benosjs/vite/hmr'

/**
 * This package's own copy of the hot-update runtime, beside this module:
 * `hmr.development.js` in the published package, `hmr.ts` in the source.
 */
function ownHmrRuntime(): string | undefined {
  for (const name of ['./hmr.development.js', './hmr.ts']) {
    const path = fileURLToPath(new URL(name, import.meta.url))
    if (existsSync(path)) return path
  }
  return undefined
}

export interface BenosViteOptions {
  include?: RegExp | readonly RegExp[]
  exclude?: RegExp | readonly RegExp[]
  optimization?: Optimization
}

function matches(
  value: string,
  pattern: RegExp | readonly RegExp[] | undefined,
): boolean {
  if (!pattern) return false
  return pattern instanceof RegExp
    ? pattern.test(value)
    : pattern.some((item) => item.test(value))
}

function isSourceModule(id: string): boolean {
  const clean = id.split('?', 1)[0] ?? id
  return /\.(?:tsx|jsx)$/.test(clean)
}

const docs = 'https://github.com/benosjs/benos/blob/main/docs/diagnostics.md'

export default function benos(options: BenosViteOptions = {}): Plugin {
  let config: ResolvedConfig | undefined
  return {
    name: '@benosjs/vite',
    enforce: 'pre',
    config() {
      return {
        optimizeDeps: {
          // The hot-update runtime is not listed: it must share the app's copy
          // of core and DOM, which Vite optimizes together with it when they
          // come from node_modules and serves from source when they are linked.
          include: ['@benosjs/dom/internal'],
        },
      }
    },
    configResolved(next) {
      config = next
    },
    async resolveId(source, importer, resolveOptions) {
      if (source !== HMR_RUNTIME) return null
      // The compiler imports the runtime by name. A project that gets this
      // plugin through another package cannot resolve that name itself, so
      // fall back to the copy that ships with the plugin.
      const resolved = await this.resolve(source, importer, {
        ...resolveOptions,
        skipSelf: true,
      })
      return resolved ?? ownHmrRuntime() ?? null
    },
    transform(code, id) {
      const clean = id.split('?', 1)[0] ?? id
      if (!isSourceModule(clean)) return null
      if (options.include && !matches(clean, options.include)) return null
      if (matches(clean, options.exclude)) return null
      // A server build gets the same output as the client build: the server
      // renderer walks plans and direct skeletons alike, and the two builds
      // must agree on where every dynamic position is.
      let result: TransformResult
      try {
        result = transformJsx(code, {
          filename: clean,
          development: config?.command === 'serve',
          // Hot updates swap components in place; only Vite's dev client
          // provides import.meta.hot.
          hmr: config?.command === 'serve' && config.server.hmr !== false,
          // Vite's own Oxc transform strips TypeScript after this plugin,
          // unless the project turned it off.
          typescript: config?.oxc === false ? 'strip' : 'preserve',
          optimization:
            options.optimization ??
            (config?.command === 'build' ? 'safe' : 'none'),
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        throw new Error(`Benos JSX transform failed for ${clean}: ${message}`, {
          cause: error,
        })
      }
      for (const diagnostic of result.diagnostics)
        this.warn({
          message: `${diagnostic.message} (${docs}#${diagnostic.code})`,
          id: clean,
          loc: {
            line: diagnostic.location.line,
            column: diagnostic.location.column,
          },
        })
      return { code: result.code, map: result.map }
    },
  }
}

export { benos }

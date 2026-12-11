import {
  transformJsx,
  type Optimization,
  type TransformResult,
} from '@benosjs/compiler'
import type { Plugin, ResolvedConfig } from 'vite'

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
          include: ['@benosjs/dom/internal'],
        },
      }
    },
    configResolved(next) {
      config = next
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

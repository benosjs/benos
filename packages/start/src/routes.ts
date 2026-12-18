/**
 * `@benosjs/start/routes`: the app's route references. The Benos Start Vite
 * plugin resolves this import to a module generated from `src/routes/`, and
 * `.benos/routes.d.ts` types it. This file only runs when the plugin is
 * missing.
 */
import type { RegisteredRoutes } from './index.js'

export const routes: RegisteredRoutes = new Proxy(
  {},
  {
    get(_target, key) {
      throw new Error(
        `@benosjs/start/routes: routes.${String(key)} needs the Benos Start Vite plugin (@benosjs/start/vite)`,
      )
    },
  },
) as RegisteredRoutes

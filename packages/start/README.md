# @benosjs/start

![Benos logo](https://raw.githubusercontent.com/benosjs/benos/main/assets/brand/benos-mark-navy.png)

Benos Start is Benos's meta-framework: `src/routes/` becomes a
server-rendered, streamed, hydrated app with typed links, server loaders,
form actions, server functions, islands, prerendering, and deployment
adapters (Node, Bun, Deno, Cloudflare, Vercel, Netlify, static).

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import { start } from '@benosjs/start/vite'
import node from '@benosjs/start/adapters/node'

export default defineConfig({ plugins: [start({ adapter: node() })] })
```

```tsx
// src/routes/projects/[id].tsx
import { notFound } from '@benosjs/start'
import type { LoaderEvent } from '@benosjs/start'
import { routes } from '@benosjs/start/routes'
import { projects } from '../../lib/db.js'

export function loader(event: LoaderEvent<'/projects/:id'>) {
  const project = projects.find((item) => item.id === event.params.id)
  if (!project) throw notFound()
  return project
}

export default function Project() {
  const project = routes.projects.id.match().data
  return <h1>{project().name}</h1>
}
```

`vite` runs the development server, `vite build` builds the client and the
server and runs the adapter, and `node dist/server/index.js` serves the
result. Start a new app with `npm create benos@latest my-app -- --ssr`.

See the [Benos Start guide](https://github.com/benosjs/benos/blob/main/docs/start.md).

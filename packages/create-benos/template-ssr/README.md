# Benos Start app

![Benos logo](https://raw.githubusercontent.com/benosjs/benos/main/assets/brand/benos-mark-navy.png)

This app was created with `create-benos --ssr`. It uses Benos Start: files in
`src/routes/` are server-rendered, streamed, and hydrated pages with typed
links, server loaders, and form actions.

```sh
__PACKAGE_MANAGER__ install
__PACKAGE_MANAGER__ run dev
```

| Script  | What it does                                                   |
| ------- | -------------------------------------------------------------- |
| `dev`   | Development server with server rendering and hot reload        |
| `build` | Client and server builds, prerendering, and the adapter output |
| `start` | Serves the build with Node (`PORT`, `HOST`)                    |
| `test`  | Unit tests for loaders and actions                             |
| `lint`  | ESLint and Prettier                                            |

To deploy somewhere other than a Node server, change the adapter in
`vite.config.ts` to `bun`, `deno`, `cloudflare`, `vercel`, `netlify`, or
`static` from `@benosjs/start/adapters/<name>`.

Read the [Benos Start guide](https://github.com/benosjs/benos/blob/main/docs/start.md).

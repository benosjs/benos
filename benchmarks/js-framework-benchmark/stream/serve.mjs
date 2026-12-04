/* global console */
// One framework's streaming page on node:http, started by run-stream.mjs in
// its own process (so no server shares an event loop with another or with
// the measuring client). Build first (run-stream.mjs does):
//
//   NODE_ENV=production node stream/serve.mjs <framework> <port>
//
// GET / renders the page through the framework's server entry; GET /assets/*
// serves the client build, gzip'd when the browser accepts it (precompressed
// once at startup, so compression costs no time per request).
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { clientAssets, location } from './frameworks.mjs'

const [framework, portArgument] = process.argv.slice(2)
const port = Number(portArgument)
if (!framework || !port) throw new Error('Usage: serve.mjs <framework> <port>')
if (port >= 4173 && port <= 4175)
  throw new Error('Ports 4173-4175 are not ours')

const { dist } = location(framework)
const assets = clientAssets(framework)
const { handle } = await import(
  pathToFileURL(resolve(dist, 'server/server.js')).href
)

const files = new Map()
const assetDirectory = resolve(dist, 'client/assets')
for (const name of readdirSync(assetDirectory)) {
  const body = readFileSync(resolve(assetDirectory, name))
  files.set(`/assets/${name}`, { body, gzip: gzipSync(body, { level: 9 }) })
}

const server = createServer((request, response) => {
  const path = (request.url ?? '/').split('?')[0]
  if (path === '/') {
    Promise.resolve(handle(response, assets)).catch((error) => {
      console.error(error)
      if (!response.headersSent) response.writeHead(500)
      response.end()
    })
    return
  }
  const file = files.get(path)
  if (!file) {
    response.writeHead(404).end()
    return
  }
  const gzip = /\bgzip\b/.test(request.headers['accept-encoding'] ?? '')
  const body = gzip ? file.gzip : file.body
  response.writeHead(200, {
    'content-type': 'text/javascript; charset=utf-8',
    'content-length': body.length,
    'cache-control': 'no-store',
    ...(gzip ? { 'content-encoding': 'gzip' } : {}),
  })
  response.end(body)
})

server.listen(port, '127.0.0.1', () => {
  console.log(`ready ${framework} http://127.0.0.1:${port}/`)
})

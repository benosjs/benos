/* global console */
import { PassThrough } from 'node:stream'
import { renderToPipeableStream } from 'react-dom/server'
import { App } from './app.jsx'
import { loadRows } from '../shared/data.js'
import { documentHead, documentTail } from '../shared/document.js'

// React 19 streaming: `renderToPipeableStream` flushes the shell (with the
// Suspense fallback) at `onShellReady`, then the boundary as a hidden segment
// plus React's inline swap script. The client entry goes through
// `bootstrapModules`, which React emits as an async module script right
// after the shell, so `hydrateRoot` can run before the boundary arrives.
export function handle(response, assets) {
  return new Promise((resolve, reject) => {
    const rows = loadRows()
    const body = new PassThrough()
    body.on('data', (chunk) => response.write(chunk))
    body.on('end', () => {
      response.end(documentTail())
      resolve()
    })
    const { pipe } = renderToPipeableStream(<App rows={rows} />, {
      bootstrapModules: [assets.entry],
      onShellReady() {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
        response.write(documentHead({ title: 'Stream: React', assets }))
        pipe(body)
      },
      onShellError: reject,
      onError(error) {
        console.error(error)
      },
    })
  })
}

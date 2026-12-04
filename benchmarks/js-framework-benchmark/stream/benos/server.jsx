/** @jsxImportSource @benosjs/dom */
import { renderToStream } from '@benosjs/server'
import { App } from './app.jsx'
import { documentHead, documentTail, moduleScript } from '../shared/document.js'

// Benos streaming as docs/ssr.md describes it: `renderToStream` resolves when
// the shell is ready, the Suspense boundary follows as a patch, and the
// client entry loads `async` from the head so `hydrate` can claim the shell
// while the patch is still on its way (it waits for the shell itself).
export async function handle(response, assets) {
  const { stream, status, headers } = await renderToStream(() => <App />)
  headers.set('content-type', 'text/html; charset=utf-8')
  response.writeHead(status, Object.fromEntries(headers))
  response.write(
    documentHead({
      title: 'Stream: Benos',
      assets,
      head: moduleScript(assets.entry, { async: true }),
    }),
  )
  for await (const chunk of stream) response.write(chunk)
  response.end(documentTail())
}

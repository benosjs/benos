import { generateHydrationScript, renderToStream } from '@solidjs/web'
import { App } from './app.jsx'
import {
  documentHead,
  documentTail,
  moduleScript,
} from '../../stream/shared/document.js'

// Solid 2 streaming: `renderToStream` flushes the shell with the <Loading>
// fallback, then the boundary's content and its serialized data. The head
// carries Solid's hydration script (which also records events for replay
// after hydration). The client entry is written right after the shell, as
// an async module, so `hydrate` can run before the boundary arrives; this
// is where React's `bootstrapModules` puts its entry too.
export function handle(response, assets) {
  return new Promise((resolve) => {
    let started = false
    renderToStream(() => <App />, {
      onCompleteShell: ({ write }) =>
        write(moduleScript(assets.entry, { async: true })),
    }).pipe({
      write: (chunk) => {
        // The head goes out with the shell, as in the other servers.
        if (!started) {
          started = true
          response.writeHead(200, {
            'content-type': 'text/html; charset=utf-8',
          })
          response.write(
            documentHead({
              title: 'Stream: Solid 2',
              assets,
              head: generateHydrationScript(),
            }),
          )
        }
        response.write(chunk)
      },
      end: () => {
        response.end(documentTail())
        resolve()
      },
    })
  })
}

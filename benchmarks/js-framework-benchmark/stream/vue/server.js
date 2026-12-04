import { createSSRApp } from 'vue'
import { renderToNodeStream } from 'vue/server-renderer'
import App from './App.vue'
import { inlineJson } from '../shared/data.js'
import { documentHead, documentTail, moduleScript } from '../shared/document.js'

// Vue 3 streams in order: `renderToNodeStream` pushes the markup up to the
// <Suspense> boundary, waits for the async setup inside it, then continues.
// The fallback is never rendered on the server and nothing after the
// boundary is sent before its data. Hydration needs the whole document
// (`mount` claims the finished DOM), so the client entry is the deferred
// module of Vue's SSR guide and runs once parsing ends; the rows the async
// setup recorded go out as an inline script after the app.
export async function handle(response, assets) {
  const context = {}
  const stream = renderToNodeStream(createSSRApp(App), context)
  let started = false
  for await (const chunk of stream) {
    // The head goes out with the first rendered chunk, as in the others.
    if (!started) {
      started = true
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      response.write(
        documentHead({
          title: 'Stream: Vue',
          assets,
          head: moduleScript(assets.entry),
        }),
      )
    }
    response.write(chunk)
  }
  response.end(
    documentTail(
      `<script>self.__streamRows=${inlineJson(context.rows)}</script>`,
    ),
  )
}

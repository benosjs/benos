import { render } from 'svelte/server'
import App from './App.svelte'
import { inlineJson, loadRows } from '../shared/data.js'
import { documentHead, documentTail, moduleScript } from '../shared/document.js'

// Not streamed. `render` from svelte/server is synchronous in 5.59 (its
// awaitable form, for `experimental.async`, still resolves to one string),
// so the closest equivalent is the SvelteKit shape: await the data, render
// the whole page, send it in one piece. The first byte therefore waits for
// the 300 ms data. The rows go to the browser as an inline script and
// `hydrate` receives them as the same prop; the client entry is a deferred
// module, as hydration needs the finished document.
export async function handle(response, assets) {
  const rows = await loadRows()
  const { head, body } = render(App, { props: { rows } })
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  response.end(
    documentHead({
      title: 'Stream: Svelte',
      assets,
      head: head + moduleScript(assets.entry),
    }) +
      body +
      documentTail(`<script>self.__streamRows=${inlineJson(rows)}</script>`),
  )
}

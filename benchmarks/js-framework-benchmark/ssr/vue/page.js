import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import App from './App.vue'

// Compiled by @vitejs/plugin-vue in SSR mode (vite.ssr.config.mjs), so the
// template becomes Vue's string-concatenating ssrRender function. createSSRApp
// is the app an SSR page hydrates with; its output carries Vue's fragment
// comments.
export function render(rows) {
  return renderToString(createSSRApp(App, { rows }))
}

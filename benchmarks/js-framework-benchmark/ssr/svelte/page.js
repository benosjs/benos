import { render as renderSvelte } from 'svelte/server'
import App from './App.svelte'

// Compiled by @sveltejs/vite-plugin-svelte in server mode (vite.ssr.config.mjs).
// Svelte's server output always carries its hydration comments.
export function render(rows) {
  return renderSvelte(App, { props: { rows } }).body
}

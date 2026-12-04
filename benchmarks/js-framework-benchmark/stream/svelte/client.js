import { hydrate } from 'svelte'
import App from './App.svelte'
import { loadRows } from '../shared/data.js'

window.__streamMismatches = []
hydrate(App, {
  target: document.getElementById('app'),
  props: { rows: window.__streamRows ?? (await loadRows()) },
})

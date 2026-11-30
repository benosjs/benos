/** @jsxImportSource @benosjs/dom */
import { hydrate } from '@benosjs/dom/hydrate'
import { App } from './app.jsx'

window.__streamMismatches = []
hydrate(() => <App />, document.getElementById('app'), {
  onMismatch: (info) => window.__streamMismatches.push(info),
})

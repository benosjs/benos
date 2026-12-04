import { hydrateRoot } from 'react-dom/client'
import { App } from './app.jsx'
import { loadRows } from '../shared/data.js'

// The boundary's inline script delivers the server's rows. If it already ran,
// the promise is resolved; otherwise it resolves when the script lands. Only
// a page without a server render would load the rows itself.
function streamedRows() {
  if (window.__streamRows) return Promise.resolve(window.__streamRows)
  if (!document.getElementById('boundary')) return loadRows()
  return new Promise((resolve) => {
    window.__streamRowsReady = () => resolve(window.__streamRows)
  })
}

window.__streamMismatches = []
hydrateRoot(document.getElementById('app'), <App rows={streamedRows()} />, {
  onRecoverableError: (error) => window.__streamMismatches.push(String(error)),
})

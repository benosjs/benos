import { hydrate } from '@solidjs/web'
import { App } from './app.jsx'

window.__streamMismatches = []
hydrate(() => <App />, document.getElementById('app'))

import { createSSRApp } from 'vue'
import App from './App.vue'

window.__streamMismatches = []
const app = createSSRApp(App)
app.config.warnHandler = (message) => window.__streamMismatches.push(message)
app.mount('#app')

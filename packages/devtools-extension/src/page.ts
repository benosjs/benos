// What the panel and the sidebar learn about where they run: in DevTools the
// inspected tab and theme come from `chrome.devtools`; outside it (the
// extension's own tests open these pages in a tab), from the query string.
import { connectToInspectedPage } from './port-connection.js'
import type { PanelConnection } from './connection.js'

const params = new URLSearchParams(location.search)
export const devtools =
  typeof chrome !== 'undefined' && chrome.devtools ? chrome.devtools : undefined

export const theme: 'light' | 'dark' =
  (devtools ? devtools.panels.themeName : params.get('theme')) === 'dark'
    ? 'dark'
    : 'light'

export function connect(): PanelConnection {
  const tabId = devtools
    ? devtools.inspectedWindow.tabId
    : Number(params.get('tabId'))
  const tools = devtools
  return connectToInspectedPage(
    tabId,
    tools
      ? {
          evaluate: (expression) => tools.inspectedWindow.eval(expression),
          origin: () =>
            new Promise((resolve) =>
              tools.inspectedWindow.eval('location.origin', (result) =>
                resolve(typeof result === 'string' ? result : null),
              ),
            ),
        }
      : {},
  )
}

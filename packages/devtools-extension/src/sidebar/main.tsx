import { render } from '@benosjs/dom'
import { Sidebar } from './Sidebar.js'
import { connect, devtools, theme } from '../page.js'
import '../panel/styles.css'

const connection = connect()

/**
 * Calls `listener` when the Elements panel's selection changes, after storing
 * the selected element (`$0`) in the page's hook for `element.inspect`.
 * Outside DevTools a `benos-devtools-selection` event on this window stands
 * in for a selection change.
 */
function onSelectionChange(listener: () => void): () => void {
  if (!devtools) {
    window.addEventListener('benos-devtools-selection', listener)
    return () =>
      window.removeEventListener('benos-devtools-selection', listener)
  }
  const tools = devtools
  const changed = (): void =>
    tools.inspectedWindow.eval(
      'window.__BENOS_DEVTOOLS_HOOK__ && window.__BENOS_DEVTOOLS_HOOK__.mark($0)',
      () => listener(),
    )
  tools.panels.elements.onSelectionChanged.addListener(changed)
  changed()
  return () => tools.panels.elements.onSelectionChanged.removeListener(changed)
}

const root = document.getElementById('root') ?? document.body
render(
  () => (
    <Sidebar
      connection={connection}
      theme={theme}
      onSelectionChange={onSelectionChange}
    />
  ),
  root,
)

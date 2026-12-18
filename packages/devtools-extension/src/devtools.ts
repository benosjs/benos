// The DevTools page: adds the Benos panel and the Benos pane of the Elements
// panel (the Inspector in Firefox).
chrome.devtools.panels.create('Benos', 'icons/icon-32.png', 'panel.html')
chrome.devtools.panels.elements.createSidebarPane('Benos', (pane) => {
  pane.setPage('sidebar.html')
})

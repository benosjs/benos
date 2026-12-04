/* global setTimeout */
// The page every framework renders, as data: a shell of 100 rows known up
// front, and 50 rows that only exist after a fixed server delay. The same
// module is bundled into every server and client build, so the rows, the
// labels and the delay are identical everywhere.

export const SHELL_ROWS = 100
export const DATA_ROWS = 50
export const DATA_DELAY_MS = 300

export const shellRows = Array.from({ length: SHELL_ROWS }, (_, index) => ({
  id: index + 1,
  label: `Shell row ${index + 1}`,
}))

function makeDataRows() {
  return Array.from({ length: DATA_ROWS }, (_, index) => ({
    id: index + 1,
    label: `Data row ${index + 1}`,
  }))
}

/**
 * The slow data source. On the server it is the 300 ms "query". In the
 * browser, `window.__streamClientLoadCalls` counts calls and
 * `window.__streamClientLoads` counts loads that completed: a completed load
 * means the framework did not reuse the server's data, and the runner fails
 * the page. (A call alone is not one: Solid 2 runs an adopted async compute
 * once during hydration, with a Promise that never settles, to track reads.)
 */
export function loadRows() {
  const browser = typeof window !== 'undefined'
  if (browser)
    window.__streamClientLoadCalls = (window.__streamClientLoadCalls ?? 0) + 1
  return new Promise((resolve) => {
    setTimeout(() => {
      if (browser)
        window.__streamClientLoads = (window.__streamClientLoads ?? 0) + 1
      resolve(makeDataRows())
    }, DATA_DELAY_MS)
  })
}

/** JSON that is safe inside an inline `<script>` (U+2028/9 are legal there). */
export function inlineJson(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}

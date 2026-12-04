// The HTML document around each framework's app. Every page gets the same
// head: a title and a modulepreload for each client chunk, so every browser
// starts fetching the framework's JavaScript at the same point. Only the
// entry <script> differs, placed where the framework's own streaming setup
// puts it (see each server entry).

/**
 * @param {{ title: string, assets: { entry: string, preloads: string[] }, head?: string }} options
 */
export function documentHead({ title, assets, head = '' }) {
  const preloads = assets.preloads
    .map((href) => `<link rel="modulepreload" crossorigin href="${href}">`)
    .join('')
  return (
    `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
    `<title>${title}</title>${preloads}${head}</head>` +
    `<body><div id="app">`
  )
}

export function documentTail(beforeBodyEnd = '') {
  return `</div>${beforeBodyEnd}</body></html>`
}

export const moduleScript = (src, { async = false } = {}) =>
  `<script type="module" crossorigin src="${src}"${async ? ' async' : ''}></script>`

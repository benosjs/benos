/* global URL, console, process */
// Writes llms.txt (an index of the user documentation, per llmstxt.org) and
// llms-full.txt (the same documents in full) at the repository root.
//
//   node scripts/build-llms.mjs [--check]

import { readFile, writeFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const base = 'https://github.com/benosjs/benos/blob/main/'
const sections = [
  [
    'Guides',
    [
      'docs/getting-started.md',
      'docs/router.md',
      'docs/async.md',
      'docs/query.md',
      'docs/forms.md',
      'docs/ssr.md',
      'docs/testing.md',
      'docs/editor.md',
      'docs/react-migration.md',
      'docs/ui/README.md',
    ],
  ],
  [
    'Reference',
    [
      'docs/api-reference.md',
      'docs/event-ordering.md',
      'docs/diagnostics.md',
      'docs/stability.md',
    ],
  ],
  ['Architecture', ['docs/architecture/README.md', 'docs/architecture/ssr.md']],
]

const read = (path) => readFile(new URL(path, root), 'utf8').catch(() => null)
const titleOf = (text, path) => /^#\s+(.+)$/m.exec(text)?.[1] ?? path
const summaryOf = (text) =>
  (
    text
      .replace(/^#.*$/m, '')
      .split(/\n\s*\n/)
      .map((part) => part.trim())
      .find(
        (part) =>
          part &&
          !part.startsWith('#') &&
          !part.startsWith('```') &&
          !part.startsWith('|') &&
          !part.startsWith('!'),
      ) ?? ''
  )
    .replace(/\s+/g, ' ')
    .slice(0, 220)

let index = `# Benos

> Benos is a TypeScript-first fine-grained frontend framework. Components run once, signals update DOM bindings synchronously, and ownership makes effects, listeners, refs, and cleanup deterministic. First-party router, async resources, query, forms, server rendering with streaming, and a UI registry.

Key rules: components run once, so read props through \`props.name\` (never destructure them) and read signals inside JSX, functions, \`computed\`, or \`effect\`. Lists use \`<For each by>\`; conditionals use \`<Show when fallback>\`. Start an app with \`npm create benos@latest\`.
`
let full = index
for (const [section, paths] of sections) {
  index += `\n## ${section}\n\n`
  for (const path of paths) {
    const text = await read(path)
    if (!text) continue
    const summary = summaryOf(text)
    index += `- [${titleOf(text, path)}](${base}${path})${summary ? `: ${summary}` : ''}\n`
    full += `\n\n<!-- ${path} -->\n\n${text.trim()}\n`
  }
}

const outputs = { 'llms.txt': index, 'llms-full.txt': full }
if (process.argv.includes('--check')) {
  for (const [name, text] of Object.entries(outputs))
    if ((await read(name)) !== text) {
      console.error(`${name} is out of date; run node scripts/build-llms.mjs`)
      process.exitCode = 1
    }
} else {
  for (const [name, text] of Object.entries(outputs))
    await writeFile(new URL(name, root), text)
  console.log(
    `Wrote llms.txt (${index.length} B) and llms-full.txt (${full.length} B)`,
  )
}

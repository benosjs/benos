/* global fetch, console, process, URL */
// Phase 17's leading indicators, tracked quarterly and not promised: npm
// weekly downloads per published package, GitHub stars, forks, contributors,
// open issues, and the median first-response time of the last 30 issues.
// Public data only; no token needed (set GITHUB_TOKEN to raise rate limits).
//
//   node scripts/ecosystem-indicators.mjs [--json]

import { readdirSync, readFileSync } from 'node:fs'

const repo = 'benosjs/benos'
const packages = readdirSync(new URL('../packages/', import.meta.url))
  .map((name) => {
    try {
      return JSON.parse(
        readFileSync(
          new URL(`../packages/${name}/package.json`, import.meta.url),
          'utf8',
        ),
      )
    } catch {
      return null
    }
  })
  .filter((json) => json && !json.private)
  .map((json) => json.name)
  .sort()

const github = (path) =>
  fetch(`https://api.github.com/${path}`, {
    headers: {
      accept: 'application/vnd.github+json',
      ...(process.env.GITHUB_TOKEN
        ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
        : {}),
    },
  }).then((response) => (response.ok ? response.json() : null))

const downloads = {}
for (const name of packages) {
  const response = await fetch(
    `https://api.npmjs.org/downloads/point/last-week/${name}`,
  )
  downloads[name] = response.ok ? (await response.json()).downloads : null
}
const info = await github(`repos/${repo}`)
const contributors = await github(`repos/${repo}/contributors?per_page=100`)
const issues =
  (await github(`repos/${repo}/issues?state=all&per_page=30`)) ?? []
const responses = []
for (const issue of issues.filter((item) => !item.pull_request)) {
  const comments = await github(
    `repos/${repo}/issues/${issue.number}/comments?per_page=1`,
  )
  const first = comments?.[0]
  if (first)
    responses.push(
      (Date.parse(first.created_at) - Date.parse(issue.created_at)) / 3_600_000,
    )
}
responses.sort((a, b) => a - b)
const result = {
  date: new Date().toISOString().slice(0, 10),
  weeklyDownloads: downloads,
  stars: info?.stargazers_count ?? null,
  forks: info?.forks_count ?? null,
  contributors: Array.isArray(contributors) ? contributors.length : null,
  openIssues: info?.open_issues_count ?? null,
  medianFirstResponseHours: responses.length
    ? Number(responses[responses.length >> 1].toFixed(1))
    : null,
}
if (process.argv.includes('--json'))
  console.log(JSON.stringify(result, null, 2))
else {
  console.log(`Benos ecosystem indicators, ${result.date}`)
  for (const [name, count] of Object.entries(downloads))
    console.log(`  ${name}: ${count ?? 'n/a'} downloads last week`)
  console.log(
    `  stars ${result.stars}, forks ${result.forks}, contributors ${result.contributors}, open issues ${result.openIssues}, median first response ${result.medianFirstResponseHours ?? 'n/a'} h`,
  )
}

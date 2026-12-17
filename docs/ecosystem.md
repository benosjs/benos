# Ecosystem and adoption

Phase 17 of the [road to 1.0](./Benos-final-version.md) works on what drives
adoption and tracks leading indicators. Adoption itself can't be engineered,
so nothing here is a promise.

## Project infrastructure

| Item                         | Where                                                                                           |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| Contribution guide           | [CONTRIBUTING.md](../CONTRIBUTING.md)                                                           |
| Security policy              | [SECURITY.md](../SECURITY.md)                                                                   |
| Governance and maintainers   | [GOVERNANCE.md](../GOVERNANCE.md)                                                               |
| RFC process                  | [docs/rfcs/README.md](./rfcs/README.md)                                                         |
| Stability and LTS policy     | [docs/stability.md](./stability.md)                                                             |
| Issue and pull request forms | `.github/ISSUE_TEMPLATE/`, `.github/PULL_REQUEST_TEMPLATE.md`                                   |
| Public benchmark evidence    | [benchmarks/README.md](../benchmarks/README.md), with raw result files in `benchmarks/results/` |

Labels for newcomers: `good first issue` (one package, clear expected result)
and `help wanted`.

## Integrations

| Need                             | Status                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------- |
| Vite                             | First-party: `@benosjs/vite`                                                                |
| Vitest                           | Included in the `create-benos` starter                                                      |
| Playwright                       | Used by the repository's own browser suites; see `playwright.config.ts` for a working setup |
| ESLint                           | First-party: `@benosjs/eslint-plugin`                                                       |
| Tailwind                         | Works through Tailwind's Vite plugin; Benos uses `class`, so no adapter is needed           |
| React                            | `@benosjs/react` bridge and `@benosjs/codemod` (Phase 16)                                   |
| Auth, i18n, analytics, Storybook | Not yet first-party; tracked as Phase 17 follow-ups                                         |

## Showcase apps

The dashboard (`examples/dashboard`, server rendered and streamed), the
flagship app (`examples/flagship`), the UI gallery (`examples/ui-gallery`), and
the counter and todo starters. Deploying them needs hosting accounts and is a
maintainer step.

## Leading indicators

Measured with `node scripts/ecosystem-indicators.mjs` and recorded here each
quarter.

| Date       | `@benosjs/core` weekly downloads | Stars | Forks | Contributors | Open issues | Median first response  |
| ---------- | -------------------------------- | ----- | ----- | ------------ | ----------- | ---------------------- |
| 2026-12-11 | 667                              | 0     | 0     | 1            | 1           | n/a (no responses yet) |

Weekly downloads for every package on 2026-12-11: core 667, dom 651,
eslint-plugin 575, compiler 521, vite 506, create-benos 379, async 303, benos
287, primitives 284, pixel 271, router 271, server 266, query 261, forms 239.

## Not done by this phase

Co-maintainers for each package, a discussion forum, release posts, talks, and
deployed showcase apps need people and accounts, not code. The js-framework-
benchmark entry is ready in `benchmarks/js-framework-benchmark/official/`; the
upstream pull request is a maintainer step.

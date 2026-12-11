# Contributing to Benos

Thank you for helping. This guide covers how to set up the repository, what a
change needs before review, and how larger changes are proposed.

## Set up

Benos needs Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` and pnpm 10.17.0.

```sh
pnpm install
pnpm build
pnpm test
```

Browser suites run with Playwright in Chromium, Firefox, and WebKit:

```sh
pnpm exec playwright install chromium firefox webkit
pnpm gallery:build
pnpm --filter @benosjs/dashboard build
pnpm --filter @benosjs/dashboard build:ssr
pnpm exec playwright test
```

## Find something to work on

- Issues labelled [`good first issue`](https://github.com/benosjs/benos/labels/good%20first%20issue) are scoped to one package and have a clear expected result.
- Issues labelled [`help wanted`](https://github.com/benosjs/benos/labels/help%20wanted) are larger but agreed on.
- Anything else: comment on the issue first so the work is not duplicated.

## What a pull request needs

- A focused change with tests. Behavior changes need a test that fails before
  the change; performance changes need before-and-after numbers from the
  benchmarks in `benchmarks/`, measured in the same interleaved rounds.
- The checks CI runs: `pnpm lint`, `pnpm test`, `pnpm typecheck:types`,
  `pnpm size`, `pnpm check:public-imports`, `pnpm check:doc-examples`, and the
  browser suites for anything that touches the DOM.
- A CHANGELOG entry under the top unreleased section for anything a user can
  notice.
- Documentation updated with the change (`docs/`).
- No public API change and no change to the guarantees in
  `docs/architecture/` without an accepted RFC (below).
- Size caps in `scripts/check-size.mjs` are part of the contract: a pull request
  that raises one states the byte cost, the measured gain, and the alternative
  considered.

Track pull requests are merged with a merge commit; documentation pull requests
are squashed.

## Propose a larger change (RFCs)

New public APIs, changes to documented guarantees, new packages, and changes to
the hydration protocol go through an RFC. See [docs/rfcs/README.md](docs/rfcs/README.md).

## Report a security problem

Do not open a public issue. See [SECURITY.md](SECURITY.md).

## Code of conduct

Be kind and specific. Critique code and ideas, not people. Maintainers may
remove comments or block accounts that make the project hostile to others.

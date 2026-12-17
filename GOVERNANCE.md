# Governance

## Roles

- **Maintainers** review and merge pull requests, cut releases, and decide on
  RFCs. They are the owners of the `benosjs` GitHub organization and anyone they add with write access.
- **Package owners** are maintainers responsible for one package: they review
  every change to it and keep its documentation and benchmarks current. The
  goal is at least two owners per published package, so no package depends on
  one person.
- **Contributors** are everyone who opens issues, pull requests, or RFCs.

## Decisions

Day-to-day changes are decided in pull request review: one maintainer approval,
and the package owner's approval for that package. Changes that need an RFC
(see [docs/rfcs/README.md](docs/rfcs/README.md)) are decided when the RFC is
accepted by the maintainers, after a final comment period of at least seven
days.

## Becoming a maintainer

A contributor with a record of reviewed changes to a package can be nominated
by any maintainer. The nomination is accepted if no maintainer objects within
seven days. Maintainers who are inactive for six months move to emeritus and
can return at any time.

## Releases

Releases follow [docs/release-checklist.md](docs/release-checklist.md) and the
stability policy in [docs/stability.md](docs/stability.md). Publishing runs
only from the `release` workflow, with provenance, after a maintainer approves
the `release` environment.

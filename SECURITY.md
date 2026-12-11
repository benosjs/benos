# Security policy

## Supported versions

The latest minor release of every `@benosjs/*` package receives security fixes.
From 1.0, the previous major also receives them for the LTS window in
[docs/stability.md](docs/stability.md).

## Reporting a vulnerability

Report privately through GitHub's private vulnerability reporting:
[Report a vulnerability](https://github.com/benosjs/benos/security/advisories/new).
Do not open a public issue or pull request for a suspected vulnerability.

Please include the affected package and version, a minimal reproduction, and
the impact you expect (for example HTML injection in server output, a bypass of
URL sanitizing, or payload data leaking between requests).

What happens next:

- An acknowledgement within 3 working days.
- An assessment and, if confirmed, a fix on a private branch, released as a
  patch for every supported version.
- A published advisory with credit to the reporter, unless you ask otherwise.

## Scope

In scope: the published `@benosjs/*` packages, the `create-benos` starter, the
`benos` registry CLI, and the hydration and streaming runtime scripts the
server emits. Out of scope: example apps in `examples/` and third-party
dependencies (report those upstream; we will update our pins).

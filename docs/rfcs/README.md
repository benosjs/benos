# RFCs

An RFC (request for comments) is how larger changes to Benos are proposed,
discussed, and decided before they are built.

## When an RFC is needed

- a new public export, option, or package
- a change to a guarantee documented in `docs/architecture/`
- a change to the hydration or streaming protocol
- a deprecation or removal
- a size-cap increase above 512 B for one package

Bug fixes, performance work that keeps behavior and output, documentation, and
new registry components do not need one.

## Process

1. Copy [0000-template.md](./0000-template.md) to `docs/rfcs/0000-short-title.md`
   and open a pull request with it. The pull request is the discussion.
2. Maintainers label it `rfc: discussing`. Expect questions about the
   alternatives, the cost in bytes and time, and what it breaks.
3. When the discussion settles, a maintainer proposes a disposition (accept,
   decline, or postpone) and starts a **final comment period** of seven days.
4. After the period, the RFC is merged with its number (the pull request
   number) and status, or closed with the reason recorded.
5. An accepted RFC is implemented in its own pull requests, each linking it.

## Status

| RFC | Title | Status |
| --- | ----- | ------ |
| —   | —     | —      |

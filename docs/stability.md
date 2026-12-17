# Stability policy

This policy takes effect with Benos 1.0. Until then, 0.x minor releases may
change public APIs, as the changelog records.

## Semantic versioning

Every published `@benosjs/*` package follows [Semantic Versioning](https://semver.org/).
All packages share one version and are released together.

The **public API** is what the package's `exports` map exposes and what
`docs/api-reference.md` documents, plus:

- the behavior guarantees in `docs/architecture/` (run-once components,
  ownership and disposal order, synchronous signal updates, event ordering)
- the server HTML protocol and its root-marker version, the payload format,
  and the streaming patch format
- the `benos` CLI's commands and the registry item format

Not public, and free to change in any release: `@benosjs/dom/internal`,
`@benosjs/core/internal`, anything prefixed `__benos`, compiled output shapes,
development-only warnings and their wording, devtools protocol messages, and
bundle sizes (which are tracked and capped, but not promised).

| Change                                                          | Release |
| --------------------------------------------------------------- | ------- |
| Bug fix that restores documented behavior                       | patch   |
| New export, option, or component; performance work              | minor   |
| Removal or incompatible change of anything public               | major   |
| A new hydration protocol version the previous client can't read | major   |

## Deprecations

A public API is deprecated in a minor release, with a development-build
warning that names the replacement and a changelog entry, and is removed no
earlier than the next major and at least six months later. Renamed APIs ship a
codemod (`@benosjs/codemod`).

## Long-term support

The current major receives features and fixes. When a new major ships, the
previous major receives security fixes and critical bug fixes for 12 months.

## Supported environments

- **Browsers:** the last two versions of Chrome, Edge, Firefox, and Safari
  (desktop and iOS), and Firefox ESR. Published code targets ES2022.
- **Server runtimes:** Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` and the
  current Bun release; server code uses Web-standard APIs only.
- **TypeScript:** 5.9 and later.
- **Vite:** 8.x for `@benosjs/vite`.

Dropping a runtime that is still in its upstream support window is a major
change. Dropping one that reached its end of life is a minor change, announced
in the changelog.

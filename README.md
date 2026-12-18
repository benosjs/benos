# Benos

![Benos logo](https://raw.githubusercontent.com/benosjs/benos/main/assets/brand/benos-mark-navy.png)

Benos is a TypeScript-first fine-grained frontend framework. Components run
once, signals update DOM bindings synchronously, and ownership makes effects,
listeners, refs, and cleanup deterministic.

## Create an app

```sh
npm create benos@latest my-app
cd my-app
npm install
npm run dev
```

The starter also works with pnpm, Yarn, and Bun. It includes TypeScript/TSX,
Vite, Vitest, ESLint, Prettier, signals, components, `<Show>`, and `<For>`.

## Documentation

- [Getting started](docs/getting-started.md)
- [API reference](docs/api-reference.md)
- [Router guide](docs/router.md)
- [Async guide](docs/async.md)
- [Query guide](docs/query.md)
- [Forms guide](docs/forms.md)
- [Server rendering guide](docs/ssr.md)
- [Testing guide](docs/testing.md)
- [Editor support](docs/editor.md)
- [React migration guide](docs/react-migration.md)
- [Vue migration guide](docs/vue-migration.md)
- [Svelte migration guide](docs/svelte-migration.md)
- [Benos UI guide and component catalog](docs/ui/README.md)
- [Event ordering](docs/event-ordering.md)
- [Architecture](docs/architecture/README.md)
- [Roadmap](docs/roadmap.md)
- [v0.1 readiness](docs/checkpoints/v0.1-readiness.md)
- [Release checklist](docs/release-checklist.md)
- [Stability policy](docs/stability.md)
- [Ecosystem and adoption](docs/ecosystem.md)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [GOVERNANCE.md](GOVERNANCE.md), the
[RFC process](docs/rfcs/README.md), and [SECURITY.md](SECURITY.md) for
reporting vulnerabilities.

## Development

Benos requires Node.js `^22.18.0 || ^24.11.0 || >=26.0.0` and pnpm 10.17.0
for repository work. The range intersects Babel 8 and Vitest 5 support; Node
24.8 is below the supported 24.x floor.

```sh
pnpm install
pnpm test
pnpm build
pnpm lint
```

## License

MIT. See [LICENSE](LICENSE).

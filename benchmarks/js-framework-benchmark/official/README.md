# Benos in the official js-framework-benchmark

[`keyed-benos/`](./keyed-benos) is the Benos entry for the official [krausest/js-framework-benchmark](https://github.com/krausest/js-framework-benchmark), in the layout that project requires:

- the reference HTML of `keyed/vanillajs`
- Bootstrap from the root `css/` directory
- fixed dependency versions and a lockfile
- `npm install` and `npm run build-prod` to build

It uses the published `@benosjs/*` 0.7.3 packages and `@benosjs/vite` with its default build settings (`safe` optimization). The app is idiomatic Benos:

- rows are plain values in one signal, keyed by `id` in `<For>`
- the selection is one signal read by each row's `class`
- an update replaces row objects under the same key, so only their label text changes
- there are no `requestAnimationFrame` calls, manual DOM writes, or explicit event delegation, so none of the benchmark's style notes apply

It passes the checks the official contribution guide requires:

- **Keyed check:** `npm run isKeyed` reports it keyed for run, remove, and swap, and finds its row HTML correct.
- **Smoke test:** `npm run bench -- --runner playwright --smoketest true` passed.
- **CSP:** `npm run checkCSP` passed.

All three were checked on 2026-11-30 against upstream commit `0f4e789` (2026-11-22).

## Running it locally

The official driver is not part of this repository. Clone it next to the Benos checkouts, never inside one. The commands below are what CV-9c used on macOS with Node 26.10 and npm 11.19.

```sh
cd "<somewhere outside the Benos checkouts>"
git clone --depth 1 https://github.com/krausest/js-framework-benchmark.git jfb-upstream
cd jfb-upstream
# Upstream's lint tooling has a peer conflict (eslint 10 vs eslint-plugin-react 7);
# the runner does not need it.
npm ci --legacy-peer-deps
npm run install-server
(cd webdriver-ts && npm ci && npm run compile)

# Add Benos and build the entries to compare
cp -R "<benos checkout>/benchmarks/js-framework-benchmark/official/keyed-benos" frameworks/keyed/benos
for f in benos solid solid-next svelte vue react-hooks vanillajs; do
  (cd frameworks/keyed/$f && npm ci --legacy-peer-deps && npm run build-prod)
done

npm start   # serves http://localhost:8080; leave it running
```

In another terminal, from `jfb-upstream/webdriver-ts`:

```sh
CB="$HOME/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
npm run bench -- --chromeBinary "$CB" --framework keyed/benos keyed/solid keyed/solid-next keyed/svelte keyed/vue keyed/react-hooks keyed/vanillajs
```

**Choosing the browser:** by default the driver launches the installed Google Chrome. `--chromeBinary` points it at Playwright's Chrome for Testing (153.0.8010.12), the same browser the repository's own runners use, so the user's Chrome is left alone.

**Other options:**

- `--headless true` hides the windows. Official runs are not headless.
- `--count N` overrides the 15 CPU iterations.
- `--benchmark 01_ 07_` limits the operations.
- Results are written as JSON to `webdriver-ts/results/`.

**Entry versions:** the upstream entries are pinned by their lockfiles. At `0f4e789` those are:

| Entry               | Version              |
| ------------------- | -------------------- |
| `keyed/solid`       | solid-js 1.9.3       |
| `keyed/solid-next`  | solid-js 2.0.0-rc.18 |
| `keyed/svelte`      | svelte 5.42.1        |
| `keyed/vue`         | vue 3.5.39           |
| `keyed/react-hooks` | react 19.2.0         |

These are the versions on the public leaderboard, not the current releases.

## Proposed upstream pull request

To be opened by the maintainer from their own fork; nothing has been submitted.

**Title:** Add Benos (keyed)

**Body:**

> Adds a keyed implementation for [Benos](https://github.com/benosjs/benos), a signals-based UI framework with a JSX compiler, version 0.7.3 from npm.
>
> - Built with Vite and `@benosjs/vite` (`npm install && npm run build-prod`); output in `dist/` (`customURL: /dist`).
> - Idiomatic Benos: rows in one signal keyed by id with `<For>`, the selection as one signal, no requestAnimationFrame, no manual DOM manipulation, no explicit event delegation.
> - Checked locally with `npm run bench -- --runner playwright --smoketest true keyed/benos`, `npm run isKeyed keyed/benos`, and `npm run checkCSP keyed/benos`, all passing.

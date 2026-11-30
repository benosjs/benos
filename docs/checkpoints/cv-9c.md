# CV-9c — The official driver

**Status:** Phase 9 step 9c, done 2026-11-30 on `bench/current-versions` in `benos-measure`.

The user approved CV-9b and this step with "Approve, start 9c", answering "Approve CV-9b and start 9c, fetching the official benchmark repo outside this checkout?".

**What changed:** no framework code changed, and nothing was submitted upstream.

**Timings:** none in this checkpoint is a result. The load average was 10–18 throughout. The size results (§3) do not depend on load.

## 1. Setup

**Where the upstream checkout lives:**

- `krausest/js-framework-benchmark` is cloned (depth 1, commit `0f4e789`, 2026-11-22) to `Benos/jfb-upstream`, next to the checkouts and inside none of them.
- Following upstream's own security advice, only the packages the run needs were installed: the root, `server`, `webdriver-ts`, and the seven entries compared.
- npm 11 blocked the packages' install scripts, such as the ChromeDriver download. None is needed.

**Two deviations from the README's commands:**

- **Install flags:** the root `npm ci` fails on a peer conflict in upstream's own lint tooling (eslint 10 against eslint-plugin-react 7), so it runs with `--legacy-peer-deps`.
- **Browser:** the driver launches the installed Google Chrome by default, which is the user's own Chrome. Every run here passes `--chromeBinary` with Playwright's Chrome for Testing 153.0.8010.12, the same browser the repository's runners use.

**Benos entry:** `frameworks/keyed/benos`. The same files are committed here as [`benchmarks/js-framework-benchmark/official/keyed-benos/`](../../benchmarks/js-framework-benchmark/official/keyed-benos), with the setup written up in the [README](../../benchmarks/js-framework-benchmark/official/README.md).

The entry:

- Uses `@benosjs/core` and `@benosjs/dom` 0.7.3 from npm, built by Vite 8.4.0 with `@benosjs/vite` 0.7.3 at its defaults (`safe` optimization for builds).
- Follows vanillajs's reference HTML, with Bootstrap from `/css`, fixed versions, and a lockfile.
- Is idiomatic Benos:
  - rows in one signal, keyed by `id` with `<For>`
  - the selection as one signal read in each row's `class`
  - an update that replaces row objects under the same key
  - no `requestAnimationFrame`, manual DOM writes, or explicit event delegation, so none of the benchmark's style notes (#772, #796, #800, #801) apply

It is the same approach as this repository's own adapter, with the reference markup.

**The checks upstream's contribution guide requires all pass:**

| Check              | Command                                                                             | Result                                                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Smoke test         | `npm run bench -- --runner playwright --headless true --smoketest true keyed/benos` | passed, every operation `success`                                                                                                                   |
| Keyed and row HTML | `npm run isKeyed keyed/benos`                                                       | "benos-v0.7.3-keyed is keyed for 'run benchmark' and keyed for 'remove row benchmark' and keyed for 'swap rows benchmark'"; no HTML structure error |
| CSP                | `npm run checkCSP keyed/benos`                                                      | passed (exit 0, no failure line)                                                                                                                    |

## 2. The upstream entries compared

Their lockfiles pin these versions, which are the versions on the public leaderboard:

| Entry               | Version              | Current release |
| ------------------- | -------------------- | --------------- |
| `keyed/solid`       | solid-js 1.9.3       | 1.9.20          |
| `keyed/solid-next`  | solid-js 2.0.0-rc.18 | 2.0.4           |
| `keyed/svelte`      | svelte 5.42.1        | 5.59.2          |
| `keyed/vue`         | vue 3.5.39           | 3.5.46          |
| `keyed/react-hooks` | react 19.2.0         | 19.3.1          |
| `keyed/vanillajs`   | — (the baseline)     | —               |

**How they differ from this repository's adapters, besides versions:**

- The upstream entries are written in each framework's fastest idiomatic style.
- Solid, for example, keeps a signal per row label and uses `createSelector`. The repository adapters replace row objects instead.
- So the official run answers "Benos against the leaderboard's entries", and the repository run answers "the same app in each framework".

## 3. What the official run covers now

At `0f4e789`, the runner's benchmark list is CPU (01–09), memory (21–25), and sizes (40: 41 uncompressed, 42 compressed, 43 first paint).

The Lighthouse startup benchmarks (30, with results 31–34) are still defined but no longer in the run list, so `--benchmark 30_` selects nothing. This repository's `run-startup.mjs` keeps measuring startup.

**Smoke run, not results:**

- Settings: `--headless true --count 2`, benchmarks 01, 04, 07, 09, and 21 for all seven entries, plus 40 for six.
- Every entry produced results, and the runner exited 0.
- On that loaded machine, Benos was the slowest of the seven at creating 1,000 rows and second slowest at 10,000, ahead of React. That agrees with the repository's own runs.

**Official sizes, load-independent:**

| Entry             | 41 uncompressed (KB) | 42 compressed (KB) | 43 first paint (ms, smoke) |
| ----------------- | -------------------: | -----------------: | -------------------------: |
| Solid 1.9.3       |                 11.5 |                4.5 |                       63.9 |
| Svelte 5.42.1     |                 26.6 |                9.7 |                       85.7 |
| **Benos 0.7.3**   |             **34.8** |           **11.0** |                      126.8 |
| Solid 2.0.0-rc.18 |                 59.5 |               20.3 |                      134.4 |
| Vue 3.5.39        |                 64.3 |               23.3 |                      142.6 |
| React 19.2.0      |                190.3 |               51.4 |                      292.9 |

**On the official entries Benos is third smallest**, behind Solid 1 and Svelte 5.42. In the repository's own builds, Benos was second, ahead of Svelte 5.59.2.

Two things differ between the two measurements:

- **Svelte's version.** The official entry is on Svelte 5.42.1. CV-9b measured +4.2 KB of runtime between 5.57 and 5.59 alone.
- **The bundler.** The official Svelte and Solid entries are built with Rollup and Terser.

So the order between Benos and Svelte depends on which Svelte you measure.

## 4. Running it again (for 9d)

1. Start the server from `jfb-upstream` with `npm start` (port 8080, free now).
2. Run the full benchmark from `jfb-upstream/webdriver-ts`:

   ```sh
   npm run bench -- --chromeBinary "<Chrome for Testing 153>" --framework keyed/benos keyed/solid keyed/solid-next keyed/svelte keyed/vue keyed/react-hooks keyed/vanillajs
   ```

   That is 15 CPU iterations, the official default, not headless.

3. Collect the results from `webdriver-ts/results/`.

The server was stopped at the end of this step, and no process is left running.

## 5. The upstream pull request

The title and body are drafted in the [README](../../benchmarks/js-framework-benchmark/official/README.md#proposed-upstream-pull-request). Opening it needs a fork of `krausest/js-framework-benchmark` under the user's account and is the user's step. Nothing has been pushed anywhere.

It would be best opened after 9d, so the pull request can cite a clean local run. Upstream's maintainer runs all entries again after merging in any case.

## 6. Decisions for you

1. **Approve CV-9c.** 9d, the scorecard, is next. It runs only once the machine is quiet (load average below 3, which it hasn't been today), and I check before every run.
2. **Upstream entries in 9d:** measure them as pinned, the public leaderboard's versions (recommended as the official column). Or also update them locally to current releases, as a second column that is not upstream's.
3. **Upstream pull request:** open it yourself after 9d (recommended), now, or not at all.

CV-9c is committed locally on `bench/current-versions`. Nothing is pushed.

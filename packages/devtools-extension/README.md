# Benos Devtools extension

Private workspace package, not published to npm. It builds the Benos Devtools browser extension for Chrome and Firefox (Manifest V3). The design is [docs/architecture/devtools.md](../../docs/architecture/devtools.md).

## Build and load

```bash
pnpm build
node packages/devtools-extension/scripts/build.mjs
```

The first command builds the Benos packages the extension bundles. The second writes:

- `dist/chrome/` and `dist/firefox/`: unpacked extensions;
- `dist/benos-devtools-chrome-<version>.zip` and `dist/benos-devtools-firefox-<version>.zip`: store packages (skip them with `--no-zip`).

To try it:

- **Chrome** (121 or later): open `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, and pick `dist/chrome`.
- **Firefox** (128 or later): open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on…**, and pick `dist/firefox/manifest.json`.

Then open a page served by a Benos development build on `localhost`, `127.0.0.1`, or `*.localhost`, open the browser's developer tools, and choose the **Benos** panel. On any other origin, the panel offers to enable the extension for that origin.

## Parts

| File                         | Runs in                                                      | Job                                                                                                     |
| ---------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `src/hook-script.ts`         | Content script, MAIN world, `document_start`, all frames     | Installs `__BENOS_DEVTOOLS_HOOK__` before any page script; reports what the page runs                   |
| `src/bridge.ts`              | Content script, isolated world, `document_start`, all frames | Relays between the page (`window.postMessage`) and the background (a runtime port)                      |
| `src/agent-script.ts`        | Injected into the MAIN world on the first panel connection   | Starts the in-page agent from `@benosjs/devtools`                                                       |
| `src/background.ts`          | Service worker (Chrome), event page (Firefox)                | Routes messages per tab, injects the agent, ends its session when the last panel closes, sets the badge |
| `src/devtools.ts`            | DevTools page                                                | Adds the **Benos** panel and the **Benos** pane of the Elements panel                                   |
| `src/panel/`, `src/sidebar/` | DevTools panel and Elements sidebar                          | The UI, a Benos application                                                                             |

The extension runs on local development hosts without asking (`src/hosts.json`); other origins are granted one at a time. It sends nothing off the machine.

## Store submission

`node packages/devtools-extension/scripts/build.mjs` writes the two store packages, `dist/benos-devtools-chrome-<version>.zip` and `dist/benos-devtools-firefox-<version>.zip`. Submitting them needs the project's Chrome Web Store and Firefox Add-ons developer accounts, so it is a maintainer's step. Before submitting:

1. Run `pnpm build`, the build above, and `npx web-ext lint --source-dir packages/devtools-extension/dist/firefox` (0 errors and 0 notices at DT-8c; see the warning below).
2. Load both unpacked builds and go through the manual check: the badge on a development and a production page, the Inspector on the dashboard (`pnpm --filter @benosjs/dashboard dev`), the picker, an edit, a recording with **why?**, and each module tab.
3. Confirm the Firefox add-on id (`devtools@benosjs.dev` in `scripts/build.mjs`); it cannot change after the first submission.

What the listings need:

- **Single purpose**: inspect pages that run development builds of the Benos framework, inside the browser's developer tools.
- **Permissions**: `scripting`, to inject the inspector into the inspected tab when its Benos panel opens, and to register the two content scripts for an origin the user enables. Host access is limited to local development hosts (`localhost`, `127.0.0.1`, `[::1]`, `*.localhost`); any other origin is requested at run time, one origin at a time, from the panel.
- **Data use**: none collected or transmitted. The extension makes no network request of its own; it reads a page module's source map from that page's origin only when the user asks to resolve a stack frame, and saves recordings only to a file the user picks. Firefox's manifest declares `data_collection_permissions: none`.
- **Remote code**: none. Everything runs from the package.
- **Source code** (Firefox asks for it when code is bundled): the packages are bundled but not minified. Point reviewers at this repository at the release tag and these build steps: `pnpm install --frozen-lockfile`, `pnpm build`, `node packages/devtools-extension/scripts/build.mjs`.
- **The `innerHTML` warning** from `web-ext lint`: the Benos DOM runtime, which the panel itself is built with, clones compiler-generated static template HTML through a `<template>` element's `innerHTML`. Those strings are fixed at build time; page data never reaches them (the panel renders every page-supplied string as a text node).

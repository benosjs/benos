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

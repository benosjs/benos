# DT-8c — Inspector panel

**Status:** DT-8b was approved on 2026-11-14. The user's words: "Keep it, start 8c", answering "Keep recording bindings from the first panel connection, and start DT-8c?", so bindings stay recorded from the first panel connection by default, and the attached and retention test projects stay in `pnpm test`. This step built the browser extension with the Inspector panel and the Elements sidebar, on the `devtools` branch in the `benos-devtools` checkout. Nothing is pushed.

## Delivered

- **The extension** (`packages/devtools-extension`, private, not on npm; [README](../../packages/devtools-extension/README.md)), one source tree for Chrome and Firefox, Manifest V3:
  - `hook-script.ts`: content script in the MAIN world at `document_start`. Installs the hook before any page script and reports whether the page runs a development build, a production build, or no Benos.
  - `bridge.ts`: content script in the isolated world. Relays between the page and the background, and reconnects if the background restarts.
  - `agent-script.ts`: injected into the page on the first panel connection.
  - `background.ts`: routes messages per tab, injects the agent, ends its session when the last panel closes (the page drops back to the installed level), sets the toolbar badge (`dev`, `prod`, or none), reloads with bindings from load, and enables a granted origin.
  - `devtools.ts`: adds the **Benos** panel and the **Benos** pane of the Elements panel.
  - Hand-written typings for the few extension APIs used, so no new dependency.
  - Icons made from the brand mark.
  - `scripts/build.mjs`: writes unpacked `dist/chrome` and `dist/firefox` and store zips of about 84 KB each, bundled but not minified for store review.
- **The Inspector panel and the Elements sidebar**, a Benos application:
  - Status screens: connecting, no Benos, production build, restricted origin with an Enable button, unsupported protocol, disconnected.
  - A toolbar with the element picker, a filter, and the Benos version, and a banner offering "Reload and record bindings" when elements predate the connection.
  - The owner tree: lazy, paged 200 at a time, keyboard operable, with hover highlighting the component on the page.
  - Owner details: props, with Invoke for a getter; signals, with an inline-confirmed Edit; computeds, with a stale marker and Evaluate; effects; bindings with the nodes they read; context; locations; and a definition button that reveals the component in the Sources panel.
  - Node details with sources and subscribers; console-style value previews that expand on demand; and live values that flash when they change.
  - The sidebar shows the selected element's component and bindings with current values.
  - Every response is shape-checked before use, since the page could answer in the agent's place.
  - Page text is only ever rendered as text.
- **Agent additions** (`@benosjs/devtools`):
  - The element picker and highlight overlay: one fixed host appended to `<html>` outside `body`, with a closed shadow root. A picking click never reaches the app; Escape cancels.
  - `picked` and `pick.stopped` events, and element ids on bindings so the panel can highlight them.
  - A component found by DOM range for elements with no bindings.
  - A props handle so a getter prop can be invoked; an `editable` flag that tells user signals from renderer-internal state.
  - The render's top owner folded into its root in the tree.
  - `hook.agent`, so DevTools can reveal a function; and a callback when a runtime registers, used for detection.
- **Protocol additions**: `Hello`, `ElementInspection`, `HighlightTarget`, the `Method` list, `BindingSummary.element`, `OwnerDetails.propsHandle`, `NodeSummary.editable`.

What the panel looks like on the test app, with `Counter` selected (light theme; the dark theme matches DevTools' dark):

```text
▾ render → <main#app>   │ Counter  component                       ↗ definition
  ▾ App                 │ used at devtools-fixture.tsx:31:7
      Counter  ◀        │ Props 0         None
    ▸ <For> 3 items     │ Signals 1       count  1  v1  [Edit]
                        │ Computations 3  double  2  v2
                        │                 ▸ 2 render effects, one per binding
                        │ Bindings 0      No bindings recorded
```

(The bindings are empty because this page loaded before the panel connected. The banner above the tree offers the reload that records them.)

## Tests

- **Extension, end to end, in Chromium** (6, `tests/browser/devtools-extension.spec.ts`, the unpacked extension loaded into a persistent context):
  - the `dev`, `prod`, and no-badge states;
  - the agent injected on the first panel connection, with `hello` and `tree.roots` relayed;
  - reload with bindings from load, once only;
  - the real panel: tree, owner details, a live value after a click in the app, an edit written only after the confirming click;
  - the picker selecting `Counter` without the app seeing the click;
  - the banner's reload, then the sidebar showing the button's component and bindings.

  DevTools itself cannot be driven by Playwright, so the panel and the sidebar are opened as extension pages naming the inspected tab; they reach it through the background exactly as in DevTools.

- **The agent in three engines** (15: five tests in Chromium, Firefox, and WebKit, `tests/browser/devtools-agent.spec.ts`, no extension):
  - the tree;
  - highlight against real layout, with the overlay under `<html>` and outside `body`;
  - picking with bindings recorded from load, and picking an element created before the connection (found by its component's range);
  - a watched value after a click.
- **Panel and sidebar** (79, Vitest with the Benos plugin): every status screen, the banner, tree paging, filter, and keyboard, every details section, explicit actions sent only on click, invalid JSON never sent, live values, `tree.stale`, the picker walking to a row deep in a list, failed requests shown inline without breaking the view, the sidebar for Benos and non-Benos elements.
- **Agent** (6 new, 59 in the package): picking without the app seeing the click, Escape, the component of an element with no bindings, `editable`, a getter prop invoked only on request, and highlight with nothing laid out.
- **Firefox**: `web-ext lint` (run once through `npx`, not added to the repository) reports 0 errors and 0 notices after adding `data_collection_permissions: none`. Its one warning is the Benos DOM runtime cloning compiler-generated template HTML through `innerHTML` (`directTemplatePrototype`), which never receives page data; the store submission at 8f should say so.

## Checks run

- `pnpm build`; `node scripts/check-production-unchanged.mjs 3ee110d`: **all 23 runtime production bundles byte-identical**; `pnpm size` unchanged (core 4,583, core + DOM 11,854).
- `pnpm test`: **896 tests in 79 files pass**.
- `pnpm lint` (ESLint and Prettier); `pnpm typecheck:types`, which now also typechecks the extension (it is not a `tsc -b` project).
- `pnpm test:browser`: **555 tests pass** in Chromium, Firefox, and WebKit (534 before this step, plus the 15 agent tests and the 6 extension tests); 12 are the extension tests skipped in Firefox and WebKit. The first run failed twice in the spec's cleanup in those two engines, where every test is skipped and `beforeAll` never runs; fixed and rerun.

## Deviations from the design

- **A badge instead of three icon states**: `dev` or `prod` on the toolbar icon, with the version in its title.
- **The panel reports the inspected origin**, because without the `tabs` permission the background cannot read the URL of a page it may not access. This is how a restricted origin is offered.
- **The agent's session ends when the last panel closes**, so a page whose panel is closed goes back to the installed level's cost. Binding records, once started, continue.
- **Edit confirms inline** with a second click, because DevTools panels may suppress `window.confirm`.
- **The render's top owner folds into its root**: the tree shows `render → <main#app>`, then `App`, not a separate `render` node.

## Not verified

- **The panel inside real DevTools.** Panel creation, the Elements pane following `$0`, revealing a function with `inspect()`, the DevTools theme, and the inspected-origin read only exist inside DevTools, which Playwright cannot open. They are thin (a few lines each) and the rest of the path is tested, but nobody has opened the panel in Chrome's or Firefox's DevTools yet.
- **The extension in Firefox.** Playwright cannot load Firefox extensions; only the agent (in Firefox, without the extension) and `web-ext lint` are covered.
- **The restricted-origin flow** (the Enable button, the permission prompt, and the registered content scripts). It needs a non-local origin and a permission prompt, neither of which the tests can reach.

## Decisions for you

1. **A manual check in real DevTools before 8d.** Load `packages/devtools-extension/dist/chrome` unpacked (`chrome://extensions`, Developer mode, Load unpacked), run the dashboard with `pnpm --filter @benosjs/dashboard dev`, and open DevTools → Benos. Firefox: `about:debugging` → Load Temporary Add-on → `dist/firefox/manifest.json`. I recommend doing this now, since it is the one path no test covers. I can write a short checklist if you want one.
2. **`web-ext lint` in CI.** Adding `web-ext` as a dev dependency and a CI step is a large dependency for one lint. I recommend adding it at 8f with the store packaging, and running it by hand until then.

## Follow-ups (not in this step)

From building the panel against the protocol:

- Watch sets are per agent, so the panel and the sidebar would replace each other's; the sidebar refreshes on `tree.stale` instead.
- A `tree.path {owner}` request would let the picker reveal a row deep in a large list in one request instead of paging (row 7,000 takes 35 pages).
- `ElementInspection` could carry the owner's name, which the sidebar now fetches with `owner.details`.
- A batched `nodes.summary` would name many node links in one round trip.
- The tree is not virtualized; 10,000 loaded rows work but render slowly. Worth measuring at 8f.

## Next

On approval: DT-8d, the recorder and "why did this update?": record a session, follow any DOM update back to the write and its source line, highlight updates on the page, and report run counts and time per computation, leaks, and repeated writes per flush.

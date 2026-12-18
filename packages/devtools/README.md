# @benosjs/devtools

Private workspace package, not published. It holds the page-global development hook that development builds of Benos report to, and the in-page agent the Benos devtools extension talks to. The design is [docs/architecture/devtools.md](../../docs/architecture/devtools.md).

- `src/hook.ts`: `installHook()` and the records the hook keeps from page load (roots, components, bindings, signals and their owners, compiler locations and labels), all held weakly.
- `src/agent.ts`: the agent. It reads the live kernel through each runtime's development adapter and answers the protocol in `src/protocol.ts`. Looking never creates an edge, evaluates a computed, or invokes a getter; writing a signal, evaluating a stale computed, and invoking a getter are explicit requests.
- `src/preview.ts`: value previews that never run app code.
- `src/testing.ts`: an in-process connection for tests.

Production builds of Benos contain none of this; `scripts/check-production-unchanged.mjs` and `tests/devtools-production.test.ts` prove it.

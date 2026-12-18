# Hot module replacement

`@benosjs/vite` turns on hot updates for Benos components during `vite dev`
(`server.hmr` not set to `false`). Nothing needs to be imported or configured.

## What happens on an edit

When you save a module whose exports are all components (names that start
with an uppercase letter), Vite swaps the module in place:

- Every mounted instance of an edited component renders the new version where
  it stands. The rest of the page, and its DOM, stay as they are.
- Signals created at the top level of the module (`const count =
signal(0)`) keep their values. The new version of the module reads the same
  signal, so a counter at 5 stays at 5.
- State local to the edited component (signals created inside its body)
  starts fresh, because the component runs again.

A module that also exports something that is not a component (a function, a
constant, a store) is not accepted in place: Vite updates the modules that
import it instead, as it does for any plain module.

## How it works

In development the compiler:

- wraps each exported component in a stable proxy from `@benosjs/vite/hmr`,
  kept in `import.meta.hot.data`. A new version of the module sets the
  proxy's current implementation, and each mounted proxy re-renders it;
- wraps each top-level `signal(...)` call so the first value is kept across
  versions;
- adds `import.meta.hot.accept()` when every export is a component;
- gives each template an id that includes a hash of its source, so an edited
  template is not served from the DOM's cache of the old one.

Production builds contain none of this.

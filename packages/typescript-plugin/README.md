# @benosjs/typescript-plugin

![Benos logo](https://raw.githubusercontent.com/benosjs/benos/main/assets/brand/benos-mark-navy.png)

A TypeScript language service plugin that shows Benos mistakes in your editor
as you type, with quick fixes:

- `benos(1001)`: destructured component props, which read every prop once and
  stop updating. Quick fix: read them through `props`.
- `benos(1002)`: a signal or computed read in a component's body, which runs
  once. Read it inside JSX, a function, `computed`, or `effect` instead.
- `benos(1003)`: a `<For>` over objects without `by`. Rows are kept by object
  identity, so a list rebuilt from new objects (fetched data, for example)
  recreates every row.

```sh
npm install -D @benosjs/typescript-plugin
```

```json
{
  "compilerOptions": {
    "plugins": [{ "name": "@benosjs/typescript-plugin" }]
  }
}
```

In VS Code, select "Use Workspace Version" of TypeScript so the plugin loads,
or install the Benos extension, which bundles it.

# Editor support

## TypeScript plugin

`@benosjs/typescript-plugin` adds Benos diagnostics to any editor that uses
the TypeScript language service (VS Code, WebStorm, Neovim with `tsserver`,
Zed, and others):

| Code          | Diagnostic                                                       | Quick fix                 |
| ------------- | ---------------------------------------------------------------- | ------------------------- |
| `benos(1001)` | Destructured component props, read once                          | Read them through `props` |
| `benos(1002)` | A signal or computed read in a component's body, which runs once | —                         |
| `benos(1003)` | A `<For>` over objects without `by` (a suggestion)               | —                         |

```sh
npm install -D @benosjs/typescript-plugin
```

```json
// tsconfig.json
{
  "compilerOptions": {
    "plugins": [{ "name": "@benosjs/typescript-plugin" }]
  }
}
```

Language service plugins run in the editor, not in `tsc`. The compiler and
`@benosjs/eslint-plugin` report the destructuring rule at build and lint time.

## VS Code

The extension in `editors/vscode` bundles the plugin and adds snippets
(`bcomp`, `bsig`, `bcomputed`, `bfor`, `bshow`, `bresource`). Without the
extension, select "TypeScript: Select TypeScript Version → Use Workspace
Version" so VS Code loads the plugin from your project.

# Benos for Visual Studio Code

Benos diagnostics with quick fixes in `.tsx` and `.jsx` files, from
[`@benosjs/typescript-plugin`](../../packages/typescript-plugin/README.md):

- destructured component props (quick fix: read them through `props`)
- a signal or computed read in a component's body, which runs once
- a `<For>` over objects without `by`

Snippets: `bcomp`, `bsig`, `bcomputed`, `bfor`, `bshow`, `bresource`.

## Build and publish

```sh
cd editors/vscode
npm install
npx @vscode/vsce package
```

Publishing to the Visual Studio Marketplace and Open VSX needs the `benosjs`
publisher accounts and is a maintainer step.

# Blocks

Blocks are whole sections of an application assembled from the registry
components. They are registry items like any component (`registry:component`),
so `benos add` copies the block and every component it uses into your project,
where you edit them freely.

```sh
npx benos add auth-block
```

| Block                                       | What it contains                                                     | Uses `@benosjs/forms` |
| ------------------------------------------- | -------------------------------------------------------------------- | --------------------- |
| [`auth-block`](./auth-block.md)             | Sign-in and sign-up forms, error summary, forgot-password link       | yes                   |
| [`dashboard-block`](./dashboard-block.md)   | Sidebar shell, stat cards, chart with data table, activity table     | no                    |
| [`settings-block`](./settings-block.md)     | Tabs with a profile form, notification switches, a danger zone       | yes                   |
| [`data-table-block`](./data-table-block.md) | Filter, column sort, row selection, pagination                       | no                    |
| [`marketing-block`](./marketing-block.md)   | Hero, feature grid, pricing cards, FAQ accordion, footer             | no                    |
| [`checkout-block`](./checkout-block.md)     | Order summary, contact, shipping and payment fields (no integration) | yes                   |

Shared conventions:

- **No network.** Blocks never fetch. Forms hand valid values to a callback
  (`onSubmit`, `onSaveProfile`, …). Return a promise to keep the form busy;
  reject with an error to show its message, or with Standard Schema `issues`
  to put messages under fields.
- **Validation without a library.** The form blocks validate with a small
  Standard Schema written in the block, so they need no Zod or Valibot. Swap
  in your own schema in the copied source if you prefer.
- **Text is a prop.** Every visible string has an English default and can be
  replaced through the `copy` prop, for translation.
- **Routing is optional.** Navigation is plain `href`s. The dashboard's
  `onNavigate` and the settings block's controlled `tab` connect them to
  `@benosjs/router` without making it a dependency of the block.
- **Accessible in light, dark and RTL.** Each block is checked with axe in
  all four combinations, and its keyboard paths are tested in LTR and RTL.
  Pass `dir="rtl"` so the interactive primitives (tabs, dialogs, accordions)
  follow right-to-left arrow keys.

The forms blocks also install the `field` stylesheet. Benos Start (the
meta-framework planned in Phase 13) does not exist yet; the blocks are built
on the router and forms packages, and Benos Start loaders can feed them the
same props later.

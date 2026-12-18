# Benos UI catalog against shadcn/ui

Phase 14a. This compares the default Benos registry style (not the pixel set)
with shadcn/ui's component catalog as of late 2026, 59 entries. “Pixel only”
means the pixel set has a stylesheet-and-markup item with that role but there
is no default-style Benos component. The batch column says which Phase 14
batch closes the gap; the order inside the plan follows how often each
component appears in shadcn/ui blocks and in community kits (Radix Themes,
Mantine, Ark UI, Park UI).

Status before Phase 14: **21 of 59** entries covered (19 components, the
`field` stylesheet for `@benosjs/forms`, and `toast` covering both Toast and
Sonner).

| shadcn/ui entry | Benos before Phase 14                                       | Pixel set                     | Batch           |
| --------------- | ----------------------------------------------------------- | ----------------------------- | --------------- |
| accordion       | `accordion`                                                 | `pixel-accordion`             | —               |
| alert           | missing                                                     | `pixel-alert`                 | 5               |
| alert-dialog    | missing (Dialog accepts `role="alertdialog"`)               | —                             | 6               |
| aspect-ratio    | missing                                                     | —                             | 5               |
| avatar          | missing                                                     | `pixel-avatar`                | 5               |
| badge           | `badge`                                                     | `pixel-badge`                 | —               |
| breadcrumb      | missing                                                     | `pixel-breadcrumb`            | 5               |
| button          | `button`                                                    | `pixel-button`                | —               |
| button-group    | missing                                                     | `pixel-button-group`          | 7               |
| calendar        | missing                                                     | `pixel-calendar` (static)     | 8               |
| card            | `card`                                                      | `pixel-card`                  | —               |
| carousel        | missing                                                     | —                             | 9               |
| chart           | missing                                                     | `pixel-bar-chart` (static)    | 9               |
| checkbox        | `checkbox`                                                  | `pixel-checkbox`              | —               |
| collapsible     | missing                                                     | —                             | 6               |
| combobox        | missing                                                     | —                             | 7               |
| command         | missing                                                     | `pixel-command-box` (static)  | 8               |
| context-menu    | missing                                                     | `pixel-context-menu` (static) | 6               |
| data-table      | partial: `sortable-table` (no selection, no virtualization) | `pixel-table`                 | 14c `data-grid` |
| date-picker     | missing                                                     | `pixel-date-field`            | 8               |
| dialog          | `dialog`                                                    | `pixel-dialog`                | —               |
| drawer          | missing                                                     | —                             | 6               |
| dropdown-menu   | `dropdown-menu`                                             | `pixel-dropdown`              | —               |
| empty           | missing                                                     | `pixel-empty-state`           | 8               |
| field           | `field` stylesheet                                          | `pixel-form-row`              | —               |
| form            | `@benosjs/forms` + `field`                                  | —                             | —               |
| hover-card      | missing                                                     | —                             | 6               |
| input           | `input`                                                     | `pixel-input`                 | —               |
| input-group     | missing                                                     | `pixel-input-group`           | 7               |
| input-otp       | missing                                                     | `pixel-pin-input` (static)    | 7               |
| item            | missing                                                     | `pixel-media-object`          | 9               |
| kbd             | missing                                                     | `pixel-kbd`                   | 5               |
| label           | `label`                                                     | —                             | —               |
| menubar         | missing                                                     | —                             | 9               |
| native-select   | missing                                                     | `pixel-select`                | 7               |
| navigation-menu | missing                                                     | `pixel-navbar`                | 9               |
| pagination      | missing                                                     | `pixel-pagination`            | 8               |
| popover         | `popover`                                                   | `pixel-popover`               | —               |
| progress        | missing                                                     | `pixel-progress`              | 5               |
| radio-group     | `radio-group`                                               | `pixel-radio`                 | —               |
| resizable       | missing                                                     | —                             | 9               |
| scroll-area     | missing                                                     | `pixel-scroll-area`           | 8               |
| select          | `select`                                                    | `pixel-select`                | —               |
| separator       | `separator`                                                 | `pixel-divider`               | —               |
| sheet           | missing                                                     | —                             | 6               |
| sidebar         | missing                                                     | `pixel-side-nav`              | 9               |
| skeleton        | missing                                                     | `pixel-skeleton`              | 5               |
| slider          | missing                                                     | `pixel-slider`                | 7               |
| sonner          | `toast`                                                     | `pixel-toast`                 | —               |
| spinner         | missing                                                     | `pixel-spinner`               | 5               |
| switch          | `switch`                                                    | `pixel-toggle`                | —               |
| table           | partial: `sortable-table` only                              | `pixel-table`                 | 8               |
| tabs            | `tabs`                                                      | `pixel-tabs`                  | —               |
| textarea        | `textarea`                                                  | `pixel-textarea`              | —               |
| toast           | `toast`                                                     | `pixel-toast`                 | —               |
| toggle          | missing                                                     | `pixel-toggle-button`         | 7               |
| toggle-group    | missing                                                     | `pixel-segmented`             | 7               |
| tooltip         | `tooltip`                                                   | `pixel-tooltip`               | —               |
| typography      | missing                                                     | —                             | 9               |

## Status after Phase 14

**59 of 59** entries covered. Batches 5–9 added 37 components, `table`
replaced the partial `sortable-table` coverage for the Table entry, and the
14c `data-grid` covers Data Table (sorting, selection, a fixed header and
windowed rendering of 100,000 rows). Six blocks were added in 14d.
Checkpoints: [batch 5](../checkpoints/ui-14b-batch5.md),
[6](../checkpoints/ui-14b-batch6.md), [7](../checkpoints/ui-14b-batch7.md),
[8](../checkpoints/ui-14b-batch8.md), [9](../checkpoints/ui-14b-batch9.md),
[14c](../checkpoints/ui-14c.md), [14d](../checkpoints/ui-14d.md),
[14e](../checkpoints/ui-14e.md).

Known differences from shadcn/ui's feature list, each recorded in its
checkpoint: the slider has one thumb (no range), the menubar and navigation
menu popups are not portaled, and the data grid's columns are fixed for the
grid's lifetime.

## Batches

Ordered by use: display pieces that almost every screen needs first, then
overlays, then form controls, then data and navigation, then the app shell.

| Batch                       | Components                                                                                  |
| --------------------------- | ------------------------------------------------------------------------------------------- |
| 5 — display                 | alert, avatar, breadcrumb, skeleton, progress, spinner, kbd, aspect-ratio                   |
| 6 — overlays and disclosure | alert-dialog, sheet, drawer, hover-card, context-menu, collapsible                          |
| 7 — form controls           | slider, toggle, toggle-group, input-otp, native-select, input-group, button-group, combobox |
| 8 — data and navigation     | table, pagination, scroll-area, empty, calendar, date-picker, command                       |
| 9 — app shell               | sidebar, resizable, carousel, menubar, navigation-menu, chart, item, typography             |
| 14c                         | data-grid (sorting, selection, fixed header, virtualization)                                |

## Community kits beyond shadcn/ui

Components that Mantine, Ark UI and Park UI ship and shadcn/ui does not:
number input, tags input, file upload, rating, color picker, tree view,
stepper, timeline, segmented control. The pixel set already has static
markup for most of them (`pixel-number-stepper`, `pixel-tag-input`,
`pixel-file-drop`, `pixel-rating`, `pixel-swatch-picker`, `pixel-tree`,
`pixel-stepper`, `pixel-timeline`, `pixel-segmented`). They are not part of
the Phase 14 target, which is parity with shadcn/ui, and are listed here so
that a later batch can pick them up.

# Data grid benchmark

The Benos `data-grid` registry item against a grid built on
`@tanstack/table-core` 9.3.1 (rows, sorting, selection) and
`@tanstack/virtual-core` 3.22.1 (windowing), rendered with vanilla DOM.

Both grids get the same 10,000 or 100,000 seeded rows, the same five data
columns plus a checkbox column, the same 36 px row height, the same
960 × 600 px viewport, overscan 4, the same markup, classes and stylesheet
(`registry/source/css/data-grid.css`), the same Chromium (Playwright, headless)
and the same rounds. The TanStack grid reuses row elements by virtual index
and only rewrites a row's text when the row under it changed; nothing on that
side is slowed down. TanStack's default sort functions are used (`basic` for
numbers, `text` for the name column, chosen by `sortFn: 'auto'`); both grids
sort ascending first.

## Workloads

| Workload          | What is timed                                                                                            |
| ----------------- | -------------------------------------------------------------------------------------------------------- |
| mount 10k, 100k   | Creating the grid with the rows, from a fresh page load. Row generation is outside the timing.           |
| scroll 100 steps  | 100 steps of 5 rows on the 100k grid. Each step sets `scrollTop`, dispatches `scroll` and forces layout. |
| scroll 50 jumps   | 50 jumps to scattered offsets of the 100k grid; nearly every rendered row changes.                       |
| sort number, text | Clicking the Score, then the Name header button of a freshly mounted 100k grid.                          |

“work” is the synchronous time of the operation plus a forced style and layout
pass. “to paint” waits for two animation frames after the operation. One frame
passes between scroll steps, untimed. Implementation order reverses every
round; 2 warm-up rounds, 15 measured rounds. After each workload the runner
checks that both grids show the same rows (`agreement` in the results).

## Results

Apple M2, Chromium 153 headless, Node 26.10, 2026-12-17. 1-min load average
1.51 → 1.69 (not a loaded machine). Medians with the interquartile range.

| Workload                    | Benos               | TanStack Table + Virtual | Benos / TanStack |
| --------------------------- | ------------------- | ------------------------ | ---------------- |
| mount 10k (work)            | 3.60 (3.50–3.65)    | 4.90 (4.90–5.10)         | 0.73×            |
| mount 10k (to paint)        | 6.80 (5.35–7.25)    | 6.20 (5.95–7.15)         | 1.10×            |
| mount 100k (work)           | 3.70 (3.60–3.75)    | 22.30 (21.90–22.85)      | 0.17×            |
| mount 100k (to paint)       | 4.40 (4.35–18.00)   | 33.80 (32.05–34.65)      | 0.13×            |
| scroll 100 steps (work)     | 96.80 (92.10–98.35) | 91.50 (89.30–94.80)      | 1.06×            |
| scroll 50 jumps (work)      | 88.40 (83.35–91.30) | 94.00 (91.10–95.75)      | 0.94×            |
| sort 100k number (work)     | 43.70 (42.75–44.80) | 133.70 (132.45–136.20)   | 0.33×            |
| sort 100k number (to paint) | 44.40 (43.45–45.50) | 150.10 (133.85–151.40)   | 0.30×            |
| sort 100k text (work)       | 97.20 (96.70–98.05) | 136.80 (134.95–137.90)   | 0.71×            |
| sort 100k text (to paint)   | 97.90 (97.40–98.70) | 151.20 (150.35–151.20)   | 0.65×            |

All times in ms. Raw samples, versions and the protocol are in
[`results/data-grid.json`](./results/data-grid.json).

**Reading the numbers.** Mounting does not depend on the row count in Benos:
the grid keeps no per-row objects, so 100k rows mount in the same time as 10k,
while TanStack builds a row model for every row. Sorting sorts an index array
over values read once per row. Scrolling is dominated by style and layout in
both grids (about 70% of a step); Benos wins jumps and is about 5% slower on
small steps, where the remaining cost is the keyed list reconcile of the
framework's `For` and the garbage it allocates per step (see
`docs/checkpoints/ui-14c.md`). Mount-to-paint of 10k rows is within frame
timing noise (overlapping ranges) although the mount work is 27% lower.

## Run

```sh
pnpm build            # the Benos packages are read from packages/*/dist
pnpm bench:data-grid  # installs this package with --ignore-workspace, then runs
```

`bench:data-grid` installs this directory's own lockfile with
`pnpm install --frozen-lockfile --ignore-workspace`; the TanStack packages are
devDependencies of this package only. `DG_ROUNDS`, `DG_WARMUPS`, `DG_PORT`
(default 4192) and `DG_OUTPUT` override the defaults. Results go to
`results/data-grid.json` and a Markdown table to `results/data-grid.md`; a
run whose one-minute load average exceeds 3 is labelled “Loaded machine”.

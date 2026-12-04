<script lang="ts">
  import type { TableRow } from './table-data'
  import { orderRows, type BenchColumn } from './table-model'

  let { rows, columns }: { rows: TableRow[]; columns: BenchColumn[] } =
    $props()

  let direction = $state<'ascending' | 'descending' | null>(null)
  const ordered = $derived(orderRows(rows, direction))

  function activate() {
    direction =
      direction === null
        ? 'ascending'
        : direction === 'ascending'
          ? 'descending'
          : null
  }
</script>

<table class="benos-sortable-table">
  <caption class="benos-sortable-table__caption">Benchmark rows</caption>
  <thead>
    <tr>
      {#each columns as column}
        <th
          scope="col"
          aria-sort={column.key === 'column-0' ? (direction ?? 'none') : 'none'}
          dir="auto"
        >
          <button
            class="benos-sortable-table__sort"
            type="button"
            onclick={activate}
            >{column.label}<span
              aria-hidden="true"
              class="benos-sortable-table__indicator"
              >{column.key === 'column-0'
                ? direction === 'ascending'
                  ? '↑'
                  : direction === 'descending'
                    ? '↓'
                    : '↕'
                : '↕'}</span
            ></button
          >
        </th>
      {/each}
    </tr>
  </thead>
  <tbody>
    {#each ordered as row (row.id)}
      <tr>
        {#each columns as column}
          <td
            dir={column.type === 'number' ? undefined : 'auto'}
            class={column.type === 'number'
              ? 'benos-sortable-table__number'
              : 'benos-sortable-table__text'}>{column.value(row)}</td
          >
        {/each}
      </tr>
    {/each}
  </tbody>
</table>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TableRow } from './table-data'
import { orderRows, type BenchColumn } from './table-model'

const props = defineProps<{ rows: TableRow[]; columns: BenchColumn[] }>()

const direction = ref<'ascending' | 'descending' | null>(null)
const ordered = computed(() => orderRows(props.rows, direction.value))

function activate() {
  direction.value =
    direction.value === null
      ? 'ascending'
      : direction.value === 'ascending'
        ? 'descending'
        : null
}
</script>

<template>
  <table class="benos-sortable-table">
    <!-- prettier-ignore -->
    <caption class="benos-sortable-table__caption">Benchmark rows</caption>
    <thead>
      <tr>
        <th
          v-for="column in columns"
          :key="column.key"
          scope="col"
          :aria-sort="
            column.key === 'column-0' ? (direction ?? 'none') : 'none'
          "
          dir="auto"
        >
          <button
            class="benos-sortable-table__sort"
            type="button"
            @click="activate"
          >
            {{ column.label
            }}<span
              aria-hidden="true"
              class="benos-sortable-table__indicator"
              >{{
                column.key === 'column-0'
                  ? direction === 'ascending'
                    ? '↑'
                    : direction === 'descending'
                      ? '↓'
                      : '↕'
                  : '↕'
              }}</span
            >
          </button>
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in ordered" :key="row.id">
        <td
          v-for="column in columns"
          :key="column.key"
          :dir="column.type === 'number' ? undefined : 'auto'"
          :class="
            column.type === 'number'
              ? 'benos-sortable-table__number'
              : 'benos-sortable-table__text'
          "
        >
          {{ column.value(row) }}
        </td>
      </tr>
    </tbody>
  </table>
</template>

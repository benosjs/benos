<script setup>
// An async setup: the server awaits the rows while rendering, and records
// them in the SSR context so the page can carry them to the browser (plain
// Vue has no data transfer of its own; Nuxt's useAsyncData does the same
// through its payload). The browser's setup reads them back instead of
// loading again.
import { useSSRContext } from 'vue'
import { loadRows } from '../shared/data.js'

const context = import.meta.env.SSR ? useSSRContext() : undefined
const rows = await (import.meta.env.SSR
  ? loadRows()
  : window.__streamRows
    ? Promise.resolve(window.__streamRows)
    : loadRows())
if (context) context.rows = rows
</script>

<template>
  <ul id="data">
    <li v-for="row in rows" :key="row.id" class="data-row">
      {{ row.label }}
    </li>
  </ul>
</template>

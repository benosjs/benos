<script setup>
// The `bench:ssr` page (benchmarks/ssr.mjs) as a Vue 3 single-file component.
import { computed, ref } from 'vue'

const props = defineProps({ rows: { type: Array, required: true } })
const filter = ref('')
const sort = ref('id')
const descending = ref(false)
const visible = computed(() => {
  const query = filter.value.trim().toLowerCase()
  const key = sort.value
  const direction = descending.value ? -1 : 1
  return props.rows
    .filter((row) => !query || row.name.toLowerCase().includes(query))
    .slice()
    .sort(
      (a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * direction,
    )
})
</script>

<template>
  <main class="records">
    <h1>Records</h1>
    <form class="filters" @submit.prevent>
      <label for="filter">Filter</label>
      <input id="filter" v-model="filter" />
      <p v-if="filter" class="hint">{{ visible.length }} rows match</p>
      <p v-else class="hint">Showing all {{ visible.length }} rows</p>
    </form>
    <table class="records-table">
      <thead>
        <tr>
          <th :aria-sort="sort === 'id' ? 'ascending' : 'none'">
            <button type="button" @click="sort = 'id'">ID</button>
          </th>
          <th :aria-sort="sort === 'name' ? 'ascending' : 'none'">
            <button type="button" @click="sort = 'name'">Name</button>
          </th>
          <th>Team</th>
          <th :aria-sort="sort === 'value' ? 'ascending' : 'none'">
            <button type="button" @click="sort = 'value'">Value</button>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in visible"
          :key="row.id"
          :class="row.value > 500 ? 'high' : 'low'"
        >
          <td>{{ row.id }}</td>
          <td>{{ row.name }}</td>
          <td>{{ row.team }}</td>
          <td>{{ row.value }}</td>
        </tr>
      </tbody>
    </table>
  </main>
</template>

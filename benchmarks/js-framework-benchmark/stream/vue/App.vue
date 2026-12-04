<script setup>
// The shell renders at once; the boundary's content is an async component
// (DataRows awaits its rows in setup) inside <Suspense>.
import { ref } from 'vue'
import { shellRows } from '../shared/data.js'
import DataRows from './DataRows.vue'

const count = ref(0)
</script>

<template>
  <main id="page">
    <h1>Streaming benchmark</h1>
    <button id="counter" type="button" @click="count++">{{ count }}</button>
    <ul id="shell">
      <li v-for="row in shellRows" :key="row.id" class="shell-row">
        {{ row.label }}
      </li>
    </ul>
    <section id="boundary">
      <Suspense>
        <DataRows />
        <template #fallback>
          <p id="loading">Loading…</p>
        </template>
      </Suspense>
    </section>
  </main>
</template>

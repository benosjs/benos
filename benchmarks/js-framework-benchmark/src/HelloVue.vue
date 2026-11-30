<script setup>
// Hello-world size baseline: one component, one counter, one button.
import { ref } from 'vue'

const count = ref(0)
</script>

<template>
  <button @click="count++">Count: {{ count }}</button>
</template>

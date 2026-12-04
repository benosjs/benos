<script>
  // Svelte 5.59 renders synchronously on the server (async SSR is behind
  // `experimental.async` and is awaited whole, never streamed), so the data
  // arrives as a prop the server awaited before rendering, as a SvelteKit
  // `load` would provide it. There is no boundary to fall back from.
  import { shellRows } from '../shared/data.js'

  let { rows } = $props()
  let count = $state(0)
</script>

<main id="page">
  <h1>Streaming benchmark</h1>
  <button id="counter" type="button" onclick={() => count++}>{count}</button>
  <ul id="shell">
    {#each shellRows as row (row.id)}
      <li class="shell-row">{row.label}</li>
    {/each}
  </ul>
  <section id="boundary">
    <ul id="data">
      {#each rows as row (row.id)}
        <li class="data-row">{row.label}</li>
      {/each}
    </ul>
  </section>
</main>

<script>
  let { data } = $props()
  let count = $state(0)
</script>

<svelte:head><title>Items</title></svelte:head>

<main>
  <h1>Items</h1>
  <button type="button" onclick={() => count++}>Clicked {count}</button>
  <ul>
    {#each data.items as item (item.id)}
      <li>{item.name}: ${item.price}</li>
    {/each}
  </ul>
</main>

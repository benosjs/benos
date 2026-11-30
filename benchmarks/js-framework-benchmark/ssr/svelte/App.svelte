<script>
  // The `bench:ssr` page (benchmarks/ssr.mjs) in Svelte 5 runes.
  let { rows } = $props()
  let filter = $state('')
  let sort = $state('id')
  let descending = $state(false)
  const visible = $derived.by(() => {
    const query = filter.trim().toLowerCase()
    const key = sort
    const direction = descending ? -1 : 1
    return rows
      .filter((row) => !query || row.name.toLowerCase().includes(query))
      .slice()
      .sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * direction)
  })
</script>

<main class="records">
  <h1>Records</h1>
  <form class="filters" onsubmit={(event) => event.preventDefault()}>
    <label for="filter">Filter</label>
    <input id="filter" bind:value={filter} />
    {#if filter}
      <p class="hint">{visible.length} rows match</p>
    {:else}
      <p class="hint">Showing all {visible.length} rows</p>
    {/if}
  </form>
  <table class="records-table">
    <thead>
      <tr>
        <th aria-sort={sort === 'id' ? 'ascending' : 'none'}>
          <button type="button" onclick={() => (sort = 'id')}>ID</button>
        </th>
        <th aria-sort={sort === 'name' ? 'ascending' : 'none'}>
          <button type="button" onclick={() => (sort = 'name')}>Name</button>
        </th>
        <th>Team</th>
        <th aria-sort={sort === 'value' ? 'ascending' : 'none'}>
          <button type="button" onclick={() => (sort = 'value')}>Value</button>
        </th>
      </tr>
    </thead>
    <tbody>
      {#each visible as row (row.id)}
        <tr class={row.value > 500 ? 'high' : 'low'}>
          <td>{row.id}</td>
          <td>{row.name}</td>
          <td>{row.team}</td>
          <td>{row.value}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</main>

/** The list every app renders: 1,000 rows, the same in each framework. */
export function items() {
  const rows = []
  for (let i = 0; i < 1000; i++)
    rows.push({
      id: i + 1,
      name: `Item ${i + 1}`,
      price: ((i * 37) % 1000) / 10,
    })
  return rows
}

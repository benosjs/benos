import { Counter } from '../components/Counter.js'

/** An islands route: the page ships no router and no page code, only the counter. */
export const islands = true

export const head = { title: 'Islands · Benos Start demo' }

export default function StaticPage() {
  return (
    <section>
      <h1>Mostly static</h1>
      <p>Only the counters below load JavaScript.</p>
      <Counter start={10} label="First" />
      <Counter start={20} label="Second" />
    </section>
  )
}

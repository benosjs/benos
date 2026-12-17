import { signal } from '@benosjs/core'
import { Head } from '@benosjs/start'
import type { LoaderEvent } from '@benosjs/start'
import { routes } from '@benosjs/start/routes'
import { Counter } from '../components/Counter.js'
import { getStats, shout } from '../lib/stats.server.js'

export function loader(event: LoaderEvent<'/'>) {
  return {
    greeting: 'Good morning',
    visits: Number(event.cookies.get('visits') ?? '0'),
    renderedAt: new Date(),
  }
}

export default function Home() {
  const data = routes.index.match().data
  const stats = signal('')
  const echo = signal('')
  // Server functions: typed calls that run on the server.
  const loadStats = async () => {
    const result = await getStats()
    stats.set(
      `${result.projects} projects, ${result.todos} todos in ${result.at.getUTCFullYear()}`,
    )
  }
  const loud = async () => echo.set(await shout(echo()))
  return (
    <section>
      <Head title="Home · Benos Start demo" />
      <h1>{data().greeting}, Ada</h1>
      <p data-testid="rendered">
        Rendered at {data().renderedAt.toISOString()}
      </p>
      <Counter start={1} label="Clicks" />
      <p>
        <button type="button" onClick={loadStats}>
          Load stats
        </button>{' '}
        <span data-testid="stats">{stats()}</span>
      </p>
      <p>
        <input
          aria-label="Echo"
          data-testid="echo-input"
          onInput={(event) => echo.set(event.currentTarget.value)}
        />{' '}
        <button type="button" onClick={loud}>
          Shout
        </button>{' '}
        <span data-testid="echo">{echo()}</span>
      </p>
    </section>
  )
}

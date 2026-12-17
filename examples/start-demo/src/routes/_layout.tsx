import { Link, Outlet } from '@benosjs/router'
import { routes } from '@benosjs/start/routes'
import '../styles.css'

export const head = {
  title: 'Benos Start demo',
  meta: [{ name: 'description', content: 'A Benos Start example app.' }],
}

export default function Layout() {
  return (
    <>
      <header>
        <Link to={routes.index}>Home</Link>
        <Link to={routes.projects.index} active="descendant">
          Projects
        </Link>
        <Link to={routes.todos}>Todos</Link>
        <Link to={routes.about}>About</Link>
        <a href="/static">Islands</a>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  )
}

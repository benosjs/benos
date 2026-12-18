import { Link, Outlet } from '@benosjs/router'
import { routes } from '@benosjs/start/routes'
import '../style.css'

export const head = {
  title: 'Benos Start app',
  meta: [{ name: 'description', content: 'A Benos Start application.' }],
  link: [{ rel: 'icon', href: '/benos-mark-navy.png' }],
}

export default function Layout() {
  return (
    <div class="shell">
      <nav>
        <span class="brand">
          <img src="/benos-mark-navy.png" alt="" width="28" height="28" />
          Benos Start
        </span>
        <Link to={routes.index}>Notes</Link>
        <Link to={routes.about}>About</Link>
      </nav>
      <main>
        <Outlet />
      </main>
    </div>
  )
}

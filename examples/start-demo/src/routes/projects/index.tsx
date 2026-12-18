import { For } from '@benosjs/dom'
import { Link } from '@benosjs/router'
import { routes } from '@benosjs/start/routes'
import { projects } from '../../lib/db.js'

export function loader() {
  return projects.map(({ id, name, owner }) => ({ id, name, owner }))
}

export const head = { title: 'Projects · Benos Start demo' }

export const revalidate = 60

export default function ProjectList() {
  const list = routes.projects.index.match().data
  return (
    <ul>
      <For each={list()} by={(project) => project.id}>
        {(project) => (
          <li>
            <Link to={routes.projects.id} params={{ id: project().id }}>
              {project().name}
            </Link>{' '}
            ({project().owner})
          </li>
        )}
      </For>
    </ul>
  )
}

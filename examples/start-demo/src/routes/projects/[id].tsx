import { For } from '@benosjs/dom'
import { notFound } from '@benosjs/start'
import type { LoaderEvent } from '@benosjs/start'
import { routes } from '@benosjs/start/routes'
import { projects } from '../../lib/db.js'

export function loader(event: LoaderEvent<'/projects/:id'>) {
  const project = projects.find((item) => item.id === event.params.id)
  if (!project) throw notFound(`No project ${event.params.id}`)
  return project
}

export const head = (input: { data: { name: string } | undefined }) => ({
  title: `${input.data?.name ?? 'Project'} · Benos Start demo`,
})

export const prerender = true
export const entries = () => projects.map((project) => ({ id: project.id }))

export default function ProjectDetail() {
  const project = routes.projects.id.match().data
  return (
    <article>
      <h2>{project().name}</h2>
      <p>Owner: {project().owner}</p>
      <p data-testid="updated">
        Updated {project().updated.toISOString().slice(0, 10)}
      </p>
      <ul>
        <For each={[...project().tags]} by={(tag) => tag}>
          {(tag) => <li>{tag()}</li>}
        </For>
      </ul>
    </article>
  )
}

import { Outlet } from '@benosjs/router'

export default function ProjectsLayout() {
  return (
    <div class="projects">
      <h1>Projects</h1>
      <Outlet />
    </div>
  )
}

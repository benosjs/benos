// Compile-time checks of the generated route types: `pnpm typecheck` fails
// if a broken link, a wrong param, a missing action, or a wrong data type
// stops being an error. Not part of the app.
import { Link } from '@benosjs/router'
import { actionData, Form } from '@benosjs/start'
import { routes } from '@benosjs/start/routes'

export function Checks() {
  const project: { name: string; updated: Date; tags: ReadonlySet<string> } =
    routes.projects.id.match().data()
  const todos: readonly { readonly id: number; readonly text: string }[] =
    routes.todos.match().data()
  const failure: { text: string; message: string } | undefined = actionData(
    routes.todos,
  )()
  void project
  void todos
  void failure
  return (
    <>
      <Link to={routes.projects.id} params={{ id: 'signals' }}>
        ok
      </Link>
      {/* @ts-expect-error the param is named id */}
      <Link to={routes.projects.id} params={{ slug: 'signals' }}>
        wrong param
      </Link>
      {/* @ts-expect-error a dynamic route needs its params */}
      <Link to={routes.projects.id}>missing params</Link>
      <Form route={routes.todos} action="add">
        ok
      </Form>
      {/* @ts-expect-error todos has no action named publish */}
      <Form route={routes.todos} action="publish">
        missing action
      </Form>
    </>
  )
}

// @ts-expect-error there is no route file named settings
void routes.settings

// @ts-expect-error the index loader returns no project list
const wrong: number = routes.index.match().data().greeting
void wrong

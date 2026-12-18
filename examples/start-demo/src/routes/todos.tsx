import { For, Show } from '@benosjs/dom'
import { actionData, fail, Form, redirect } from '@benosjs/start'
import type { ActionEvent } from '@benosjs/start'
import { routes } from '@benosjs/start/routes'
import { addTodo, removeTodo, todos } from '../lib/db.js'

export function loader() {
  return todos.map((todo) => ({ ...todo }))
}

export const head = { title: 'Todos · Benos Start demo' }

export const actions = {
  add(event: ActionEvent<'/todos'>) {
    const text = String(event.formData.get('text') ?? '').trim()
    if (text.length < 3)
      return fail(422, { text, message: 'Write at least three characters.' })
    addTodo(text)
    return undefined
  },
  remove(event: ActionEvent<'/todos'>) {
    removeTodo(Number(event.formData.get('id')))
    return undefined
  },
  clear() {
    todos.splice(0)
    return redirect('/todos?cleared=1', 303)
  },
}

export default function Todos() {
  const list = routes.todos.match().data
  const failure = actionData(routes.todos)
  return (
    <section>
      <h1>Todos</h1>
      <ul data-testid="todos">
        <For each={list()} by={(todo) => todo.id}>
          {(todo) => (
            <li>
              {todo().text}{' '}
              <Form route={routes.todos} action="remove" style="display:inline">
                <input type="hidden" name="id" value={String(todo().id)} />
                <button type="submit" aria-label={`Remove ${todo().text}`}>
                  ×
                </button>
              </Form>
            </li>
          )}
        </For>
      </ul>
      <Form route={routes.todos} action="add">
        <label>
          New todo <input name="text" value={failure()?.text ?? ''} />
        </label>
        <button type="submit">Add</button>
        <Show when={failure()}>
          <p class="error" role="alert">
            {failure()?.message}
          </p>
        </Show>
      </Form>
      <Form route={routes.todos} action="clear">
        <button type="submit">Clear all</button>
      </Form>
    </section>
  )
}

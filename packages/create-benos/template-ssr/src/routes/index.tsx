import { For } from '@benosjs/dom'
import { actionData, fail, Form } from '@benosjs/start'
import type { ActionEvent } from '@benosjs/start'
import { routes } from '@benosjs/start/routes'
import { addNote, listNotes } from '../lib/notes.js'

/** Runs on the server; the page receives its result with its types intact. */
export function loader() {
  return listNotes()
}

export const head = { title: 'Notes · Benos Start app' }

export const actions = {
  add(event: ActionEvent<'/'>) {
    const text = String(event.formData.get('text') ?? '').trim()
    if (text.length < 3) return fail(422, { text, message: 'Write at least three characters.' })
    addNote(text)
    return undefined
  },
}

export default function Notes() {
  const notes = routes.index.match().data
  const failure = actionData(routes.index)
  return (
    <section>
      <h1>Notes</h1>
      <ul>
        <For each={notes()} by={(note) => note.id}>
          {(note) => (
            <li>
              {note().text} <span class="muted">{note().created.toLocaleDateString('en')}</span>
            </li>
          )}
        </For>
      </ul>
      <Form route={routes.index} action="add">
        <input name="text" aria-label="New note" value={failure()?.text ?? ''} />
        <button type="submit">Add</button>
      </Form>
      <p class="error" role="alert">
        {failure()?.message ?? ''}
      </p>
    </section>
  )
}

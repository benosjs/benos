/** An in-memory store; replace it with your database. */
export interface Note {
  id: number
  text: string
  created: Date
}

const notes: Note[] = [
  { id: 1, text: 'Edit src/routes/index.tsx to get started', created: new Date() },
]
let next = 2

export function listNotes(): Note[] {
  return notes.map((note) => ({ ...note }))
}

export function addNote(text: string): Note {
  const note = { id: next++, text, created: new Date() }
  notes.push(note)
  return note
}

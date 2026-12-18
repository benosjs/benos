/** An in-memory store standing in for a database. */
export interface Project {
  id: string
  name: string
  owner: string
  updated: Date
  tags: Set<string>
}

export const projects: Project[] = [
  {
    id: 'signals',
    name: 'Signal runtime',
    owner: 'Ada',
    updated: new Date('2026-11-02T10:00:00Z'),
    tags: new Set(['core', 'perf']),
  },
  {
    id: 'router',
    name: 'Typed router',
    owner: 'Grace',
    updated: new Date('2026-10-14T08:30:00Z'),
    tags: new Set(['routing']),
  },
  {
    id: 'start',
    name: 'Benos Start',
    owner: 'Linus',
    updated: new Date('2026-12-11T12:00:00Z'),
    tags: new Set(['ssr', 'meta-framework']),
  },
]

export interface Todo {
  id: number
  text: string
}

export const todos: Todo[] = [{ id: 1, text: 'Read the Benos Start guide' }]
let next = 2
export function addTodo(text: string): Todo {
  const todo = { id: next++, text }
  todos.push(todo)
  return todo
}
export function removeTodo(id: number): void {
  const at = todos.findIndex((todo) => todo.id === id)
  if (at >= 0) todos.splice(at, 1)
}

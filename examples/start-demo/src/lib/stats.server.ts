import { getRequestEvent } from '@benosjs/start/server'
import { projects, todos } from './db.js'

/** A server function: the browser calls it through a generated stub. */
export async function getStats(): Promise<{
  projects: number
  todos: number
  at: Date
  agent: string
}> {
  const { request } = getRequestEvent()
  return {
    projects: projects.length,
    todos: todos.length,
    at: new Date(),
    agent: request.headers.get('user-agent') ?? 'unknown',
  }
}

export async function shout(text: string): Promise<string> {
  if (!text) throw new Error('Nothing to shout')
  return text.toUpperCase() + '!'
}

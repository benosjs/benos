import { describe, expect, it } from 'vitest'
import { isFailure } from '@benosjs/start'
import type { ActionEvent } from '@benosjs/start'
import { actions, loader } from './index.js'

function submit(text: string) {
  const formData = new FormData()
  formData.set('text', text)
  return actions.add({ formData } as ActionEvent<'/'>)
}

describe('notes route', () => {
  it('adds a note and lists it', () => {
    expect(submit('Write tests')).toBeUndefined()
    expect(loader().map((note) => note.text)).toContain('Write tests')
  })

  it('rejects a short note with its text and a message', () => {
    const result = submit('no')
    expect(isFailure(result)).toBe(true)
    expect(result).toMatchObject({
      status: 422,
      data: { text: 'no', message: 'Write at least three characters.' },
    })
  })
})

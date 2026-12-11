// @vitest-environment happy-dom
// Every tutorial lesson's starter and solution compiles with the real compiler
// and renders; the solutions produce what their lesson asks for.
import { describe, expect, it } from 'vitest'
import { render } from '@benosjs/dom'
import { lessons } from '../examples/tutorial/src/lessons.js'
import { compile } from '../examples/tutorial/src/run.js'

const expected: Record<string, string> = {
  signals: 'Clicked 0 times',
  computed: 'Even: yes',
  effects: '0 s',
  lists: '1 left',
  forms: 'Hello, stranger',
  props: '1 new',
  context: 'The theme is dark',
  async: 'Next',
}

describe('tutorial lessons', () => {
  for (const lesson of lessons)
    for (const which of ['start', 'solution'] as const)
      it(`${lesson.id} (${which})`, () => {
        const host = document.createElement('div')
        const dispose = render(compile(lesson[which]), host)
        if (which === 'solution')
          expect(host.textContent).toContain(expected[lesson.id])
        dispose()
      })

  it('reports compile errors and missing exports', () => {
    expect(() => compile('export const App = () => <p>{await x}</p>')).toThrow()
    expect(() => compile('const x = 1')).toThrow(/Export a component named App/)
    expect(() => compile('import x from "lodash"')).toThrow()
  })
})

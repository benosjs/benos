import { computed, effect, onCleanup, signal } from '@benosjs/core'
import { ErrorBoundary, For, Show, render } from '@benosjs/dom'
import { lessons } from './lessons.js'
import { compile } from './run.js'
import './style.css'

const playground = {
  id: 'playground',
  title: 'Playground',
  body: '<p>Write any component. Your code is saved in the address, so you can share the link.</p>',
  start: lessons[0]?.solution ?? '',
  solution: '',
}

function fromHash(): { id: string; code?: string | undefined } {
  const [id = lessons[0]?.id ?? 'signals', code] = location.hash
    .slice(1)
    .split(':')
  try {
    return { id, code: code ? decodeURIComponent(atob(code)) : undefined }
  } catch {
    return { id }
  }
}

function Tutorial() {
  const initial = fromHash()
  const all = [...lessons, playground]
  const current = signal(
    all.find((lesson) => lesson.id === initial.id) ?? playground,
  )
  const code = signal(initial.code ?? current().start)
  const error = signal('')
  const preview = signal<HTMLElement | null>(null)
  const open = (id: string) => {
    const lesson = all.find((item) => item.id === id)
    if (!lesson) return
    current.set(lesson)
    code.set(lesson.start)
  }
  const index = computed(() => all.indexOf(current()))
  effect(() => {
    const source = code()
    const host = preview()
    if (!host) return
    let dispose = () => {}
    const timer = setTimeout(() => {
      host.replaceChildren()
      try {
        const app = compile(source)
        error.set('')
        dispose = render(
          () => (
            <ErrorBoundary
              fallback={(failure: unknown) => (
                <pre class="error">{String(failure)}</pre>
              )}
            >
              {app()}
            </ErrorBoundary>
          ),
          host,
        )
      } catch (failure) {
        error.set(failure instanceof Error ? failure.message : String(failure))
      }
      history.replaceState(
        null,
        '',
        `#${current().id}:${btoa(encodeURIComponent(source))}`,
      )
    }, 250)
    onCleanup(() => {
      clearTimeout(timer)
      dispose()
    })
  })
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return
    event.preventDefault()
    const field = event.currentTarget as HTMLTextAreaElement
    const { selectionStart: start, selectionEnd: end } = field
    code.set(`${code().slice(0, start)}  ${code().slice(end)}`)
    queueMicrotask(() => field.setSelectionRange(start + 2, start + 2))
  }
  return (
    <div class="tutorial">
      <nav aria-label="Lessons">
        <h1>Benos tutorial</h1>
        <ol>
          <For each={all} by={(lesson) => lesson.id}>
            {(lesson) => (
              <li>
                <button
                  aria-current={
                    current().id === lesson().id ? 'page' : undefined
                  }
                  onClick={() => open(lesson().id)}
                >
                  {lesson().title}
                </button>
              </li>
            )}
          </For>
        </ol>
      </nav>
      <main>
        <article>
          <h2>{current().title}</h2>
          <div
            ref={(node: HTMLElement) =>
              effect(() => (node.innerHTML = current().body))
            }
          />
          <p class="actions">
            <button onClick={() => code.set(current().start)}>Reset</button>
            <Show when={current().solution !== ''}>
              <button onClick={() => code.set(current().solution)}>
                Show solution
              </button>
            </Show>
            <Show when={index() < all.length - 1}>
              <button onClick={() => open(all[index() + 1]?.id ?? '')}>
                Next
              </button>
            </Show>
          </p>
        </article>
        <section class="workspace">
          <label class="editor">
            <span>Code</span>
            <textarea
              spellcheck={false}
              value={code()}
              onInput={(event: Event) =>
                code.set((event.currentTarget as HTMLTextAreaElement).value)
              }
              onKeydown={onKeyDown}
            />
          </label>
          <div class="preview">
            <span>Result</span>
            <Show when={error() !== ''}>
              <pre class="error" role="alert">
                {error()}
              </pre>
            </Show>
            <div
              class="output"
              ref={(node: HTMLElement) => preview.set(node)}
            />
          </div>
        </section>
      </main>
    </div>
  )
}

const host = document.getElementById('app')
if (host) render(() => <Tutorial />, host)

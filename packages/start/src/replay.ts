/**
 * Event replay before hydration. `REPLAY_SCRIPT` runs inline in the head,
 * before any module: it captures `click`, `input`, `change`, and `submit` in
 * the capture phase and queues the ones hydration would otherwise lose.
 * `replayEvents()` runs once the page is interactive: it removes the
 * listeners and dispatches the queue again.
 *
 * - `submit` of a `<Form>` (`data-benos-form`) is prevented and replayed
 *   with `requestSubmit(submitter)`; other forms post natively.
 * - `input` and `change` are replayed as new events on the same element
 *   (hydration keeps the element and its typed value).
 * - `click` is replayed unless it landed on a link, a label, a summary, a
 *   checkbox or radio, or a form's submit button, whose native effect
 *   already happened.
 */
import { startDevtools } from './devtools.js'

// Development-only devtools reporting (the Start panel, DX-15b). Each use is
// a standalone `if (devtoolsBuild && devtools)` statement; production builds
// fold `devtoolsBuild` to false and drop `./devtools.js`.
const devtoolsBuild = process.env.NODE_ENV !== 'production'
const devtools = devtoolsBuild ? startDevtools() : undefined

export const REPLAY_SCRIPT =
  '(function(){var q=[],t=["click","input","change","submit"],' +
  'h=function(e){var n=e.target;if(!n||n.nodeType!==1)return;' +
  'if(e.type==="submit"){if(n.hasAttribute("data-benos-form")){e.preventDefault();q.push({t:"submit",n:n,s:e.submitter||null})}return}' +
  'if(e.type==="click"){if(n.closest("a[href],label,summary"))return;' +
  'var c=n.closest("input,button");if(c){var y=(c.getAttribute("type")||"").toLowerCase();' +
  'if(c.tagName==="INPUT"&&(y==="checkbox"||y==="radio"||y==="submit"||y==="image"||y==="reset"))return;' +
  'if(c.tagName==="BUTTON"&&c.form&&y!=="button")return}}' +
  'q.push({t:e.type,n:n})};' +
  'for(var i=0;i<t.length;i++)document.addEventListener(t[i],h,true);' +
  'self.__benos_replay={q:q,t:t,h:h}})()'

interface Queued {
  t: string
  n: Element
  s?: HTMLElement | null
}
interface ReplayState {
  q: Queued[]
  t: string[]
  h: EventListener
}

/** Stops capturing and dispatches the captured events again, in order. */
export function replayEvents(): void {
  const holder = globalThis as unknown as { __benos_replay?: ReplayState }
  const state = holder.__benos_replay
  if (!state) return
  delete holder.__benos_replay
  if (devtoolsBuild && devtools) devtools.replayed(state.q.length)
  for (const type of state.t) document.removeEventListener(type, state.h, true)
  for (const item of state.q.splice(0)) {
    if (!item.n.isConnected) continue
    if (item.t === 'submit') {
      const form = item.n as HTMLFormElement
      const submitter =
        item.s && (item.s as HTMLButtonElement).form === form ? item.s : null
      if (submitter) form.requestSubmit(submitter)
      else form.requestSubmit()
    } else if (item.t === 'click') (item.n as HTMLElement).click()
    else item.n.dispatchEvent(new Event(item.t, { bubbles: true }))
  }
}

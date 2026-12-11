/**
 * The page overlay for the element picker and highlights
 * (docs/architecture/devtools.md, section 3). One fixed host element is
 * appended to `document.documentElement`, outside `body`, so it never sits
 * among nodes the app owns or that hydration claims; its content lives in a
 * closed shadow root, so page styles and scripts do not reach it.
 */
export const OVERLAY_ATTRIBUTE = 'data-benos-devtools-overlay'

const STYLE = `
:host { all: initial; }
.box {
  position: fixed;
  box-sizing: border-box;
  border: 1px solid rgb(28 110 232 / 0.9);
  background: rgb(28 110 232 / 0.16);
  pointer-events: none;
}
.flash {
  position: fixed;
  box-sizing: border-box;
  border: 2px solid var(--color);
  pointer-events: none;
  animation: fade 600ms ease-out forwards;
}
@keyframes fade { from { opacity: 1; } to { opacity: 0; } }
.label {
  position: fixed;
  max-width: 60vw;
  padding: 2px 6px;
  border-radius: 3px;
  background: rgb(20 24 31 / 0.92);
  color: #fff;
  font: 11px/16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
}
`

export function rectsOf(nodes: readonly Node[]): DOMRect[] {
  const rects: DOMRect[] = []
  for (const node of nodes) {
    if (node.nodeType === 1) {
      rects.push((node as Element).getBoundingClientRect())
    } else if (node.nodeType === 3 && node.ownerDocument) {
      const range = node.ownerDocument.createRange()
      range.selectNodeContents(node)
      rects.push(range.getBoundingClientRect())
    }
  }
  return rects.filter((rect) => rect.width > 0 || rect.height > 0)
}

export class Overlay {
  readonly #document: Document
  #host: HTMLElement | null = null
  #root: ShadowRoot | null = null

  constructor(document: Document) {
    this.#document = document
  }

  /** Whether `node` is the overlay's own host. */
  owns(node: unknown): boolean {
    return node !== null && node === this.#host
  }

  #ensure(): ShadowRoot {
    if (this.#root && this.#host?.isConnected) return this.#root
    const host = this.#document.createElement('div')
    host.setAttribute(OVERLAY_ATTRIBUTE, '')
    host.style.cssText =
      'position:fixed;inset:0;pointer-events:none;z-index:2147483647;'
    const root = host.attachShadow({ mode: 'closed' })
    const style = this.#document.createElement('style')
    style.textContent = STYLE
    root.append(style)
    this.#document.documentElement.append(host)
    this.#host = host
    this.#root = root
    return root
  }

  /** Draws a box around each rectangle and, if given, a label by the first. */
  show(rects: readonly DOMRect[], label?: string): void {
    const root = this.#ensure()
    for (const child of [...root.children])
      if (child.localName !== 'style' && child.className !== 'flash')
        child.remove()
    for (const rect of rects) {
      const box = this.#document.createElement('div')
      box.className = 'box'
      box.style.left = `${rect.left}px`
      box.style.top = `${rect.top}px`
      box.style.width = `${rect.width}px`
      box.style.height = `${rect.height}px`
      root.append(box)
    }
    const first = rects[0]
    if (label && first) {
      const tag = this.#document.createElement('div')
      tag.className = 'label'
      tag.textContent = label
      tag.style.left = `${Math.max(0, first.left)}px`
      tag.style.top = `${first.top >= 20 ? first.top - 20 : first.bottom + 2}px`
      root.append(tag)
    }
  }

  /**
   * Flashes an outline around each rectangle for a moment (the recorder's
   * "highlight updates"), in the given color. Flashes do not replace a shown
   * highlight.
   */
  flash(items: ReadonlyArray<{ rect: DOMRect; color: string }>): void {
    if (items.length === 0) return
    const root = this.#ensure()
    const boxes: HTMLElement[] = []
    for (const { rect, color } of items) {
      const box = this.#document.createElement('div')
      box.className = 'flash'
      box.style.left = `${rect.left}px`
      box.style.top = `${rect.top}px`
      box.style.width = `${rect.width}px`
      box.style.height = `${rect.height}px`
      box.style.setProperty('--color', color)
      root.append(box)
      boxes.push(box)
    }
    setTimeout(() => {
      for (const box of boxes) box.remove()
    }, 650)
  }

  clear(): void {
    if (!this.#root) return
    for (const child of [...this.#root.children])
      if (child.localName !== 'style' && child.className !== 'flash')
        child.remove()
  }

  dispose(): void {
    this.#host?.remove()
    this.#host = null
    this.#root = null
  }
}

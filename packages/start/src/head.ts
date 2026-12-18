import { escapeAttribute, escapeText } from './codec.js'
import type { HeadTag } from './shared.js'

/** Server markup for resolved tags; each carries `data-bh` with its key. */
export function renderHeadTags(tags: readonly HeadTag[]): string {
  let out = ''
  for (const tag of tags) {
    let attributes = ''
    for (const [name, value] of Object.entries(tag.attributes))
      attributes +=
        value === true ? ` ${name}` : ` ${name}="${escapeAttribute(value)}"`
    attributes += ` data-bh="${escapeAttribute(tag.key)}"`
    if (tag.tag === 'meta' || tag.tag === 'link')
      out += `<${tag.tag}${attributes}>`
    else if (tag.tag === 'title')
      out += `<title${attributes}>${escapeText(tag.text ?? '')}</title>`
    // Inline script content is the developer's own and placed verbatim; a
    // closing tag inside it is broken up so it cannot end the element.
    else
      out += `<script${attributes}>${(tag.text ?? '').replace(/<\/script/gi, '<\\/script')}</script>`
  }
  return out
}

/**
 * Makes `document.head`'s managed tags (`data-bh`) equal the resolved list:
 * tags whose key and attributes are unchanged stay, others are replaced,
 * missing ones are added, and stale ones removed. The title also updates
 * `document.title`.
 */
export function applyHeadTags(
  document: Document,
  tags: readonly HeadTag[],
): void {
  const head = document.head
  const current = new Map<string, Element>()
  for (const element of Array.from(head.querySelectorAll('[data-bh]')))
    current.set(element.getAttribute('data-bh') ?? '', element)
  for (const tag of tags) {
    const existing = current.get(tag.key)
    current.delete(tag.key)
    if (existing && matches(existing, tag)) continue
    const element = document.createElement(tag.tag)
    for (const [name, value] of Object.entries(tag.attributes))
      element.setAttribute(name, value === true ? '' : value)
    element.setAttribute('data-bh', tag.key)
    if (tag.text !== undefined) element.textContent = tag.text
    if (existing) existing.replaceWith(element)
    else head.appendChild(element)
  }
  for (const stale of current.values()) stale.remove()
  const title = tags.find((tag) => tag.tag === 'title')
  if (title && document.title !== title.text) document.title = title.text ?? ''
}

function matches(element: Element, tag: HeadTag): boolean {
  if (element.tagName.toLowerCase() !== tag.tag) return false
  const names = Object.keys(tag.attributes)
  if (element.attributes.length !== names.length + 1) return false
  for (const name of names) {
    const value = tag.attributes[name]
    if (element.getAttribute(name) !== (value === true ? '' : value))
      return false
  }
  return tag.text === undefined || element.textContent === tag.text
}

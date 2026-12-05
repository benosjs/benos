import { signal } from '@benosjs/core'
import { render } from '@benosjs/dom'
import type { JSX } from '@benosjs/dom'
import { PixelWall } from '../../../registry/source/components/pixel-wall.js'
import catalogData from '../../../registry/source/pixel/catalog.json'
import './pixel-all.css'
import './pixel-catalog.css'

interface CatalogItem {
  name: string
  title: string
  group: string
  summary: string
  examples: Array<{ title: string; html: string }>
}

const catalog = catalogData as {
  groups: Array<{ id: string; title: string }>
  items: CatalogItem[]
}

/** The example markup is plain HTML, so it is set as HTML on a stage element. */
function Stage(props: { html: string }): JSX.Element {
  return (
    <div
      class="catalog-stage"
      ref={(element: HTMLDivElement) => {
        element.innerHTML = props.html
      }}
    />
  )
}

function PixelCatalog(): JSX.Element {
  const group = signal('all')
  const shown = () =>
    catalog.items.filter((item) => group() === 'all' || item.group === group())

  return (
    <main class="catalog">
      <h1>Pixel catalog</h1>
      <p class="catalog-lead">
        {catalog.items.length} components and the pixel wall, rendered from the
        registry source. Showing {shown().length}.
      </p>
      <nav class="catalog-filters" aria-label="Filter by group">
        <button
          class="benos-pixel-button benos-pixel-button--small"
          aria-pressed={group() === 'all' ? 'true' : 'false'}
          onClick={() => group.set('all')}
        >
          All
        </button>
        {catalog.groups.map((entry) => (
          <button
            class="benos-pixel-button benos-pixel-button--small"
            aria-pressed={group() === entry.id ? 'true' : 'false'}
            onClick={() => group.set(entry.id)}
          >
            {entry.title}
          </button>
        ))}
      </nav>

      <section class="catalog-wall" aria-label="Pixel wall">
        <PixelWall dark reaction="both" cellSize={24}>
          <p class="catalog-wall-title">Pixel wall: move the pointer here</p>
        </PixelWall>
      </section>

      <ul class="catalog-grid">
        {catalog.items.map((item) => (
          <li
            class="catalog-card"
            data-item={item.name}
            hidden={group() !== 'all' && item.group !== group()}
          >
            <Stage html={item.examples[0]?.html ?? ''} />
            <h2>{item.title}</h2>
            <code>{item.name}</code>
          </li>
        ))}
      </ul>
    </main>
  )
}

const root = document.getElementById('app')
if (root) render(() => <PixelCatalog />, root)

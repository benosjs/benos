import type { Child, JSX } from '@benosjs/dom'

export type ThemeMode = 'light' | 'dark' | 'rtl'

export function guideUrl(component: string): string {
  return `https://github.com/benosjs/benos/blob/main/docs/ui/components/${component}.md`
}

/** One titled gallery section with links to each component's guide. */
export function CatalogSection(props: {
  mode: ThemeMode
  id: string
  title: string
  guides: readonly (readonly [component: string, label: string])[]
  children: Child
}): JSX.Element {
  return (
    <section class="sample-group" aria-labelledby={props.id + '-' + props.mode}>
      <h3 id={props.id + '-' + props.mode}>{props.title}</h3>
      <nav class="guide-links" aria-label={props.title + ' guides'}>
        {props.guides.map(([component, label]) => (
          <a href={guideUrl(component)}>{label}</a>
        ))}
      </nav>
      <div class="catalog-grid">{props.children}</div>
    </section>
  )
}

/** A labelled demo tile inside a catalog section. */
export function Demo(props: {
  title: string
  wide?: boolean
  children: Child
}): JSX.Element {
  return (
    <div
      class={props.wide ? 'catalog-demo catalog-demo--wide' : 'catalog-demo'}
    >
      <p class="catalog-demo__title">{props.title}</p>
      {props.children}
    </div>
  )
}

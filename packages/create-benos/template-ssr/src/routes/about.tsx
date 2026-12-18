/** Rendered once at build time and served as a file. */
export const prerender = true

export const head = { title: 'About · Benos Start app' }

export default function About() {
  return (
    <section>
      <h1>About</h1>
      <p>
        This page is prerendered. The notes page renders on every request, and its form works with
        and without JavaScript.
      </p>
    </section>
  )
}

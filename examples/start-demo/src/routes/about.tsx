export const prerender = true

export const head = { title: 'About · Benos Start demo' }

export default function About() {
  return (
    <section>
      <h1>About</h1>
      <p>This page is prerendered at build time.</p>
    </section>
  )
}

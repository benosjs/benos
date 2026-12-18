import { errorStatus, Head } from '@benosjs/start'
import type { RouteErrorProps } from '@benosjs/router'

export default function ErrorView(props: RouteErrorProps) {
  const status = errorStatus(props.error)
  return (
    <section role="alert">
      <Head title={`${status} · Benos Start demo`} />
      <h1>{status === 404 ? 'Not found' : 'Something went wrong'}</h1>
      <p class="error">
        {props.error instanceof Error
          ? props.error.message
          : String(props.error)}
      </p>
    </section>
  )
}

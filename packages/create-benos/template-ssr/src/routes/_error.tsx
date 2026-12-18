import type { RouteErrorProps } from '@benosjs/router'
import { errorStatus } from '@benosjs/start'

export default function ErrorView(props: RouteErrorProps) {
  return (
    <section role="alert">
      <h1>{errorStatus(props.error) === 404 ? 'Not found' : 'Something went wrong'}</h1>
      <p class="error">
        {props.error instanceof Error ? props.error.message : String(props.error)}
      </p>
    </section>
  )
}

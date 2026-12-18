import { defineMiddleware, session } from '@benosjs/start/server'

export default defineMiddleware([
  session({ secret: 'benos-start-demo-secret-0123456789abcdef' }),
  async (event, next) => {
    const response = await next()
    response.headers.set('x-powered-by', 'Benos Start')
    return response
  },
])

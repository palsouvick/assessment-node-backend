import express from 'express'
import cors from 'cors'
import { router } from './routes/api.js'
import { errorHandler } from './middleware/errorHandler.js'
import { NotFoundError } from './utils/errors.js'

export function createApp() {
  const app = express()

  // origin: true reflects the request's Origin back - wildcard "*" doesn't work with credentials.
  app.use(cors({ origin: true, credentials: true }))

  app.use(express.json())

  app.use(router)

  app.use((req, res, next) => {
    next(new NotFoundError(`Route not found: ${req.method} ${req.path}`))
  })

  app.use(errorHandler)

  return app
}

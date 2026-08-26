import { config } from '../config/config.js'
import { AppError, ValidationError } from '../utils/errors.js'
import { error as sendError } from '../utils/response.js'

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // express.json() throws a SyntaxError for malformed bodies - treat that as a validation error too.
  const resolvedError =
    err?.type === 'entity.parse.failed' || err instanceof SyntaxError
      ? new ValidationError('Request body must be valid JSON.')
      : err

  const statusCode = resolvedError instanceof AppError ? resolvedError.statusCode : 500
  const message = resolvedError instanceof AppError ? resolvedError.message : 'Internal server error'
  const data = config.debug ? { name: err.name, stack: err.stack } : null

  sendError(res, message, statusCode, data)
}

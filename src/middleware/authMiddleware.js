import { verifyToken } from '../utils/jwt.js'
import { UnauthorizedError } from '../utils/errors.js'

const VALID_ROLES = ['admin', 'user']

// Authentication only - role/ownership checks happen downstream in the services.
export function authenticate(req, res, next) {
  const header = req.headers.authorization

  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Authentication token is required.'))
  }

  const token = header.slice(7).trim()

  if (token === '') {
    return next(new UnauthorizedError('Authentication token is required.'))
  }

  try {
    const claims = verifyToken(token)

    if (claims.sub === undefined || !VALID_ROLES.includes(claims.role)) {
      throw new UnauthorizedError('Invalid authentication token.')
    }

    req.authUser = {
      id: Number(claims.sub),
      role: claims.role,
      isAdmin: claims.role === 'admin',
    }

    next()
  } catch (err) {
    next(err)
  }
}

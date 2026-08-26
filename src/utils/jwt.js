import jwt from 'jsonwebtoken'
import { config } from '../config/config.js'
import { UnauthorizedError } from './errors.js'

const ALGORITHM = 'HS256'

export function issueToken(claims) {
  return jwt.sign(claims, config.auth.jwtSecret, {
    algorithm: ALGORITHM,
    expiresIn: config.auth.jwtTtlSeconds,
  })
}

export function verifyToken(token) {
  // Any verification failure (bad signature, malformed, expired...) is a 401, never a 500.
  try {
    return jwt.verify(token, config.auth.jwtSecret, { algorithms: [ALGORITHM] })
  } catch {
    throw new UnauthorizedError('Invalid or expired authentication token.')
  }
}

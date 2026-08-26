import * as authService from '../services/authService.js'
import { findAllUsers } from '../repositories/userRepository.js'
import { success } from '../utils/response.js'
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js'

const MIN_PASSWORD_LENGTH = 8
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    created_at: user.createdAt,
    updated_at: user.updatedAt,
  }
}

export async function registerHandler(req, res, next) {
  try {
    const { name, email, password } = req.body ?? {}

    if (typeof name !== 'string' || name.trim() === '') {
      throw new ValidationError('name is required and must be a non-empty string.')
    }

    if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
      throw new ValidationError('email is required and must be a valid email address.')
    }

    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
      throw new ValidationError(`password is required and must be at least ${MIN_PASSWORD_LENGTH} characters.`)
    }

    const user = await authService.register(name.trim(), email, password)

    success(res, toPublicUser(user), 'Registration successful.', 201)
  } catch (err) {
    next(err)
  }
}

export async function loginHandler(req, res, next) {
  try {
    const { email, password } = req.body ?? {}

    if (typeof email !== 'string' || email.trim() === '' || typeof password !== 'string' || password === '') {
      throw new ValidationError('email and password are required.')
    }

    const { user, token } = await authService.login(email, password)

    success(res, { token, user: toPublicUser(user) }, 'Login successful.')
  } catch (err) {
    next(err)
  }
}

export async function logoutHandler(req, res) {
  // Stateless JWT - nothing to invalidate server-side; client just discards the token.
  success(res, null, 'Logged out successfully.')
}

export async function meHandler(req, res, next) {
  try {
    const user = await authService.getUserById(req.authUser.id)

    if (user === null) {
      throw new NotFoundError('User not found.')
    }

    success(res, toPublicUser(user), 'Current user retrieved successfully.')
  } catch (err) {
    next(err)
  }
}

// Admin-only, for populating the task owner dropdown - kept lean, no timestamps.
export async function listUsersHandler(req, res, next) {
  try {
    if (!req.authUser.isAdmin) {
      throw new ForbiddenError('Forbidden.')
    }

    const users = await findAllUsers()
    const payload = users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    }))

    success(res, payload, 'Users retrieved successfully.')
  } catch (err) {
    next(err)
  }
}

import bcrypt from 'bcryptjs'
import { config } from '../config/config.js'
import { createUser, findUserByEmail, findUserById, updateUserRole } from '../repositories/userRepository.js'
import { issueToken } from '../utils/jwt.js'
import { UnauthorizedError, ValidationError } from '../utils/errors.js'

const BCRYPT_ROUNDS = 10

// Self-registration always creates a `user`-role account - no public endpoint can create an admin.
export async function register(name, email, password) {
  const normalizedEmail = email.trim().toLowerCase()

  const existing = await findUserByEmail(normalizedEmail)

  if (existing !== null) {
    throw new ValidationError('Email is already registered.')
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)

  return createUser({ name, email: normalizedEmail, passwordHash, role: 'user' })
}

export async function login(email, password) {
  const normalizedEmail = email.trim().toLowerCase()
  const user = await findUserByEmail(normalizedEmail)

  if (user === null || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new UnauthorizedError('Invalid email or password.')
  }

  const token = issueToken({ sub: user.id, role: user.role })

  return { user, token }
}

export async function getUserById(id) {
  return findUserById(id)
}

export async function ensureInitialAdmin() {
  const email = config.admin.initialEmail
  const password = config.admin.initialPassword

  if (email === '' || password === '') {
    return null
  }

  const existing = await findUserByEmail(email)

  if (existing !== null) {
    if (existing.role === 'admin') {
      return existing
    }

    return updateUserRole(existing.id, 'admin')
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)

  return createUser({
    name: config.admin.initialName || 'System Administrator',
    email,
    passwordHash,
    role: 'admin',
  })
}

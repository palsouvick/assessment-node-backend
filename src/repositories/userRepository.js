import { pool } from '../db/pool.js'
import { DatabaseError } from '../utils/errors.js'

const SELECT_COLUMNS = 'id, name, email, password_hash, role, created_at, updated_at'

function rowToUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

// RETURNING gets the inserted row back in the same round trip, no follow-up SELECT needed.
export async function createUser({ name, email, passwordHash, role }) {
  try {
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING ${SELECT_COLUMNS}`,
      [name, email, passwordHash, role]
    )

    return rowToUser(result.rows[0])
  } catch (err) {
    throw new DatabaseError('Failed to create user.')
  }
}

export async function findUserById(id) {
  try {
    const result = await pool.query(`SELECT ${SELECT_COLUMNS} FROM users WHERE id = $1`, [id])

    return result.rows[0] ? rowToUser(result.rows[0]) : null
  } catch (err) {
    throw new DatabaseError('Failed to find user.')
  }
}

export async function findAllUsers() {
  try {
    const result = await pool.query(`SELECT ${SELECT_COLUMNS} FROM users ORDER BY id ASC`)

    return result.rows.map(rowToUser)
  } catch (err) {
    throw new DatabaseError('Failed to list users.')
  }
}

export async function findUserByEmail(email) {
  try {
    const result = await pool.query(`SELECT ${SELECT_COLUMNS} FROM users WHERE email = $1`, [email])

    return result.rows[0] ? rowToUser(result.rows[0]) : null
  } catch (err) {
    throw new DatabaseError('Failed to find user.')
  }
}

export async function updateUserRole(id, role) {
  try {
    const result = await pool.query(
      `UPDATE users SET role = $1 WHERE id = $2 RETURNING ${SELECT_COLUMNS}`,
      [role, id]
    )

    if (!result.rows[0]) {
      throw new DatabaseError('User could not be read back after role update.')
    }

    return rowToUser(result.rows[0])
  } catch (err) {
    if (err instanceof DatabaseError) {
      throw err
    }

    throw new DatabaseError('Failed to update user role.')
  }
}

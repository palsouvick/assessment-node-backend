import { pool } from '../db/pool.js'
import { DatabaseError } from '../utils/errors.js'

const SELECT_COLUMNS = 'id, title, description, status, priority, due_date, user_id, created_at, updated_at'

function rowToTask(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    dueDate: row.due_date,
    userId: row.user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export async function createTask({ title, description, status, priority, dueDate, userId }) {
  try {
    const result = await pool.query(
      `INSERT INTO tasks (title, description, status, priority, due_date, user_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${SELECT_COLUMNS}`,
      [title, description, status, priority, dueDate, userId]
    )

    return rowToTask(result.rows[0])
  } catch (err) {
    throw new DatabaseError('Failed to create task.')
  }
}

export async function findTaskById(id) {
  try {
    const result = await pool.query(`SELECT ${SELECT_COLUMNS} FROM tasks WHERE id = $1`, [id])

    return result.rows[0] ? rowToTask(result.rows[0]) : null
  } catch (err) {
    throw new DatabaseError('Failed to find task.')
  }
}

export async function listTasks({ status = null, userId = null, limit = 20, offset = 0 }) {
  const conditions = []
  const params = []

  if (status !== null) {
    params.push(status)
    conditions.push(`status = $${params.length}`)
  }

  if (userId !== null) {
    params.push(userId)
    conditions.push(`user_id = $${params.length}`)
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const safeLimit = Math.max(1, Math.min(limit, 100))
  const safeOffset = Math.max(0, offset)

  params.push(safeLimit)
  const limitPlaceholder = `$${params.length}`
  params.push(safeOffset)
  const offsetPlaceholder = `$${params.length}`

  try {
    const result = await pool.query(
      `SELECT ${SELECT_COLUMNS} FROM tasks ${where}
       ORDER BY id DESC
       LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
      params
    )

    return result.rows.map(rowToTask)
  } catch (err) {
    throw new DatabaseError('Failed to list tasks.')
  }
}

// RETURNING reflects rows the WHERE clause matched, not rows actually changed,
// so a null result here means the row truly doesn't exist.
export async function updateTask(task) {
  try {
    const result = await pool.query(
      `UPDATE tasks
       SET title = $1, description = $2, status = $3, priority = $4, due_date = $5, user_id = $6
       WHERE id = $7
       RETURNING ${SELECT_COLUMNS}`,
      [task.title, task.description, task.status, task.priority, task.dueDate, task.userId, task.id]
    )

    return result.rows[0] ? rowToTask(result.rows[0]) : null
  } catch (err) {
    throw new DatabaseError('Failed to update task.')
  }
}

export async function deleteTask(id) {
  try {
    const result = await pool.query('DELETE FROM tasks WHERE id = $1', [id])

    return result.rowCount > 0
  } catch (err) {
    throw new DatabaseError('Failed to delete task.')
  }
}

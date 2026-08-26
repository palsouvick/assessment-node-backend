import * as taskService from '../services/taskService.js'
import { success, noContent } from '../utils/response.js'
import { NotFoundError, ValidationError } from '../utils/errors.js'

const STATUSES = ['todo', 'in-progress', 'done']
const PRIORITIES = ['low', 'medium', 'high']
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function toTaskResponse(task) {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    due_date: task.dueDate,
    user_id: task.userId,
    created_at: task.createdAt,
    updated_at: task.updatedAt,
  }
}

// user_id from the request is only honored for an admin; TaskService forces
// it to the acting user's own id otherwise.
function buildTaskInput(body, id) {
  const { title, description, status, priority, due_date: dueDate, user_id: userId } = body ?? {}

  if (typeof title !== 'string' || title.trim() === '') {
    throw new ValidationError('title is required and must be a non-empty string.')
  }

  if (description !== null && description !== undefined && typeof description !== 'string') {
    throw new ValidationError('description must be a string or null.')
  }

  if (typeof status !== 'string' || !STATUSES.includes(status)) {
    throw new ValidationError('status must be one of: todo, in-progress, done.')
  }

  if (typeof priority !== 'string' || !PRIORITIES.includes(priority)) {
    throw new ValidationError('priority must be one of: low, medium, high.')
  }

  if (dueDate !== null && dueDate !== undefined && (typeof dueDate !== 'string' || !DATE_PATTERN.test(dueDate))) {
    throw new ValidationError('due_date must be a valid date in YYYY-MM-DD format, or null.')
  }

  const parsedUserId = Number(userId)

  if (!Number.isInteger(parsedUserId) || parsedUserId < 1) {
    throw new ValidationError('user_id is required and must be a positive integer.')
  }

  return {
    id,
    title: title.trim(),
    description: description ?? null,
    status,
    priority,
    dueDate: dueDate ?? null,
    userId: parsedUserId,
  }
}

function parseId(params) {
  const id = Number(params.id)

  if (!Number.isInteger(id) || id < 1) {
    throw new ValidationError('id must be a positive integer.')
  }

  return id
}

function parseIntQueryParam(raw, name, minRange, defaultValue) {
  if (raw === undefined) {
    return defaultValue
  }

  const value = Number(raw)

  if (!Number.isInteger(value) || value < minRange) {
    throw new ValidationError(`${name} must be an integer >= ${minRange}.`)
  }

  return value
}

export async function createHandler(req, res, next) {
  try {
    const input = buildTaskInput(req.body, null)
    const created = await taskService.create(req.authUser, input)

    success(res, toTaskResponse(created), 'Task created successfully.', 201)
  } catch (err) {
    next(err)
  }
}

export async function indexHandler(req, res, next) {
  try {
    const { status: statusRaw, limit: limitRaw, offset: offsetRaw } = req.query

    let status = null

    if (statusRaw !== undefined) {
      if (typeof statusRaw !== 'string' || !STATUSES.includes(statusRaw)) {
        throw new ValidationError('status must be one of: todo, in-progress, done.')
      }

      status = statusRaw
    }

    const limit = parseIntQueryParam(limitRaw, 'limit', 1, 20)
    const offset = parseIntQueryParam(offsetRaw, 'offset', 0, 0)

    const tasks = await taskService.list(req.authUser, { status, limit, offset })

    success(res, tasks.map(toTaskResponse), 'Tasks retrieved successfully.')
  } catch (err) {
    next(err)
  }
}

export async function showHandler(req, res, next) {
  try {
    const id = parseId(req.params)
    const task = await taskService.findById(req.authUser, id)

    if (task === null) {
      throw new NotFoundError('Task not found.')
    }

    success(res, toTaskResponse(task), 'Task retrieved successfully.')
  } catch (err) {
    next(err)
  }
}

export async function updateHandler(req, res, next) {
  try {
    const id = parseId(req.params)
    const input = buildTaskInput(req.body, id)
    const updated = await taskService.update(req.authUser, input)

    if (updated === null) {
      throw new NotFoundError('Task not found.')
    }

    success(res, toTaskResponse(updated), 'Task updated successfully.')
  } catch (err) {
    next(err)
  }
}

export async function destroyHandler(req, res, next) {
  try {
    const id = parseId(req.params)
    const deleted = await taskService.remove(req.authUser, id)

    if (!deleted) {
      throw new NotFoundError('Task not found.')
    }

    noContent(res)
  } catch (err) {
    next(err)
  }
}

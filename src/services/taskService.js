import { createTask, deleteTask, findTaskById, listTasks, updateTask } from '../repositories/taskRepository.js'
import { ForbiddenError } from '../utils/errors.js'

function assertCanAccess(actingUser, task) {
  if (!actingUser.isAdmin && task.userId !== actingUser.id) {
    throw new ForbiddenError('You do not have access to this task.')
  }
}

export async function create(actingUser, taskInput) {
  const userId = actingUser.isAdmin ? taskInput.userId : actingUser.id

  return createTask({ ...taskInput, userId })
}

export async function findById(actingUser, id) {
  const task = await findTaskById(id)

  if (task === null) {
    return null
  }

  assertCanAccess(actingUser, task)

  return task
}

export async function list(actingUser, { status, limit, offset }) {
  const userId = actingUser.isAdmin ? null : actingUser.id

  return listTasks({ status, userId, limit, offset })
}

export async function update(actingUser, taskInput) {
  const existing = await findTaskById(taskInput.id)

  if (existing === null) {
    return null
  }

  assertCanAccess(actingUser, existing)

  // Only an admin may reassign a task's owner.
  const userId = actingUser.isAdmin ? taskInput.userId : existing.userId

  return updateTask({ ...taskInput, userId })
}

export async function remove(actingUser, id) {
  const existing = await findTaskById(id)

  if (existing === null) {
    return false
  }

  assertCanAccess(actingUser, existing)

  return deleteTask(id)
}

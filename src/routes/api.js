import { Router } from 'express'
import { authenticate } from '../middleware/authMiddleware.js'
import * as authController from '../controllers/authController.js'
import * as taskController from '../controllers/taskController.js'

export const router = Router()

router.get('/', (req, res) => {
  res.json({ success: true, data: { name: 'Task Manager API', version: '1.0', health: '/health' }, message: 'Task Manager API is running.' })
})

router.get('/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok' }, message: 'Service is running.' })
})

// --- Auth routes (public) ---
router.post('/api/auth/register', authController.registerHandler)
router.post('/api/auth/login', authController.loginHandler)
router.post('/api/auth/logout', authController.logoutHandler)

// --- Auth routes (protected) ---
router.get('/api/auth/me', authenticate, authController.meHandler)
router.get('/api/users', authenticate, authController.listUsersHandler)

// --- Task routes (all protected - 401 without a valid token) ---
router.post('/api/tasks', authenticate, taskController.createHandler)
router.get('/api/tasks', authenticate, taskController.indexHandler)
router.get('/api/tasks/:id', authenticate, taskController.showHandler)
router.put('/api/tasks/:id', authenticate, taskController.updateHandler)
router.delete('/api/tasks/:id', authenticate, taskController.destroyHandler)

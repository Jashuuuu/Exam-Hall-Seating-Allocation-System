import { Router } from 'express'
import { getStudents, addStudent, bulkAddStudents, deleteStudent, deleteAllStudents } from '../controllers/studentController.js'
import { authMiddleware } from '../middleware/auth.js'

const router = Router()

router.get('/', authMiddleware, getStudents)
router.post('/', authMiddleware, addStudent)
router.post('/bulk', authMiddleware, bulkAddStudents)
router.delete('/delete-all', authMiddleware, deleteAllStudents)
router.delete('/:id', authMiddleware, deleteStudent)

export default router

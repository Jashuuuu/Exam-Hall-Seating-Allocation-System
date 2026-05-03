import { Router } from 'express'
import { getExams, addExam, deleteExam, deleteAllExams } from '../controllers/examController.js'
import { authMiddleware } from '../middleware/auth.js'

const router = Router()

router.get('/', authMiddleware, getExams)
router.post('/', authMiddleware, addExam)
router.delete('/delete-all', authMiddleware, deleteAllExams)
router.delete('/:id', authMiddleware, deleteExam)

export default router

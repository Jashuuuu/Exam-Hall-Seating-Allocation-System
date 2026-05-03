import { Router } from 'express'
import { getSeatingAllocations, getSeatingByExamAndHall, generateAllocation, deleteAllocation, clearSeating } from '../controllers/seatingController.js'
import { authMiddleware } from '../middleware/auth.js'

const router = Router()

router.get('/', authMiddleware, getSeatingAllocations)
router.get('/exam/:examId/hall/:hallId', authMiddleware, getSeatingByExamAndHall)
router.post('/generate', authMiddleware, generateAllocation)
router.delete('/clear', authMiddleware, clearSeating)
router.delete('/:id', authMiddleware, deleteAllocation)

export default router

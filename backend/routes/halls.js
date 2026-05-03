import { Router } from 'express'
import { getHalls, addHall, updateHall, deleteHall, deleteAllHalls } from '../controllers/hallController.js'
import { authMiddleware } from '../middleware/auth.js'

const router = Router()

router.get('/', authMiddleware, getHalls)
router.post('/', authMiddleware, addHall)
router.put('/:id', authMiddleware, updateHall)
router.delete('/delete-all', authMiddleware, deleteAllHalls)
router.delete('/:id', authMiddleware, deleteHall)

export default router

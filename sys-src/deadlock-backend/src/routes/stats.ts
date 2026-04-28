import { Router } from 'express'
import { db } from '../db/connection'
import { requireAuth, type AuthRequest } from '../middleware/auth'

const router = Router()

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  const result = await db.query(
    'SELECT id, username, email, created_at FROM users WHERE id = $1',
    [req.userId],
  )
  if (!result.rows[0]) { res.status(404).json({ error: 'Not found' }); return }
  res.json(result.rows[0])
})

export default router

import { Router } from 'express'
import { db } from '../db/connection'
import { requireAuth, type AuthRequest } from '../middleware/auth'

const router = Router()

interface MatchPayload {
  map_id: string
  mode: 'local' | 'online' | 'single'
  rounds_played: number
  rounds_won_attacker: number
  rounds_won_defender: number
  result: 'win' | 'loss' | 'draw'
  duration_seconds: number
}

router.post('/', requireAuth, async (req: AuthRequest, res) => {
  const p = req.body as MatchPayload
  const valid =
    p.map_id && ['local', 'online', 'single'].includes(p.mode) &&
    typeof p.rounds_played === 'number' && typeof p.duration_seconds === 'number' &&
    ['win', 'loss', 'draw'].includes(p.result)
  if (!valid) { res.status(400).json({ error: 'Invalid payload' }); return }

  const flagged = p.duration_seconds < 5 || p.rounds_played > 5

  await db.query(
    `INSERT INTO matches
      (user_id, map_id, mode, rounds_played, rounds_won_attacker, rounds_won_defender, result, duration_seconds, flagged)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [req.userId, p.map_id, p.mode, p.rounds_played, p.rounds_won_attacker, p.rounds_won_defender, p.result, p.duration_seconds, flagged],
  )
  res.status(201).json({ message: 'Created' })
})

export default router

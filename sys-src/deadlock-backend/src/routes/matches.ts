import { Router } from 'express'
import mongoose from 'mongoose'
import { MatchModel } from '../models/Match'
import { requireAuth, type AuthRequest } from '../middleware/auth'

const router = Router()

interface MatchPayload {
  map_id: string;
  mode: 'local' | 'online' | 'single';
  rounds_played: number;
  rounds_won_attacker: number;
  rounds_won_defender: number;
  result: 'win' | 'loss' | 'draw';
  duration_seconds: number;
}

router.post('/', requireAuth, async (req: AuthRequest, res) => {
  const p = req.body as MatchPayload
  const valid =
    p.map_id &&
    ['local', 'online', 'single'].includes(p.mode) &&
    typeof p.rounds_played === 'number' &&
    typeof p.duration_seconds === 'number' &&
    ['win', 'loss', 'draw'].includes(p.result)
  if (!valid) { res.status(400).json({ error: 'Invalid payload' }); return }

  const flagged = p.duration_seconds < 5 || p.rounds_played > 5

  await MatchModel.create({
    userId: new mongoose.Types.ObjectId(req.userId),
    mapId: p.map_id,
    mode: p.mode,
    roundsPlayed: p.rounds_played,
    roundsWonAttacker: p.rounds_won_attacker ?? 0,
    roundsWonDefender: p.rounds_won_defender ?? 0,
    result: p.result,
    durationSeconds: p.duration_seconds,
    flagged,
  })
  res.status(201).json({ message: 'Created' })
})

export default router

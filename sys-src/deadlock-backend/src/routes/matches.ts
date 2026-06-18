import { Router } from 'express'
import mongoose from 'mongoose'
import { MatchModel } from '../models/Match'
import { UserModel } from '../models/User'
import { requireAuth, type AuthRequest } from '../middleware/auth'
import { updatedElo } from '../services/elo'

const router = Router()

interface MatchPayload {
  map_id: string;
  mode: 'local' | 'online' | 'single';
  rounds_played: number;
  rounds_won_attacker: number;
  rounds_won_defender: number;
  result: 'win' | 'loss' | 'draw';
  duration_seconds: number;
  is_ranked?: boolean;
}

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1))
  const limit = 20
  const skip = (page - 1) * limit
  const result = req.query.result as string | undefined

  const mode = req.query.mode as string | undefined
  const filter: Record<string, unknown> = {
    userId: new mongoose.Types.ObjectId(req.userId),
  }
  if (result && ['win', 'loss', 'draw'].includes(result)) {
    filter.result = result
  }
  if (mode && ['local', 'online', 'single'].includes(mode)) {
    filter.mode = mode
  }

  const matches = await MatchModel.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean()

  res.json(matches.map(m => ({
    id: m._id.toString(),
    mapId: m.mapId,
    mode: m.mode,
    result: m.result,
    roundsPlayed: m.roundsPlayed,
    roundsWonAttacker: m.roundsWonAttacker,
    roundsWonDefender: m.roundsWonDefender,
    durationSeconds: m.durationSeconds,
    flagged: m.flagged,
    createdAt: m.createdAt,
  })))
})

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
  const isRanked = p.is_ranked === true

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
    isRanked,
  })

  let attackerEloDelta = 0
  let defenderEloDelta = 0

  // ELO and ranking are only affected by ranked matches; casual/local play is
  // recorded for history but never changes a player's rating.
  if (!flagged && isRanked) {
    const user = await UserModel.findById(req.userId)
    if (user) {
      const attackerWon = (p.rounds_won_attacker ?? 0) > (p.rounds_won_defender ?? 0)
      const defenderWon = (p.rounds_won_defender ?? 0) > (p.rounds_won_attacker ?? 0)

      const newAttackerElo = updatedElo(user.attackerElo, user.attackerMatchesPlayed, attackerWon)
      const newDefenderElo = updatedElo(user.defenderElo, user.defenderMatchesPlayed, defenderWon)
      attackerEloDelta = newAttackerElo - user.attackerElo
      defenderEloDelta = newDefenderElo - user.defenderElo

      await UserModel.findByIdAndUpdate(req.userId, {
        $set: {
          attackerElo: newAttackerElo,
          defenderElo: newDefenderElo,
        },
        $inc: {
          attackerMatchesPlayed: 1,
          defenderMatchesPlayed: 1,
        },
      })
    }
  }

  res.status(201).json({ message: 'Created', attackerEloDelta, defenderEloDelta })
})

export default router

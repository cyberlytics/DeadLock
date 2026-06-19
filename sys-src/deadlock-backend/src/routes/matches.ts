import { Router } from 'express'
import mongoose from 'mongoose'
import { MatchModel } from '../models/Match'
import { UserModel } from '../models/User'
import { requireAuth, type AuthRequest } from '../middleware/auth'
import { updatedElo } from '../services/elo'
import { rankedLobbyIds } from '../services/lobby-state'

const router = Router()
const MAX_MATCHES_PAGE = 1000

interface MatchPayload {
  map_id: string;
  mode: 'local' | 'online' | 'single';
  rounds_played: number;
  rounds_won_attacker: number;
  rounds_won_defender: number;
  result: 'win' | 'loss' | 'draw';
  duration_seconds: number;
  role?: 'attacker' | 'defender';
  lobby_id?: string;
  is_ranked?: boolean;
}

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rawPage = Number(req.query.page ?? 1)
    const page = Math.min(MAX_MATCHES_PAGE, Math.max(1, Number.isFinite(rawPage) ? rawPage : 1))
    const limit = 20
    const skip = (page - 1) * limit
    const rawResult = req.query.result
    const rawMode = req.query.mode
    const result = typeof rawResult === 'string' ? rawResult : undefined
    const mode = typeof rawMode === 'string' ? rawMode : undefined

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
  } catch {
    res.status(500).json({ error: 'Interner Fehler' })
  }
})

router.post('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const p = req.body as MatchPayload
    const valid =
      typeof p.map_id === 'string' && p.map_id &&
      ['local', 'online', 'single'].includes(p.mode) &&
      typeof p.rounds_played === 'number' &&
      Number.isFinite(p.rounds_played) &&
      Number.isInteger(p.rounds_played) &&
      p.rounds_played >= 0 &&
      typeof p.duration_seconds === 'number' &&
      Number.isFinite(p.duration_seconds) &&
      p.duration_seconds >= 0 &&
      ['win', 'loss', 'draw'].includes(p.result)
    if (!valid) { res.status(400).json({ error: 'Invalid payload' }); return }

    const flagged = p.duration_seconds < 5 || p.rounds_played > 5

    // is_ranked is only accepted when the lobby_id was legitimately created by
    // the ranked matchmaker — prevents clients from forging ranked results.
    const isRanked = p.is_ranked === true
      && typeof p.lobby_id === 'string'
      && rankedLobbyIds.has(p.lobby_id)

    try {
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
        ...(p.lobby_id ? { lobbyId: p.lobby_id } : {}),
      })
    } catch (err: unknown) {
      // Duplicate {userId, lobbyId} index — same player submitted twice for this match.
      if ((err as { code?: number }).code === 11000) {
        res.status(409).json({ error: 'Match bereits eingetragen' })
        return
      }
      throw err
    }

    let eloDelta = 0

    // ELO and ranking are only affected by ranked, non-flagged matches; casual/local play is
    // recorded for history but never changes a player's rating.
    // Only the role the posting player actually played is updated — not both roles.
    if (!flagged && isRanked && (p.role === 'attacker' || p.role === 'defender')) {
      const user = await UserModel.findById(req.userId)
      if (user) {
        const attackerWon = (p.rounds_won_attacker ?? 0) > (p.rounds_won_defender ?? 0)
        const defenderWon = (p.rounds_won_defender ?? 0) > (p.rounds_won_attacker ?? 0)

        if (p.role === 'attacker') {
          const newElo = updatedElo(user.attackerElo, user.attackerMatchesPlayed, attackerWon)
          eloDelta = newElo - user.attackerElo
          await UserModel.findByIdAndUpdate(req.userId, {
            $set: { attackerElo: newElo },
            $inc: { attackerMatchesPlayed: 1 },
          })
        } else {
          const newElo = updatedElo(user.defenderElo, user.defenderMatchesPlayed, defenderWon)
          eloDelta = newElo - user.defenderElo
          await UserModel.findByIdAndUpdate(req.userId, {
            $set: { defenderElo: newElo },
            $inc: { defenderMatchesPlayed: 1 },
          })
        }
      }
    }

    res.status(201).json({ message: 'Created', eloDelta })
  } catch {
    res.status(500).json({ error: 'Interner Fehler' })
  }
})

export default router

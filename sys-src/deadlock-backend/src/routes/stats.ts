import { Router } from 'express'
import { UserModel } from '../models/User'
import { requireAuth, type AuthRequest } from '../middleware/auth'

const router = Router()

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await UserModel.findById(req.userId).select('username email createdAt totpEnabled')
    if (!user) { res.status(404).json({ error: 'Not found' }); return }
    res.json({ id: user._id.toString(), username: user.username, email: user.email, createdAt: user.createdAt, totpEnabled: user.totpEnabled })
  } catch {
    res.status(500).json({ error: 'Interner Fehler' })
  }
})

router.get('/rank', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await UserModel.findById(req.userId)
    if (!user) { res.status(404).json({ error: 'Not found' }); return }

    // Rank only among players who have actually played ranked matches — otherwise
    // the many never-played accounts sitting at the default ELO would inflate the
    // rank of anyone below it. This matches how the leaderboard counts players.
    const [attackerRank, defenderRank] = await Promise.all([
      UserModel.countDocuments({
        attackerMatchesPlayed: { $gt: 0 },
        attackerElo: { $gt: user.attackerElo },
      }),
      UserModel.countDocuments({
        defenderMatchesPlayed: { $gt: 0 },
        defenderElo: { $gt: user.defenderElo },
      }),
    ])

    res.json({
      attackerRank: attackerRank + 1,
      defenderRank: defenderRank + 1,
      attackerElo: user.attackerElo,
      defenderElo: user.defenderElo,
    })
  } catch {
    res.status(500).json({ error: 'Interner Fehler' })
  }
})

export default router

import { Router } from 'express'
import { UserModel } from '../models/User'
import { requireAuth, type AuthRequest } from '../middleware/auth'

const router = Router()

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  const user = await UserModel.findById(req.userId).select('username email createdAt totpEnabled')
  if (!user) { res.status(404).json({ error: 'Not found' }); return }
  res.json({ id: user._id.toString(), username: user.username, email: user.email, createdAt: user.createdAt, totpEnabled: user.totpEnabled })
})

router.get('/rank', requireAuth, async (req: AuthRequest, res) => {
  const user = await UserModel.findById(req.userId)
  if (!user) { res.status(404).json({ error: 'Not found' }); return }

  const [attackerRank, defenderRank] = await Promise.all([
    UserModel.countDocuments({ attackerElo: { $gt: user.attackerElo } }),
    UserModel.countDocuments({ defenderElo: { $gt: user.defenderElo } }),
  ])

  res.json({
    attackerRank: attackerRank + 1,
    defenderRank: defenderRank + 1,
    attackerElo: user.attackerElo,
    defenderElo: user.defenderElo,
  })
})

export default router

import { Router } from 'express'
import { MatchModel } from '../models/Match'
import { BAYESIAN_PRIOR_GAMES, BAYESIAN_PRIOR_WIN_RATE } from '../services/elo'

const router = Router()
const MAX_PAGE = 1000

router.get('/', async (req, res) => {
  try {
    const rawMap = req.query.map
    const rawMode = req.query.mode
    const rawRole = req.query.role

    // Reject non-string query params to prevent NoSQL operator injection
    const map = typeof rawMap === 'string' ? rawMap : 'all'
    const mode = typeof rawMode === 'string' ? rawMode : 'all'
    const role = typeof rawRole === 'string' ? rawRole : 'overall'

    const rawPage = Number(req.query.page ?? 1)
    const page = Math.min(MAX_PAGE, Math.max(1, Number.isFinite(rawPage) ? rawPage : 1))
    const limit = 20
    const skip = (page - 1) * limit

    const VALID_MODES = ['local', 'online', 'single']

    const matchFilter: Record<string, unknown> = { flagged: false }
    if (map !== 'all') matchFilter.mapId = map
    if (mode !== 'all' && VALID_MODES.includes(mode)) matchFilter.mode = mode

    if (role === 'attacker' || role === 'defender') {
      const winField = role === 'attacker' ? '$roundsWonAttacker' : '$roundsWonDefender'
      const loseField = role === 'attacker' ? '$roundsWonDefender' : '$roundsWonAttacker'
      const eloUserField = role === 'attacker' ? '$user.attackerElo' : '$user.defenderElo'
      const eloSortKey = role === 'attacker' ? 'user.attackerElo' : 'user.defenderElo'

      const rows = await MatchModel.aggregate([
        { $match: matchFilter },
        {
          $group: {
            _id: '$userId',
            wins: { $sum: { $cond: [{ $gt: [winField, loseField] }, 1, 0] } },
            totalMatches: { $sum: 1 },
          },
        },
        {
          $addFields: {
            winRate: {
              $divide: [
                { $add: [{ $multiply: [BAYESIAN_PRIOR_GAMES, BAYESIAN_PRIOR_WIN_RATE] }, '$wins'] },
                { $add: [BAYESIAN_PRIOR_GAMES, '$totalMatches'] },
              ],
            },
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'user',
          },
        },
        { $unwind: { path: '$user', preserveNullAndEmptyArrays: false } },
        { $sort: { [eloSortKey]: -1, winRate: -1, totalMatches: -1 } },
        { $skip: skip },
        { $limit: limit },
        {
          $project: {
            _id: 0,
            userId: { $toString: '$_id' },
            username: '$user.username',
            elo: eloUserField,
            wins: 1,
            totalMatches: 1,
            winRate: { $round: ['$winRate', 4] },
          },
        },
      ])

      res.json(rows)
      return
    }

    // overall (backwards-compatible)
    const rows = await MatchModel.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: '$userId',
          wins: { $sum: { $cond: [{ $eq: ['$result', 'win'] }, 1, 0] } },
          totalMatches: { $sum: 1 },
        },
      },
      {
        $addFields: {
          winRate: {
            $cond: [
              { $eq: ['$totalMatches', 0] },
              0,
              { $divide: ['$wins', '$totalMatches'] },
            ],
          },
        },
      },
      { $sort: { wins: -1, winRate: -1, totalMatches: -1 } },
      { $skip: skip },
      { $limit: limit },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          userId: { $toString: '$_id' },
          username: '$user.username',
          wins: 1,
          totalMatches: 1,
          winRate: { $round: ['$winRate', 2] },
        },
      },
    ])

    res.json(rows)
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

export default router

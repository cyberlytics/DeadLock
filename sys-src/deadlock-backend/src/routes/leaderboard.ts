import { Router } from 'express'
import { MatchModel } from '../models/Match'

const router = Router()

router.get('/', async (req, res) => {
  const map = (req.query.map as string) || 'all'
  const mode = (req.query.mode as string) || 'all'
  const page = Math.max(1, Number(req.query.page ?? 1))
  const limit = 20
  const skip = (page - 1) * limit

  const matchFilter: Record<string, unknown> = { flagged: false }
  if (map !== 'all') matchFilter.mapId = map
  if (mode !== 'all') matchFilter.mode = mode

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
})

export default router

import { Router } from 'express'
import { db } from '../db/connection'

const router = Router()

router.get('/', async (req, res) => {
  const map = (req.query.map as string) || 'all'
  const mode = (req.query.mode as string) || 'all'
  const page = Math.max(1, Number(req.query.page ?? 1))
  const limit = 20
  const offset = (page - 1) * limit

  const mapFilter = map !== 'all' ? 'AND m.map_id = $3' : ''
  const modeFilter = mode !== 'all' ? `AND m.mode = $${map !== 'all' ? 4 : 3}` : ''
  const params: (string | number)[] = [limit, offset]
  if (map !== 'all') params.push(map)
  if (mode !== 'all') params.push(mode)

  const rows = await db.query(
    `SELECT u.id AS "userId", u.username,
       COUNT(*) FILTER (WHERE m.result = 'win') AS wins,
       COUNT(*) AS "totalMatches",
       ROUND(COUNT(*) FILTER (WHERE m.result = 'win')::numeric / NULLIF(COUNT(*),0), 2) AS "winRate"
     FROM matches m
     JOIN users u ON u.id = m.user_id
     WHERE m.flagged = FALSE ${mapFilter} ${modeFilter}
     GROUP BY u.id, u.username
     ORDER BY wins DESC, "winRate" DESC, "totalMatches" DESC
     LIMIT $1 OFFSET $2`,
    params,
  )
  res.json(rows.rows)
})

export default router

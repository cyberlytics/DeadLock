import { Router } from 'express'
import mongoose from 'mongoose'
import { MapModel } from '../models/Map'
import { requireAuth, type AuthRequest } from '../middleware/auth'

const router = Router()

const MAX_MAP_COLS = 200
const MAX_MAP_ROWS = 200
const MAX_MAP_PAGE = 1000
const MAX_TILE_VALUE = 255

router.post('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { title, cols, rows, tiles } = req.body as {
      title: unknown;
      cols: unknown;
      rows: unknown;
      tiles: unknown;
    }

    if (
      typeof title !== 'string' ||
      !title.trim() ||
      title.trim().length > 100 ||
      typeof cols !== 'number' ||
      typeof rows !== 'number' ||
      cols < 1 || cols > MAX_MAP_COLS ||
      rows < 1 || rows > MAX_MAP_ROWS ||
      !Array.isArray(tiles) ||
      tiles.length !== cols * rows ||
      !tiles.every((t) => Number.isInteger(t) && t >= 0 && t <= MAX_TILE_VALUE)
    ) {
      res.status(400).json({ error: 'Invalid payload' })
      return
    }

    const map = await MapModel.create({
      title: title.trim(),
      cols,
      rows,
      tiles,
      creatorId: new mongoose.Types.ObjectId(req.userId),
    })
    res.status(201).json(map.toJSON())
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

router.get('/', async (req, res) => {
  try {
    const rawPage = Number(req.query.page ?? 1)
    const page = Math.min(MAX_MAP_PAGE, Math.max(1, Number.isFinite(rawPage) ? rawPage : 1))
    const limit = 50
    const skip = (page - 1) * limit
    const maps = await MapModel.find().sort({ createdAt: -1 }).skip(skip).limit(limit)
    res.json(maps.map((m) => m.toJSON()))
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid id' })
      return
    }
    const map = await MapModel.findById(req.params.id)
    if (!map) { res.status(404).json({ error: 'Not found' }); return }
    res.json(map.toJSON())
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

router.delete('/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid id' })
      return
    }
    const map = await MapModel.findById(req.params.id)
    if (!map) { res.status(404).json({ error: 'Not found' }); return }
    if (map.creatorId?.toString() !== req.userId) {
      res.status(403).json({ error: 'Forbidden' })
      return
    }
    await map.deleteOne()
    res.status(204).send()
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

export default router

import { Router } from 'express'
import mongoose from 'mongoose'
import { MapModel } from '../models/Map'
import { requireAuth, type AuthRequest } from '../middleware/auth'

const router = Router()

router.post('/', requireAuth, async (req: AuthRequest, res) => {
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
    !Array.isArray(tiles) ||
    tiles.length !== cols * rows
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
})

router.get('/', async (_req, res) => {
  const maps = await MapModel.find().sort({ createdAt: -1 })
  res.json(maps.map((m) => m.toJSON()))
})

router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ error: 'Invalid id' })
    return
  }
  const map = await MapModel.findById(req.params.id)
  if (!map) { res.status(404).json({ error: 'Not found' }); return }
  res.json(map.toJSON())
})

router.delete('/:id', requireAuth, async (req: AuthRequest, res) => {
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
})

export default router

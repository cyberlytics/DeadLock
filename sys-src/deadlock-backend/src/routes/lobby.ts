import { Router } from 'express'
import { v4 as uuidv4 } from 'uuid'

const router = Router()

router.post('/', (_req, res) => {
  const lobbyId = uuidv4()
  res.json({ lobbyId })
})

export default router

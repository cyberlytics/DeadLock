import { Router } from 'express'
import { lobbies } from '../services/lobby-state'
import { generateLobbyCode } from '../utils/lobby-code'

const router = Router()

router.post('/', (_req, res) => {
  const activeCodes = new Set(lobbies.keys())
  const lobbyId = generateLobbyCode(activeCodes)
  lobbies.set(lobbyId, { players: [], matchStarted: false })
  res.json({ lobbyId })
})

export default router

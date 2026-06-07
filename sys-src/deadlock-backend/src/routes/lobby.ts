import { Router } from 'express'
import { lobbies, nextLobbyNumber } from '../services/lobby-state'
import { generateLobbyCode } from '../utils/lobby-code'

const router = Router()

router.post('/', (req, res) => {
  const { name, password } = (req.body ?? {}) as { name?: string; password?: string }
  const activeCodes = new Set(lobbies.keys())
  const lobbyId = generateLobbyCode(activeCodes)
  const roomName = (name && name.trim()) ? name.trim() : `Room#${nextLobbyNumber()}`
  const isPrivate = Boolean(password && password.length > 0)
  lobbies.set(lobbyId, {
    players: [],
    matchStarted: false,
    name: roomName,
    isPrivate,
    ...(isPrivate ? { password } : {}),
  })
  res.json({ lobbyId })
})

router.get('/', (_req, res) => {
  const list = Array.from(lobbies.entries()).map(([id, lobby]) => ({
    id,
    name: lobby.name,
    playerCount: lobby.players.length,
    isFull: lobby.players.length >= 2,
    isPrivate: lobby.isPrivate,
  }))
  res.json({ lobbies: list })
})

export default router

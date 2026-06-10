import { Router } from 'express'
import { lobbies, nextLobbyNumber } from '../services/lobby-state'
import { generateLobbyCode } from '../utils/lobby-code'

const router = Router()

const MAX_NAME_LENGTH = 40
const MAX_PASSWORD_LENGTH = 72

router.post('/', (req, res) => {
  const { name, password } = (req.body ?? {}) as { name?: string; password?: string }
  if (typeof name === 'string' && name.length > MAX_NAME_LENGTH) {
    return res.status(400).json({ error: 'Room name exceeds maximum length.' })
  }
  if (typeof password === 'string' && password.length > MAX_PASSWORD_LENGTH) {
    return res.status(400).json({ error: 'Password exceeds maximum length.' })
  }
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
    inProgress: lobby.matchStarted,
  }))
  res.json({ lobbies: list })
})

export default router

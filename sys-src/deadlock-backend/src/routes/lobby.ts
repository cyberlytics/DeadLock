import { Router } from 'express'
import { createHash } from 'crypto'
import { lobbies, nextLobbyNumber } from '../services/lobby-state'
import { generateLobbyCode } from '../utils/lobby-code'
import { requireAuth } from '../middleware/auth'

const router = Router()

const MAX_NAME_LENGTH = 40
const MAX_PASSWORD_LENGTH = 72
const MAX_LOBBIES = 500

router.post('/', requireAuth, (req, res) => {
  const { name, password } = (req.body ?? {}) as { name?: unknown; password?: unknown }
  if (name !== undefined && typeof name !== 'string') {
    return res.status(400).json({ error: 'Room name must be a string.' })
  }
  if (password !== undefined && typeof password !== 'string') {
    return res.status(400).json({ error: 'Password must be a string.' })
  }
  if (typeof name === 'string' && name.length > MAX_NAME_LENGTH) {
    return res.status(400).json({ error: 'Room name exceeds maximum length.' })
  }
  if (typeof password === 'string' && password.length > MAX_PASSWORD_LENGTH) {
    return res.status(400).json({ error: 'Password exceeds maximum length.' })
  }
  if (lobbies.size >= MAX_LOBBIES) {
    return res.status(503).json({ error: 'Server is at capacity. Please try again later.' })
  }
  const activeCodes = new Set(lobbies.keys())
  const lobbyId = generateLobbyCode(activeCodes)
  const roomName = (name && name.trim()) ? name.trim() : `Room#${nextLobbyNumber()}`
  const isPrivate = Boolean(password && password.length > 0)
  const passwordHash = isPrivate
    ? createHash('sha256').update(password as string).digest('hex')
    : undefined
  lobbies.set(lobbyId, {
    players: [],
    matchStarted: false,
    name: roomName,
    isPrivate,
    ...(isPrivate ? { password: passwordHash } : {}),
  })
  res.json({ lobbyId })
})

const LOBBY_CODE_RE = /^[A-Z0-9]{6}$/

router.get('/:id', (req, res) => {
  const { id } = req.params
  if (!LOBBY_CODE_RE.test(id)) {
    return res.status(400).json({ error: 'Invalid lobby id.' })
  }
  const lobby = lobbies.get(id)
  if (!lobby) {
    return res.status(404).json({ error: 'Lobby not found.' })
  }
  res.json({
    id,
    name: lobby.name,
    playerCount: lobby.players.length,
    isFull: lobby.players.length >= 2,
    isPrivate: lobby.isPrivate,
    inProgress: lobby.matchStarted,
  })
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

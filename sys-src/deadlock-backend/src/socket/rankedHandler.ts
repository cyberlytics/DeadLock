import type { Server, Socket } from 'socket.io'
import { findMatch, pickRandomStandardMap } from '../services/matchmaking'
import {
  lobbies,
  rankedQueue,
  recordOpponents,
  haveRecentlyPlayed,
  registerRankedLobby,
} from '../services/lobby-state'
import { generateLobbyCode } from '../utils/lobby-code'
import { authenticateSocket } from './socket-auth'

// Window kept open after match-start for late event delivery before the lobby
// metadata is dropped (mirrors lobbyHandler). Game relays use socket.io rooms,
// not this map, so the room stays intact for the match.
const LOBBY_CLEANUP_DELAY = 5_000

export function registerRankedHandlers(io: Server, socket: Socket) {
  socket.on('join-ranked-queue', (payload?: { playerName?: string }) => {
    const auth = authenticateSocket(socket)
    if (!auth) {
      socket.emit('ranked-error', { message: 'Anmeldung erforderlich.' })
      return
    }

    // Ignore duplicate enqueues from the same socket or the same account.
    if (rankedQueue.some(e => e.socketId === socket.id || e.userId === auth.userId)) return

    rankedQueue.push({
      userId: auth.userId,
      socketId: socket.id,
      name: (payload?.playerName?.trim() || 'Spieler').slice(0, 30),
      enqueuedAt: Date.now(),
    })
    socket.emit('ranked-queued')
    tryMatch(io)
  })

  socket.on('leave-ranked-queue', () => removeFromQueue(socket.id))
  socket.on('disconnecting', () => removeFromQueue(socket.id))
}

function removeFromQueue(socketId: string) {
  const idx = rankedQueue.findIndex(e => e.socketId === socketId)
  if (idx !== -1) rankedQueue.splice(idx, 1)
}

// Drains the queue, forming as many matches as the algorithm allows. Each match
// reuses the regular online flow: a lobby is created and `match-start` is
// broadcast so clients navigate into the game exactly as for a manual lobby.
export function tryMatch(io: Server) {
  let pair = findMatch(rankedQueue, Date.now(), haveRecentlyPlayed)
  while (pair) {
    const [a, b] = pair
    removeFromQueue(a.socketId)
    removeFromQueue(b.socketId)
    recordOpponents(a.userId, b.userId)

    const lobbyId = generateLobbyCode(new Set(lobbies.keys()))
    // a = attacker (players[0]), b = defender — matching the client's role logic.
    const players = [
      { id: a.socketId, name: a.name, status: 'ready' as const },
      { id: b.socketId, name: b.name, status: 'ready' as const },
    ]
    lobbies.set(lobbyId, {
      players,
      matchStarted: true,
      name: 'Ranglistenspiel',
      isPrivate: false,
    })

    const socketA = io.sockets.sockets.get(a.socketId)
    const socketB = io.sockets.sockets.get(b.socketId)

    // If either socket disconnected between enqueue and match-start, re-queue
    // the surviving player so they don't wait the full periodic interval.
    if (!socketA || !socketB) {
      lobbies.delete(lobbyId)
      if (socketA) {
        rankedQueue.unshift(a)
        socketA.emit('ranked-error', { message: 'Gegner hat die Verbindung verloren. Du wirst neu eingereiht.' })
      }
      if (socketB) {
        rankedQueue.unshift(b)
        socketB.emit('ranked-error', { message: 'Gegner hat die Verbindung verloren. Du wirst neu eingereiht.' })
      }
      pair = findMatch(rankedQueue, Date.now(), haveRecentlyPlayed)
      continue
    }

    socketA.join(lobbyId)
    socketB.join(lobbyId)
    registerRankedLobby(lobbyId)

    // Notify each socket directly rather than via io.to(room): a room broadcast
    // issued in the same tick as join() is not reliably delivered to a freshly
    // joined socket on the HTTP long-polling transport, which would leave one
    // player stuck on "searching". The room is still used for later game relays.
    // Ranked games skip map selection — assign a random standard map up front.
    const payload = { lobbyId, players, mapId: pickRandomStandardMap() }
    socketA.emit('match-start', payload)
    socketB.emit('match-start', payload)
    setTimeout(() => lobbies.delete(lobbyId), LOBBY_CLEANUP_DELAY).unref()

    pair = findMatch(rankedQueue, Date.now(), haveRecentlyPlayed)
  }
}

// Periodic re-evaluation so an all-recent pair still matches once the
// 2-minute rematch wait elapses, even without any new joins.
export function startRankedMatchmaking(io: Server) {
  setInterval(() => tryMatch(io), 5_000).unref()
}

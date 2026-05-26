import type { Server, Socket } from 'socket.io'
import { lobbies } from '../services/lobby-state'

// 10s reconnect window before a disconnect is treated as final
const DISCONNECT_TIMEOUT = 10_000
const LOBBY_CODE_RE = /^[A-Z0-9]{6}$/

export function registerLobbyHandlers(io: Server, socket: Socket) {
  socket.on('join-lobby', ({ lobbyId, playerName }: { lobbyId: string; playerName: string }) => {
    if (!LOBBY_CODE_RE.test(lobbyId)) {
      socket.emit('lobby-error', { message: 'Ungültiger Lobby-Code.' })
      return
    }

    const lobby = lobbies.get(lobbyId)
    if (!lobby) {
      socket.emit('lobby-error', { message: 'Lobby nicht gefunden.' })
      return
    }

    if (lobby.players.length >= 2) {
      socket.emit('lobby-full')
      return
    }

    if (lobby.players.some(p => p.id === socket.id)) return

    lobby.players.push({ id: socket.id, name: playerName, status: 'connected' })
    socket.join(lobbyId)
    io.to(lobbyId).emit('lobby-update', lobby.players)
  })

  socket.on('player-ready', ({ lobbyId }: { lobbyId: string }) => {
    const lobby = lobbies.get(lobbyId)
    if (!lobby) return

    const player = lobby.players.find(p => p.id === socket.id)
    if (player) player.status = 'ready'
    io.to(lobbyId).emit('lobby-update', lobby.players)

    if (
      !lobby.matchStarted &&
      lobby.players.length === 2 &&
      lobby.players.every(p => p.status === 'ready')
    ) {
      lobby.matchStarted = true
      io.to(lobbyId).emit('match-start', { lobbyId, players: lobby.players })
      // Clean up lobby state after a brief window to allow late event delivery
      setTimeout(() => lobbies.delete(lobbyId), 5_000).unref()
    }
  })

  socket.on('disconnecting', () => {
    for (const room of socket.rooms) {
      if (room === socket.id) continue
      const lobby = lobbies.get(room)
      if (!lobby) continue

      setTimeout(() => {
        const still = lobbies.get(room)
        if (still?.players.some(p => p.id === socket.id)) {
          lobbies.delete(room)
          io.to(room).emit('opponent-disconnected')
        }
      }, DISCONNECT_TIMEOUT).unref()
    }
  })
}

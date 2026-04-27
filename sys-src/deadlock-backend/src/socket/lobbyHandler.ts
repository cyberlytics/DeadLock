import type { Server, Socket } from 'socket.io'

interface LobbyPlayer {
  id: string
  name: string
  status: 'connected' | 'ready'
}

const lobbies = new Map<string, LobbyPlayer[]>()
const DISCONNECT_TIMEOUT = 10_000

export function registerLobbyHandlers(io: Server, socket: Socket) {
  socket.on('join-lobby', ({ lobbyId, playerName }: { lobbyId: string; playerName: string }) => {
    const players = lobbies.get(lobbyId) ?? []
    if (players.length >= 2) { socket.emit('lobby-full'); return }

    players.push({ id: socket.id, name: playerName, status: 'connected' })
    lobbies.set(lobbyId, players)
    socket.join(lobbyId)
    io.to(lobbyId).emit('lobby-update', players)
  })

  socket.on('player-ready', ({ lobbyId }: { lobbyId: string }) => {
    const players = lobbies.get(lobbyId)
    if (!players) return
    const player = players.find(p => p.id === socket.id)
    if (player) player.status = 'ready'
    io.to(lobbyId).emit('lobby-update', players)

    if (players.length === 2 && players.every(p => p.status === 'ready')) {
      io.to(lobbyId).emit('match-start')
    }
  })

  socket.on('disconnecting', () => {
    for (const lobbyId of socket.rooms) {
      const players = lobbies.get(lobbyId)
      if (!players) continue
      setTimeout(() => {
        const still = lobbies.get(lobbyId)
        if (still?.some(p => p.id === socket.id)) {
          lobbies.delete(lobbyId)
          io.to(lobbyId).emit('opponent-disconnected')
        }
      }, DISCONNECT_TIMEOUT)
    }
  })
}

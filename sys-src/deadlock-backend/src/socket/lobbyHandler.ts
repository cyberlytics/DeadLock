import type { Server, Socket } from 'socket.io'

interface LobbyPlayer {
  id: string      // Socket-ID (eindeutig pro Verbindung)
  name: string
  status: 'connected' | 'ready'
}

// In-Memory Store: lobbyId → Spielerliste (max. 2 Spieler)
// Kein Persistent-Storage nötig — Lobbies sind kurzlebig
const lobbies = new Map<string, LobbyPlayer[]>()

// 10s Reconnect-Fenster bevor ein Disconnect als endgültig gewertet wird
const DISCONNECT_TIMEOUT = 10_000

/**
 * Registriert alle Lobby-Events für einen einzelnen Socket.
 * Wird für jede neue Verbindung einmal aufgerufen (io.on('connection')).
 *
 * Events (Client → Server):
 *   join-lobby    — Lobby beitreten (oder erstellen falls leer)
 *   player-ready  — Bereitschaft signalisieren; match-start wenn beide ready
 *   disconnecting — Socket.io built-in, vor dem tatsächlichen Trennen
 *
 * Events (Server → Client):
 *   lobby-update         — aktueller Spielerstand
 *   lobby-full           — Lobby hat bereits 2 Spieler
 *   match-start          — beide Spieler bereit, Spiel startet
 *   opponent-disconnected — Gegner hat Verbindung verloren
 */
export function registerLobbyHandlers(io: Server, socket: Socket) {
  socket.on('join-lobby', ({ lobbyId, playerName }: { lobbyId: string; playerName: string }) => {
    const players = lobbies.get(lobbyId) ?? []
    if (players.length >= 2) { socket.emit('lobby-full'); return }

    players.push({ id: socket.id, name: playerName, status: 'connected' })
    lobbies.set(lobbyId, players)
    socket.join(lobbyId)  // Socket.io Room = einfacher Broadcast-Kanal
    io.to(lobbyId).emit('lobby-update', players)
  })

  socket.on('player-ready', ({ lobbyId }: { lobbyId: string }) => {
    const players = lobbies.get(lobbyId)
    if (!players) return
    const player = players.find(p => p.id === socket.id)
    if (player) player.status = 'ready'
    io.to(lobbyId).emit('lobby-update', players)

    // Match startet automatisch sobald beide Spieler ready sind
    if (players.length === 2 && players.every(p => p.status === 'ready')) {
      io.to(lobbyId).emit('match-start')
    }
  })

  socket.on('disconnecting', () => {
    // socket.rooms enthält auch die Socket-ID selbst → nur echte Lobby-IDs relevant
    for (const lobbyId of socket.rooms) {
      const players = lobbies.get(lobbyId)
      if (!players) continue
      // Grace Period: Spieler kann innerhalb von 10s reconnecten ohne Match-Abbruch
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

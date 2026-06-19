import type { Server, Socket } from 'socket.io'
import { createHash, timingSafeEqual } from 'crypto'
import { lobbies, restartVotes } from '../services/lobby-state'

// 10s reconnect window before a disconnect is treated as final
const DISCONNECT_TIMEOUT = 10_000
const LOBBY_CODE_RE = /^[A-Z0-9]{6}$/
const MAX_PLAYER_NAME_LENGTH = 30

// Constant-time compare: storedHex is the SHA-256 hex of the password set at lobby creation.
// We hash the provided candidate and compare digests so neither length nor content leaks.
function passwordsMatch(storedHex: string, provided: string | undefined): boolean {
  if (!provided) return false
  const a = Buffer.from(storedHex, 'hex')
  const b = createHash('sha256').update(provided).digest()
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export function registerLobbyHandlers(io: Server, socket: Socket) {
  socket.on('join-lobby', ({
    lobbyId, playerName, password,
  }: { lobbyId: string; playerName: string; password?: string }) => {
    if (!LOBBY_CODE_RE.test(lobbyId)) {
      socket.emit('lobby-error', { message: 'Ungültiger Lobby-Code.' })
      return
    }

    const lobby = lobbies.get(lobbyId)
    if (!lobby) {
      socket.emit('lobby-error', { message: 'Lobby nicht gefunden.' })
      return
    }

    if (lobby.isPrivate && !passwordsMatch(lobby.password ?? '', password)) {
      socket.emit('lobby-error', { message: 'Falsches Passwort.', code: 'WRONG_PASSWORD' })
      return
    }

    if (lobby.players.length >= 2) {
      socket.emit('lobby-full')
      return
    }

    if (lobby.players.some(p => p.id === socket.id)) return

    const safeName = typeof playerName === 'string'
      ? playerName.slice(0, MAX_PLAYER_NAME_LENGTH)
      : 'Spieler'
    lobby.players.push({ id: socket.id, name: safeName, status: 'connected' })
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

  // ── Game events (relayed between the two players) ──────────────────────────

  function inRoom(lobbyId: string): boolean {
    return typeof lobbyId === 'string' && socket.rooms.has(lobbyId)
  }

  // Attacker picks a map → broadcast game:start to the whole room (both players)
  socket.on('game:map-selected', ({ lobbyId, mapId }: { lobbyId: string; mapId: string }) => {
    if (!inRoom(lobbyId)) return
    io.to(lobbyId).emit('game:start', { mapId })
  })

  // Relay attacker replay to opponent (exclude sender via socket.to)
  socket.on('game:attacker-replay', ({ lobbyId, replay, roundsCompleted }: { lobbyId: string; replay: unknown; roundsCompleted: number }) => {
    if (!inRoom(lobbyId)) return
    socket.to(lobbyId).emit('game:attacker-replay', { replay, roundsCompleted })
  })

  // Relay defender result to opponent
  socket.on('game:defender-replay', ({
    lobbyId, defReplay, defenderWon,
  }: { lobbyId: string; defReplay: unknown; defenderWon: boolean }) => {
    if (!inRoom(lobbyId)) return
    socket.to(lobbyId).emit('game:defender-replay', { defReplay, defenderWon })
  })

  // Relay game-over signal to opponent
  socket.on('game:over', ({ lobbyId, winner }: { lobbyId: string; winner: string }) => {
    if (!inRoom(lobbyId)) return
    socket.to(lobbyId).emit('game:over', { winner })
  })

  // Relay live position frame to opponent for real-time spectating
  socket.on('game:live-frame', ({ lobbyId, frame }: { lobbyId: string; frame: unknown }) => {
    if (!inRoom(lobbyId)) return
    socket.to(lobbyId).emit('game:live-frame', { frame })
  })

  // Relay live shot event to opponent so they can render the arrow in real-time
  socket.on('game:live-shot', ({ lobbyId, shot }: { lobbyId: string; shot: unknown }) => {
    if (!inRoom(lobbyId)) return
    socket.to(lobbyId).emit('game:live-shot', { shot })
  })

  // Relay live particle effect event to opponent so the spectator sees the same juice
  socket.on('game:live-effect', ({ lobbyId, effect }: { lobbyId: string; effect: unknown }) => {
    if (!inRoom(lobbyId)) return
    socket.to(lobbyId).emit('game:live-effect', { effect })
  })

  // Relay live attacker-phase timer ticks to the opponent (Spectator)
  socket.on('game:live-timer', ({ lobbyId, seconds }: { lobbyId: string; seconds: number }) => {
    if (!inRoom(lobbyId)) return
    socket.to(lobbyId).emit('game:live-timer', { seconds })
  })

  // Restart voting: relay vote to opponent; broadcast game:restart once both players have voted
  socket.on('game:restart-vote', ({ lobbyId }: { lobbyId: string }) => {
    if (!inRoom(lobbyId)) return
    socket.to(lobbyId).emit('game:restart-vote')

    if (!restartVotes.has(lobbyId)) restartVotes.set(lobbyId, new Set())
    restartVotes.get(lobbyId)!.add(socket.id)

    if (restartVotes.get(lobbyId)!.size >= 2) {
      restartVotes.delete(lobbyId)
      io.to(lobbyId).emit('game:restart')
    }
  })

  // ── Lifecycle ───────────────────────────────────────────────────────────────

  socket.on('disconnecting', () => {
    for (const room of socket.rooms) {
      if (room === socket.id) continue

      // Remove any pending restart vote for this socket
      restartVotes.get(room)?.delete(socket.id)
      if (restartVotes.get(room)?.size === 0) restartVotes.delete(room)

      const lobby = lobbies.get(room)
      if (!lobby) continue

      // Pre-match: free the seat immediately so the remaining player keeps
      // waiting with an accurate roster. Mid-match: keep the 10s grace window
      // for reconnects before ending the match.
      if (!lobby.matchStarted) {
        lobby.players = lobby.players.filter(p => p.id !== socket.id)
        if (lobby.players.length === 0) {
          lobbies.delete(room)
        } else {
          io.to(room).emit('lobby-update', lobby.players)
        }
        continue
      }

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

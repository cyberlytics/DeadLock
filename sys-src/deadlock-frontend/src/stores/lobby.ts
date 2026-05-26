import { defineStore } from 'pinia'
import { ref } from 'vue'
import { io, Socket } from 'socket.io-client'
import { router } from '@/router'

export type PlayerStatus = 'connected' | 'ready'

interface LobbyPlayer {
  id: string
  name: string
  status: PlayerStatus
}

/**
 * Pinia store for online lobby state.
 * Encapsulates the Socket.IO connection — views communicate only through
 * this store, never directly with the socket.
 *
 * Lifecycle: connect() → setReady() → [match-start event] → disconnect()
 */
export const useLobbyStore = defineStore('lobby', () => {
  const lobbyId = ref<string | null>(null)
  const players = ref<LobbyPlayer[]>([])
  const error = ref<string | null>(null)
  const matchStarted = ref(false)

  // Socket is a local variable — no reactive overhead needed
  let socket: Socket | null = null

  function connect(id: string, playerName: string) {
    lobbyId.value = id
    error.value = null
    matchStarted.value = false

    // Vite proxy forwards /socket.io to backend:3000 (vite.config.ts)
    socket = io({ path: '/socket.io' })
    socket.emit('join-lobby', { lobbyId: id, playerName })

    socket.on('lobby-update', (updated: LobbyPlayer[]) => {
      players.value = updated
    })

    socket.on('lobby-full', () => {
      error.value = 'Diese Lobby ist voll.'
    })

    socket.on('lobby-error', ({ message }: { message: string }) => {
      error.value = message
    })

    socket.on('opponent-disconnected', () => {
      error.value = 'Gegner hat die Verbindung getrennt.'
    })

    socket.on('match-start', ({ lobbyId: matchLobbyId }: { lobbyId: string; players: LobbyPlayer[] }) => {
      matchStarted.value = true
      router.push(`/game?mode=online&lobby=${matchLobbyId}`)
    })
  }

  function setReady() {
    socket?.emit('player-ready', { lobbyId: lobbyId.value })
  }

  function clearError() {
    error.value = null
  }

  function disconnect() {
    socket?.disconnect()
    socket = null
    lobbyId.value = null
    players.value = []
    error.value = null
    matchStarted.value = false
  }

  return { lobbyId, players, error, matchStarted, connect, setReady, clearError, disconnect }
})
